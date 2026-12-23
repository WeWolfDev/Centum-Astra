-- Calendario: avisos y eventos por audiencia (#135). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(41);

-- ── Datos de prueba ──────────────────────────────────────────────────────────
-- 1 admin · 2 profesor de K1 y K2 · 3 profesor de K3 · 4 alumno de K1 ·
-- 5 alumno de K3 · 6 alumno suspendido de K1
insert into auth.users (id, email)
select ('d0000000-0000-0000-0000-00000000000' || n)::uuid, 'u' || n || '@calendario.mx'
from generate_series(1, 6) as n;

insert into public.profiles (id, email, full_name, role, status) values
  ('d0000000-0000-0000-0000-000000000001', 'u1@calendario.mx', 'Admin', 'admin', 'active'),
  ('d0000000-0000-0000-0000-000000000002', 'u2@calendario.mx', 'Profe 1', 'teacher', 'active'),
  ('d0000000-0000-0000-0000-000000000003', 'u3@calendario.mx', 'Profe 2', 'teacher', 'active'),
  ('d0000000-0000-0000-0000-000000000004', 'u4@calendario.mx', 'Alumno 1', 'student', 'active'),
  ('d0000000-0000-0000-0000-000000000005', 'u5@calendario.mx', 'Alumno 2', 'student', 'active'),
  ('d0000000-0000-0000-0000-000000000006', 'u6@calendario.mx', 'Suspendido', 'student', 'suspended');

insert into public.courses (id, name) values ('d1000000-0000-0000-0000-000000000001', 'Curso');
insert into public.groups (id, course_id, name, code) values
  ('d2000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'Grupo 1', 'K1'),
  ('d2000000-0000-0000-0000-000000000002', 'd1000000-0000-0000-0000-000000000001', 'Grupo 2', 'K2'),
  ('d2000000-0000-0000-0000-000000000003', 'd1000000-0000-0000-0000-000000000001', 'Grupo 3', 'K3');
insert into public.group_teachers (group_id, teacher_id) values
  ('d2000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002'),
  ('d2000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002'),
  ('d2000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000003');
insert into public.group_students (group_id, student_id) values
  ('d2000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000004'),
  ('d2000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000005'),
  ('d2000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000006');

create function pg_temp.como(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'd0000000-0000-0000-0000-00000000000' || n)::text, true)
$$;
-- Títulos de enero de 2027 que ve la sesión actual, en el orden de la RPC.
create function pg_temp.enero() returns text[] language sql as $$
  select coalesce(array_agg(title order by n), '{}')
  from public.calendar_events_between('2027-01-01Z', '2027-02-01Z') with ordinality
    as e (id, kind, title, description, starts_at, ends_at, audience, groups, can_edit, evaluation_id, attempt_count, n)
$$;
create function pg_temp.evento(titulo text) returns uuid language sql security definer as $$
  select id from public.calendar_events where title = titulo
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ── Administrador ────────────────────────────────────────────────────────────
select pg_temp.como(1);
set local role authenticated;

select lives_ok(
  $$ select public.save_calendar_event('aviso', ' Junta ', '2027-01-20 17:00Z', 'profesores') $$,
  'el administrador publica un aviso solo para profesores'
);
select lives_ok(
  $$ select public.save_calendar_event('evento', 'Dudas', '2027-01-10 17:00Z', 'todos', '2027-01-10 18:00Z') $$,
  'el administrador publica un evento para todos'
);
select lives_ok(
  $$ select public.save_calendar_event('aviso', 'K1 y K3', '2027-01-15 17:00Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000003', null]::uuid[]) $$,
  'el administrador publica para cualquier grupo; un null se ignora'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'Sin grupo', '2027-01-15Z', 'grupos', p_group_ids => null) $$,
  'CA053', null, 'publicar por grupos exige al menos uno'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', '  ', '2027-01-15Z', 'todos') $$,
  '23514', null, 'el título es obligatorio'
);
select throws_ok(
  $$ select public.save_calendar_event('evento', 'Al revés', '2027-01-15Z', 'todos', '2027-01-14Z') $$,
  '23514', null, 'el fin va después del inicio'
);
select throws_ok(
  $$ select public.save_calendar_event('quiz', 'Quiz suelto', '2027-01-15Z', 'todos') $$,
  '23514', null, 'un quiz no se crea como evento suelto'
);

