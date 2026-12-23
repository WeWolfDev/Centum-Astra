-- Calendario: avisos y eventos con audiencia (#135). Las evaluaciones con
-- apertura y cierre llegan en otra migración.
--
-- Las tablas son de solo lectura para los usuarios: se escribe con
-- save_calendar_event y delete_calendar_event, que guardan el evento, sus grupos
-- y la auditoría en una sola transacción.

-- ── Tablas ───────────────────────────────────────────────────────────────────
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('aviso', 'evento')),
  -- Los mismos largos que el formulario (src/lib/formularioEvento.js).
  title text not null check (length(btrim(title)) between 1 and 80),
  description text check (length(description) <= 300),
  starts_at timestamptz not null,
  ends_at timestamptz,
  audience text not null check (audience in ('todos', 'profesores', 'grupos')),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_dates_order check (ends_at > starts_at),
  constraint calendar_events_notice_has_no_end check (kind <> 'aviso' or ends_at is null)
);

-- Solo tiene filas si la audiencia es 'grupos'.
create table public.calendar_event_groups (
  event_id uuid not null references public.calendar_events (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  primary key (event_id, group_id)
);

create index calendar_events_starts_at_idx on public.calendar_events (starts_at);
create index calendar_events_created_by_idx on public.calendar_events (created_by);
create index calendar_event_groups_group_id_idx on public.calendar_event_groups (group_id);

alter table public.calendar_events enable row level security;
alter table public.calendar_event_groups enable row level security;

revoke all on public.calendar_events, public.calendar_event_groups from anon, authenticated;
grant select on public.calendar_events, public.calendar_event_groups to authenticated;
grant all on public.calendar_events, public.calendar_event_groups to service_role;

-- ── Quién ve qué ─────────────────────────────────────────────────────────────
-- Cada quien ve solo sus grupos: un alumno no sabe a qué otros grupos se envió.
create policy "calendar_event_groups_select"
  on public.calendar_event_groups for select
  to authenticated
  using (
    (select app_private.is_admin())
    or app_private.teaches_group(group_id)
    or app_private.belongs_to_group(group_id)
  );

-- La subconsulta de grupos pasa por la política de arriba. Una cuenta
-- suspendida o con términos pendientes no tiene rol, así que no ve nada.
create policy "calendar_events_select"
  on public.calendar_events for select
  to authenticated
  using (
    (select app_private.is_admin())
    or (audience = 'todos' and (select app_private.current_app_role()) is not null)
    or (audience = 'profesores' and (select app_private.current_app_role()) = 'teacher')
    or (
      audience = 'grupos'
      and exists (select 1 from public.calendar_event_groups g where g.event_id = id)
    )
  );

-- ── Quién edita ──────────────────────────────────────────────────────────────
-- El administrador, todo. El profesor, lo que creó, mientras siga dando clase a
-- todos los grupos del evento.
create function app_private.can_edit_event(target_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.is_admin() or exists (
    select 1
    from public.calendar_events e
    where e.id = target_event
      and e.created_by = (select auth.uid())
      and e.audience = 'grupos'
      and app_private.current_app_role() = 'teacher'
      and not exists (
        select 1
        from public.calendar_event_groups g
        where g.event_id = e.id and not app_private.teaches_group(g.group_id)
      )
  )
$$;

revoke all on function app_private.can_edit_event(uuid) from public;
grant execute on function app_private.can_edit_event(uuid) to authenticated;

-- El evento como queda en la auditoría.
create function app_private.event_snapshot(target_event uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'kind', e.kind,
    'title', e.title,
    'description', e.description,
    'starts_at', e.starts_at,
    'ends_at', e.ends_at,
    'audience', e.audience,
    'group_ids', (
      select coalesce(jsonb_agg(g.group_id order by g.group_id), '[]'::jsonb)
      from public.calendar_event_groups g
      where g.event_id = e.id
    )
  )
  from public.calendar_events e
  where e.id = target_event
$$;

revoke all on function app_private.event_snapshot(uuid) from public, authenticated;

-- ── Escritura ────────────────────────────────────────────────────────────────
-- Crea el evento o, con p_event_id, reemplaza sus datos. Devuelve su id.
create function public.save_calendar_event(
  p_kind text,
  p_title text,
  p_starts_at timestamptz,
  p_audience text,
  p_ends_at timestamptz default null,
  p_description text default null,
  p_group_ids uuid[] default '{}',
  p_event_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app_private.current_app_role();
  v_groups uuid[] := '{}';
  v_id uuid := p_event_id;
  v_before jsonb;
begin
  if v_role is null or v_role not in ('admin', 'teacher') then
    raise exception 'No tienes permiso para cambiar el calendario.' using errcode = '42501';
  end if;

  if p_audience = 'grupos' then
    select coalesce(array_agg(distinct g), '{}') into v_groups
    from unnest(p_group_ids) as g
    where g is not null;
    if cardinality(v_groups) = 0 then
      raise exception 'Elige al menos un grupo.' using errcode = 'CA053';
    end if;
  end if;

  if v_role = 'teacher' and (
    p_audience is distinct from 'grupos'
    or exists (select 1 from unnest(v_groups) as g where not app_private.teaches_group(g))
  ) then
    raise exception 'Solo puedes publicar para tus grupos.' using errcode = '42501';
  end if;

  if p_event_id is null then
    insert into public.calendar_events (kind, title, description, starts_at, ends_at, audience, created_by)
    values (p_kind, btrim(p_title), nullif(btrim(p_description), ''), p_starts_at, p_ends_at, p_audience,
            (select auth.uid()))
    returning id into v_id;
  else
    -- El candado evita que dos ediciones a la vez mezclen sus grupos.
    perform 1 from public.calendar_events e where e.id = p_event_id for update;
    -- Mismo error si no existe: no se revela qué eventos hay.
    if not found or not app_private.can_edit_event(p_event_id) then
      raise exception 'No puedes cambiar este evento.' using errcode = '42501';
    end if;
    v_before := app_private.event_snapshot(p_event_id);

    update public.calendar_events
    set kind = p_kind,
        title = btrim(p_title),
        description = nullif(btrim(p_description), ''),
        starts_at = p_starts_at,
        ends_at = p_ends_at,
        audience = p_audience,
        updated_at = now()
    where id = p_event_id;
    delete from public.calendar_event_groups g
    where g.event_id = p_event_id and g.group_id <> all (v_groups);
  end if;

  insert into public.calendar_event_groups (event_id, group_id)
  select v_id, g from unnest(v_groups) as g
  on conflict (event_id, group_id) do nothing;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    (select auth.uid()),
    case when p_event_id is null then 'calendar_event.created' else 'calendar_event.updated' end,
    'calendar_event',
    v_id,
    jsonb_strip_nulls(jsonb_build_object('before', v_before, 'after', app_private.event_snapshot(v_id)))
  );
  return v_id;
end;
$$;

create function public.delete_calendar_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_before jsonb;
begin
  perform 1 from public.calendar_events e where e.id = p_event_id for update;
  if not found or not app_private.can_edit_event(p_event_id) then
    raise exception 'No puedes eliminar este evento.' using errcode = '42501';
  end if;
  v_before := app_private.event_snapshot(p_event_id);

  delete from public.calendar_events where id = p_event_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), 'calendar_event.deleted', 'calendar_event', p_event_id,
          jsonb_build_object('before', v_before));
