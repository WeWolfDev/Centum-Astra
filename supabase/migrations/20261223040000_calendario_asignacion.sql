-- Calendario: quizzes y simuladores con apertura y cierre por grupo (#135).
--
-- La asignación es el evento ligado a la evaluación: las fechas viven en un solo
-- lugar. Cada grupo tiene una sola ventana por evaluación; otro horario para otro
-- grupo es otro evento.
--
-- Una evaluación que nunca se ha asignado sigue abierta a su curso, como antes.
-- Desde su primera asignación solo la inician los grupos asignados, aunque
-- después se elimine el evento.

-- ── Tablas ───────────────────────────────────────────────────────────────────
alter table public.evaluations add column assigned_only boolean not null default false;

-- El título y la descripción de una asignación son los de su evaluación.
alter table public.calendar_events
  add column evaluation_id uuid references public.evaluations (id) on delete cascade,
  alter column title drop not null,
  drop constraint calendar_events_kind_check,
  add constraint calendar_events_kind_check check (kind in ('aviso', 'evento', 'quiz', 'simulador')),
  add constraint calendar_events_evaluation_by_kind check (
    (evaluation_id is not null) = (kind in ('quiz', 'simulador'))
  ),
  add constraint calendar_events_title_by_kind check ((evaluation_id is null) = (title is not null)),
  add constraint calendar_events_assignment_shape check (
    evaluation_id is null or (ends_at is not null and audience = 'grupos' and description is null)
  );

create index calendar_events_evaluation_id_idx on public.calendar_events (evaluation_id);

-- ── Ventana del alumno ───────────────────────────────────────────────────────
create function app_private.student_window(target_evaluation uuid, target_student uuid)
returns table (opens_at timestamptz, closes_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.starts_at, e.ends_at
  from public.calendar_events e
  join public.calendar_event_groups g on g.event_id = e.id
  join public.group_students gs on gs.group_id = g.group_id
  where e.evaluation_id = target_evaluation
    and gs.student_id = target_student
$$;

revoke all on function app_private.student_window(uuid, uuid) from public, authenticated;

-- ── Preguntas ocultas hasta la apertura ──────────────────────────────────────
-- Sin esto, un alumno leería las preguntas por la API antes de que abra. Quien
-- ya tiene un intento las conserva para terminarlo o revisarlo.
create function app_private.can_see_questions(target_evaluation uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.can_see_evaluation(target_evaluation)
    and (
      app_private.manages_evaluation(target_evaluation)
      or exists (
        select 1 from public.evaluations e where e.id = target_evaluation and not e.assigned_only
      )
      or exists (
        select 1 from public.attempts a
        where a.evaluation_id = target_evaluation and a.student_id = (select auth.uid())
      )
      or exists (
        select 1
        from app_private.student_window(target_evaluation, (select auth.uid())) w
        where w.opens_at <= clock_timestamp()
      )
    )
$$;

revoke all on function app_private.can_see_questions(uuid) from public;
grant execute on function app_private.can_see_questions(uuid) to authenticated;

alter policy "questions_select" on public.questions
  using (app_private.can_see_questions(evaluation_id));
alter policy "question_options_select" on public.question_options
  using (app_private.can_see_questions(app_private.evaluation_of_question(question_id)));

-- Igual que en 20261122050000_reactivos_permisos.sql, con can_see_questions.
create or replace function app_private.reads_question_object(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.questions q
    where q.id = app_private.question_of_object(object_name)
      and (
        app_private.manages_evaluation(q.evaluation_id)
        or (q.media_path = object_name and app_private.can_see_questions(q.evaluation_id))
      )
  )
$$;

-- ── Iniciar dentro de la ventana ─────────────────────────────────────────────
-- El intento vence con lo que ocurra primero, el temporizador o el cierre; así
-- close_expired_attempts lo entrega al cerrar, sin otra tarea programada.
create or replace function public.start_attempt(p_evaluation_id uuid)
returns public.attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_evaluation public.evaluations;
  v_attempt public.attempts;
  v_opens timestamptz;
  v_closes timestamptz;
begin
  if app_private.current_app_role() is distinct from 'student' then
    raise exception 'Solo un alumno puede resolver una evaluación.' using errcode = '42501';
  end if;

  -- FOR SHARE: si alguien está cambiando la asignación, espera y ve la nueva.
  select * into v_evaluation from public.evaluations e where e.id = p_evaluation_id for share;
  if not found
    or v_evaluation.status <> 'published'
    or not app_private.can_see_evaluation(p_evaluation_id)
  then
    raise exception 'La evaluación no está disponible.' using errcode = '42501';
  end if;

  perform app_private.close_expired_attempts(p_evaluation_id, v_uid);

  -- Retomar no depende de la ventana: el cierre ya está en expires_at.
  select * into v_attempt
  from public.attempts a
  where a.evaluation_id = p_evaluation_id
    and a.student_id = v_uid
    and a.status = 'in_progress';
  if found then
    return v_attempt;
  end if;

  if v_evaluation.assigned_only then
    select w.opens_at, w.closes_at into v_opens, v_closes
    from app_private.student_window(p_evaluation_id, v_uid) w;
    if not found then
      raise exception 'Esta evaluación no está asignada a tu grupo.' using errcode = 'CA056';
    end if;
    if clock_timestamp() < v_opens then
      raise exception 'Esta evaluación todavía no abre.' using errcode = 'CA054';
    end if;
    if clock_timestamp() >= v_closes then
      raise exception 'Esta evaluación ya cerró.' using errcode = 'CA055';
    end if;
  end if;

  insert into public.attempts (evaluation_id, student_id, expires_at)
  values (
    p_evaluation_id,
    v_uid,
    -- least ignora los nulos: sin temporizador ni cierre, no vence.
    least(clock_timestamp() + make_interval(mins => v_evaluation.time_limit_minutes), v_closes)
  )
  on conflict (evaluation_id, student_id) where status = 'in_progress' do nothing
  returning * into v_attempt;

  if v_attempt.id is null then
    select * into v_attempt
    from public.attempts a
    where a.evaluation_id = p_evaluation_id
      and a.student_id = v_uid
      and a.status = 'in_progress';
  end if;
  return v_attempt;
end;
$$;

-- Ajusta los intentos abiertos de esos grupos a su ventana actual; los de un
-- grupo que ya no la tiene se entregan en este momento.
create function app_private.sync_open_attempts(target_evaluation uuid, target_groups uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.attempts a
  set expires_at = coalesce(
    (
      select least(a.started_at + make_interval(mins => e.time_limit_minutes), w.closes_at)
      from app_private.student_window(target_evaluation, a.student_id) w
      join public.evaluations e on e.id = target_evaluation
    ),
    clock_timestamp()
  )
  where a.evaluation_id = target_evaluation
    and a.status = 'in_progress'
    and exists (
      select 1 from public.group_students gs
      where gs.student_id = a.student_id and gs.group_id = any (target_groups)
    );
  perform app_private.close_expired_attempts(target_evaluation);
end;
$$;

revoke all on function app_private.sync_open_attempts(uuid, uuid[]) from public, authenticated;

-- ── Auditoría ────────────────────────────────────────────────────────────────
create or replace function app_private.event_snapshot(target_event uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'kind', e.kind,
    'title', coalesce(e.title, ev.title),
    'description', e.description,
    'evaluation_id', e.evaluation_id,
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
  left join public.evaluations ev on ev.id = e.evaluation_id
  where e.id = target_event
$$;

-- La baja se registra en un trigger para incluir la de una evaluación borrada,
-- que se lleva sus eventos en cascada.
create function app_private.log_event_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), 'calendar_event.deleted', 'calendar_event', old.id,
          jsonb_build_object('before', app_private.event_snapshot(old.id)));
  return old;
end;
$$;

revoke all on function app_private.log_event_delete() from public, authenticated;

create trigger calendar_events_log_delete
before delete on public.calendar_events
for each row
execute function app_private.log_event_delete();

-- ── Asignar ──────────────────────────────────────────────────────────────────
-- Asigna un quiz o simulador publicado y crea su evento o, con p_event_id,
-- cambia las fechas y los grupos de una asignación. Devuelve el id del evento.
-- El administrador asigna a cualquier grupo del curso; el profesor, a los suyos.
create function public.assign_evaluation(
  p_evaluation_id uuid,
  p_group_ids uuid[],
  p_opens_at timestamptz,
  p_closes_at timestamptz,
  p_event_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := app_private.current_app_role();
  v_evaluation public.evaluations;
  v_groups uuid[];
  v_affected uuid[];
  v_id uuid := p_event_id;
  v_before jsonb;
begin
  if v_role is null or v_role not in ('admin', 'teacher') then
    raise exception 'No tienes permiso para asignar evaluaciones.' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct g), '{}') into v_groups
  from unnest(p_group_ids) as g
  where g is not null;
  if cardinality(v_groups) = 0 then
    raise exception 'Elige al menos un grupo.' using errcode = 'CA053';
  end if;
  if v_role = 'teacher'
    and exists (select 1 from unnest(v_groups) as g where not app_private.teaches_group(g))
  then
    raise exception 'Solo puedes asignar a tus grupos.' using errcode = '42501';
  end if;

  -- Este candado ordena todo lo demás: otras asignaciones y start_attempt.
  select * into v_evaluation
  from public.evaluations e
  where e.id = p_evaluation_id
  for no key update;
  if not found or not app_private.manages_evaluation(p_evaluation_id) then
    raise exception 'No puedes asignar esta evaluación.' using errcode = '42501';
  end if;
  if v_evaluation.status <> 'published' or v_evaluation.kind not in ('quiz', 'simulador') then
    raise exception 'Solo se asignan quizzes y simuladores publicados.' using errcode = 'CA058';
  end if;
  -- Un grupo de otro curso, o sin el área habilitada, no podría abrirla.
  if exists (
    select 1
    from unnest(v_groups) as g
    where not exists (
      select 1 from public.groups gr where gr.id = g and gr.course_id = v_evaluation.course_id
    )
    or (
      v_evaluation.module_id is not null
      and not exists (
        select 1 from public.group_modules gm
        where gm.group_id = g and gm.module_id = v_evaluation.module_id
      )
    )
  ) then
    raise exception 'Algún grupo no tiene acceso a esta evaluación.' using errcode = 'CA058';
  end if;

  if p_event_id is not null then
    perform 1
    from public.calendar_events e
    where e.id = p_event_id and e.evaluation_id = p_evaluation_id
    for update;
    if not found or not app_private.can_edit_event(p_event_id) then
      raise exception 'No puedes cambiar este evento.' using errcode = '42501';
    end if;
  end if;

  if exists (
    select 1
    from public.calendar_events e
    join public.calendar_event_groups g on g.event_id = e.id
    where e.evaluation_id = p_evaluation_id
      and e.id is distinct from p_event_id
      and g.group_id = any (v_groups)
  ) then
    raise exception 'Algún grupo ya tiene asignada esta evaluación.' using errcode = 'CA057';
  end if;

  if p_event_id is null then
    insert into public.calendar_events (kind, evaluation_id, starts_at, ends_at, audience, created_by)
    values (v_evaluation.kind, p_evaluation_id, p_opens_at, p_closes_at, 'grupos', (select auth.uid()))
    returning id into v_id;
    v_affected := v_groups;
  else
    v_before := app_private.event_snapshot(p_event_id);
    select v_groups || coalesce(array_agg(g.group_id), '{}') into v_affected
    from public.calendar_event_groups g
    where g.event_id = p_event_id;

    update public.calendar_events
    set starts_at = p_opens_at, ends_at = p_closes_at, updated_at = now()
    where id = p_event_id;
    delete from public.calendar_event_groups g
    where g.event_id = p_event_id and g.group_id <> all (v_groups);
  end if;

  insert into public.calendar_event_groups (event_id, group_id)
  select v_id, g from unnest(v_groups) as g
  on conflict (event_id, group_id) do nothing;
  update public.evaluations set assigned_only = true where id = p_evaluation_id and not assigned_only;
  perform app_private.sync_open_attempts(p_evaluation_id, v_affected);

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

-- Eliminar una asignación entrega los intentos abiertos y conserva los resultados.
create or replace function public.delete_calendar_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_evaluation uuid;
  v_groups uuid[];
begin
  -- Primero la evaluación, igual que assign_evaluation, para no trabarse entre sí.
  select e.evaluation_id into v_evaluation from public.calendar_events e where e.id = p_event_id;
  perform 1 from public.evaluations e where e.id = v_evaluation for no key update;

  perform 1 from public.calendar_events e where e.id = p_event_id for update;
  if not found or not app_private.can_edit_event(p_event_id) then
    raise exception 'No puedes eliminar este evento.' using errcode = '42501';
  end if;

  select array_agg(g.group_id) into v_groups
  from public.calendar_event_groups g
  where g.event_id = p_event_id;
  delete from public.calendar_events where id = p_event_id;
  if v_evaluation is not null then
    perform app_private.sync_open_attempts(v_evaluation, v_groups);
  end if;
end;
$$;

-- ── Lectura por rango ────────────────────────────────────────────────────────
-- Agrega la evaluación a la que lleva el evento y, para quien lo puede editar,
-- cuántos alumnos de sus grupos ya la empezaron.
drop function public.calendar_events_between(timestamptz, timestamptz);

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
  can_edit boolean,
  evaluation_id uuid,
  attempt_count bigint
)
language sql
stable
set search_path = ''
as $$
  select
    e.id, e.kind, coalesce(e.title, ev.title), coalesce(e.description, ev.description),
    e.starts_at, e.ends_at, e.audience,
    (
      select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'code', g.code) order by g.code), '[]'::jsonb)
      from public.calendar_event_groups eg
      join public.groups g on g.id = eg.group_id
      where eg.event_id = e.id
    ),
    permiso.can_edit,
    e.evaluation_id,
    case when permiso.can_edit and e.evaluation_id is not null then (
      select count(distinct a.student_id)
      from public.attempts a
      join public.group_students gs on gs.student_id = a.student_id
      join public.calendar_event_groups eg on eg.group_id = gs.group_id and eg.event_id = e.id
      where a.evaluation_id = e.evaluation_id
    ) end
  from public.calendar_events e
  left join public.evaluations ev on ev.id = e.evaluation_id
  cross join lateral (select app_private.can_edit_event(e.id) as can_edit) permiso
  where e.starts_at < p_to
    and coalesce(e.ends_at, e.starts_at) >= p_from
    -- La RLS oculta al alumno una evaluación archivada: su evento tampoco sale.
    and (e.evaluation_id is null or ev.id is not null)
  order by e.starts_at, e.id
