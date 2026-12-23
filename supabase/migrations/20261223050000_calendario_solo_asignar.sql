-- save_calendar_event solo guarda avisos y eventos (#135).
--
-- Con p_event_id y el tipo 'quiz' o 'simulador' también cambiaba una asignación,
-- sin lo que revisa assign_evaluation: los intentos abiertos conservaban el
-- cierre anterior y un grupo podía quedar con dos ventanas de la misma
-- evaluación. Convertir una asignación en aviso o evento ya lo impide
-- calendar_events_evaluation_by_kind.
--
-- Igual que en 20261223030000_calendario_eventos.sql, más la revisión del tipo.
create or replace function public.save_calendar_event(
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

  if p_kind in ('quiz', 'simulador') then
    raise exception 'Los quizzes y simuladores se asignan con assign_evaluation.' using errcode = '23514';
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

-- Rollback: volver a crear save_calendar_event con `create or replace`, como en
-- 20261223030000_calendario_eventos.sql.