-- ── Profesor de K1 y K2 ──────────────────────────────────────────────────────
reset role;
select pg_temp.como(2);
set local role authenticated;

select lives_ok(
  $$ select public.save_calendar_event('evento', 'Repaso K1', '2027-01-12 17:00Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000001']::uuid[]) $$,
  'el profesor crea un evento para su grupo'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'Ajeno', '2027-01-12Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000003']::uuid[]) $$,
  '42501', 'Solo puedes publicar para tus grupos.', 'el profesor no publica si un grupo es ajeno'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'A todos', '2027-01-12Z', 'todos') $$,
  '42501', null, 'el profesor no publica para todos'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'A profes', '2027-01-12Z', 'profesores') $$,
  '42501', null, 'el profesor no publica para profesores'
);
select is(pg_temp.enero(), array['Dudas', 'Repaso K1', 'K1 y K3', 'Junta'],
  'el profesor ve lo de sus grupos, profesores y todos, por fecha');
select results_eq(
  $$ select title, can_edit from public.calendar_events_between('2027-01-01Z', '2027-02-01Z') $$,
  $$ values ('Dudas', false), ('Repaso K1', true), ('K1 y K3', false), ('Junta', false) $$,
  'el profesor solo puede editar lo suyo'
);
select is(
  (select array(select g ->> 'code' from jsonb_array_elements(groups) as g)
   from public.calendar_events_between('2027-01-01Z', '2027-02-01Z') where title = 'K1 y K3'),
  array['K1'], 'el profesor no ve a qué grupos ajenos se envió'
);
select throws_ok(
  $$ select public.delete_calendar_event(pg_temp.evento('K1 y K3')) $$,
  '42501', null, 'el profesor no borra lo del administrador, aunque sea para su grupo'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'Tomado', '2027-01-12Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000001']::uuid[], p_event_id => pg_temp.evento('Junta')) $$,
  '42501', null, 'el profesor no se apropia de un evento ajeno'
);
select lives_ok(
  $$ select public.save_calendar_event('evento', 'Repaso K2', '2027-01-13 17:00Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000002']::uuid[], p_event_id => pg_temp.evento('Repaso K1')) $$,
  'el profesor mueve su evento a otro de sus grupos'
);

-- ── Profesor de otro grupo ───────────────────────────────────────────────────
reset role;
select pg_temp.como(3);
set local role authenticated;