$$;

revoke all on function
  public.assign_evaluation(uuid, uuid[], timestamptz, timestamptz, uuid),
  public.calendar_events_between(timestamptz, timestamptz)
from public, anon;
grant execute on function
  public.assign_evaluation(uuid, uuid[], timestamptz, timestamptz, uuid),
  public.calendar_events_between(timestamptz, timestamptz)
to authenticated;

-- Rollback (borra las asignaciones; los intentos y resultados se conservan, y las
-- evaluaciones asignadas vuelven a quedar abiertas a todo su curso):
--   drop trigger calendar_events_log_delete on public.calendar_events;
--   drop function app_private.log_event_delete();
--   drop function public.assign_evaluation(uuid, uuid[], timestamptz, timestamptz, uuid);
--   drop function public.calendar_events_between(timestamptz, timestamptz);
--   delete from public.calendar_events where evaluation_id is not null;
--   alter policy "questions_select" on public.questions
--     using (app_private.can_see_evaluation(evaluation_id));
--   alter policy "question_options_select" on public.question_options
--     using (app_private.can_see_evaluation(app_private.evaluation_of_question(question_id)));
--   Volver a crear con `create or replace` las versiones anteriores de:
--     start_attempt (20261121120000), reads_question_object (20261122050000),
--     event_snapshot, delete_calendar_event y calendar_events_between, con sus
--     permisos (20261223030000).
--   drop function app_private.sync_open_attempts(uuid, uuid[]);
--   drop function app_private.can_see_questions(uuid);
--   drop function app_private.student_window(uuid, uuid);
--   alter table public.calendar_events
--     drop constraint calendar_events_assignment_shape,
--     drop constraint calendar_events_title_by_kind,
--     drop constraint calendar_events_evaluation_by_kind,
--     drop constraint calendar_events_kind_check,
--     drop column evaluation_id,
--     alter column title set not null,
--     add constraint calendar_events_kind_check check (kind in ('aviso', 'evento'));
--   alter table public.evaluations drop column assigned_only;