end;
$$;

-- ── Lectura por rango ────────────────────────────────────────────────────────
-- Eventos que tocan el rango [p_from, p_to), por fecha. SECURITY INVOKER: la
-- RLS decide qué eventos y qué grupos ve quien la llama.
create function public.calendar_events_between(p_from timestamptz, p_to timestamptz)
returns table (
  id uuid,
  kind text,
  title text,
  description text,
  starts_at timestamptz,
  ends_at timestamptz,
  audience text,
  groups jsonb,
  can_edit boolean
)
language sql
stable
set search_path = ''
as $$
  select
    e.id, e.kind, e.title, e.description, e.starts_at, e.ends_at, e.audience,
    (
      select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'code', g.code) order by g.code), '[]'::jsonb)
      from public.calendar_event_groups eg
      join public.groups g on g.id = eg.group_id
      where eg.event_id = e.id
    ),
    app_private.can_edit_event(e.id)
  from public.calendar_events e
  where e.starts_at < p_to
    and coalesce(e.ends_at, e.starts_at) >= p_from
  order by e.starts_at, e.id
$$;

revoke all on function
  public.save_calendar_event(text, text, timestamptz, text, timestamptz, text, uuid[], uuid),
  public.delete_calendar_event(uuid),
  public.calendar_events_between(timestamptz, timestamptz)
from public, anon;
grant execute on function
  public.save_calendar_event(text, text, timestamptz, text, timestamptz, text, uuid[], uuid),
  public.delete_calendar_event(uuid),
  public.calendar_events_between(timestamptz, timestamptz)
to authenticated;

-- Rollback (borra los eventos creados; la auditoría se conserva):
--   drop function public.calendar_events_between(timestamptz, timestamptz);
--   drop function public.delete_calendar_event(uuid);
--   drop function public.save_calendar_event(text, text, timestamptz, text, timestamptz, text, uuid[], uuid);
--   drop function app_private.event_snapshot(uuid);
--   drop function app_private.can_edit_event(uuid);
--   drop table public.calendar_event_groups, public.calendar_events;