select is(pg_temp.enero(), array['Dudas', 'K1 y K3', 'Junta'], 'otro profesor no ve eventos de grupos ajenos');
select throws_ok(
  $$ select public.save_calendar_event('evento', 'Intruso', '2027-01-13Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000002']::uuid[]) $$,
  '42501', null, 'un profesor de otro grupo no crea en él'
);
select throws_ok(
  $$ select public.save_calendar_event('evento', 'Intruso', '2027-01-13Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000003']::uuid[], p_event_id => pg_temp.evento('Repaso K2')) $$,
  '42501', null, 'un profesor de otro grupo no edita el evento'
);
select throws_ok(
  $$ select public.delete_calendar_event(pg_temp.evento('Repaso K2')) $$,
  '42501', null, 'un profesor de otro grupo no elimina el evento'
);
select throws_ok(
  $$ insert into public.calendar_events (kind, title, starts_at, audience, created_by)
     values ('aviso', 'Directo', '2027-01-13Z', 'todos', 'd0000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'nadie escribe la tabla directamente'
);

-- ── Alumnos ──────────────────────────────────────────────────────────────────
reset role;
select pg_temp.como(4);
set local role authenticated;

select is(pg_temp.enero(), array['Dudas', 'K1 y K3'],
  'el alumno ve lo de su grupo y lo de todos; no el aviso de profesores ni lo que ya se movió a K2');
select is((select count(*) from public.calendar_events where audience = 'profesores'), 0::bigint,
  'el alumno tampoco lee el aviso de profesores en la tabla');
select is((select count(*) from public.calendar_event_groups), 1::bigint, 'el alumno solo ve su grupo');
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'Mío', '2027-01-13Z', 'grupos',
       p_group_ids => array['d2000000-0000-0000-0000-000000000001']::uuid[]) $$,
  '42501', null, 'el alumno no crea'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'Mío', '2027-01-13Z', 'todos', p_event_id => pg_temp.evento('Dudas')) $$,
  '42501', null, 'el alumno no edita'
);
select throws_ok(
  $$ select public.delete_calendar_event(pg_temp.evento('Dudas')) $$,
  '42501', null, 'el alumno no elimina'
);
select throws_ok($$ insert into public.calendar_event_groups
  values (pg_temp.evento('Junta'), 'd2000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'el alumno no se agrega un evento');
select throws_ok($$ update public.calendar_events set title = 'x' $$, '42501', null, 'el alumno no actualiza la tabla');
select throws_ok($$ delete from public.calendar_events $$, '42501', null, 'el alumno no borra de la tabla');

reset role;
select pg_temp.como(6);
set local role authenticated;
select is(pg_temp.enero(), '{}'::text[], 'una cuenta suspendida no ve nada');

reset role;
set local role anon;
select throws_ok($$ select * from public.calendar_events_between('2027-01-01Z', '2027-02-01Z') $$,
  '42501', null, 'sin sesión no se consulta el calendario');

-- ── Rango y cambios de grupo ─────────────────────────────────────────────────
reset role;
select pg_temp.como(1);
set local role authenticated;
select is(pg_temp.enero(), array['Dudas', 'Repaso K2', 'K1 y K3', 'Junta'], 'el administrador ve todo');
select is(
  (select count(*) from public.calendar_events_between('2027-01-10 17:30Z', '2027-01-10 17:45Z')),
  1::bigint, 'un evento en curso cuenta dentro del rango'
);
select is(
  (select count(*) from public.calendar_events_between('2027-01-01Z', '2027-01-10 17:00Z')),
  0::bigint, 'el final del rango no se incluye'
);
select lives_ok(
  $$ select public.save_calendar_event('aviso', 'K1 y K3', '2027-01-15 17:00Z', 'todos', p_event_id => pg_temp.evento('K1 y K3')) $$,
  'el administrador cambia la audiencia'
);
select is(
  (select count(*) from public.calendar_event_groups where event_id = pg_temp.evento('K1 y K3')),
  0::bigint, 'al publicar para todos se quitan los grupos'
);

-- Un profesor que deja el grupo ya no cambia lo que publicó en él.
delete from public.group_teachers
where group_id = 'd2000000-0000-0000-0000-000000000002' and teacher_id = 'd0000000-0000-0000-0000-000000000002';
reset role;
select pg_temp.como(2);
set local role authenticated;
select throws_ok(
  $$ select public.delete_calendar_event(pg_temp.evento('Repaso K2')) $$,
  '42501', null, 'el profesor que dejó el grupo ya no elimina su evento'
);

-- ── Auditoría ────────────────────────────────────────────────────────────────
reset role;
select pg_temp.como(1);
set local role authenticated;
create temp table borrado as select pg_temp.evento('Repaso K2') as id;
select lives_ok($$ select public.delete_calendar_event((select id from borrado)) $$,
  'el administrador elimina el evento de un profesor');
select results_eq(
  $$ select action, actor_id, metadata #>> '{before,title}', metadata #>> '{after,title}'
     from public.audit_logs where entity_id = (select id from borrado) order by action $$,
  $$ values
     ('calendar_event.created', 'd0000000-0000-0000-0000-000000000002'::uuid, null, 'Repaso K1'),
     ('calendar_event.deleted', 'd0000000-0000-0000-0000-000000000001'::uuid, 'Repaso K2', null),
     ('calendar_event.updated', 'd0000000-0000-0000-0000-000000000002'::uuid, 'Repaso K1', 'Repaso K2') $$,
  'alta, cambio y baja quedan en la auditoría con quién y qué'
);
reset role;

select * from finish();
rollback;
