-- Quizzes y simuladores con apertura y cierre por grupo (#135). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(54);

-- ── Datos de prueba ──────────────────────────────────────────────────────────
-- 1 admin · 2 profesor de A1 y A2 · 3 profesor de A3 · 4 alumno de A1 ·
-- 5 alumno de A2 · 6 alumno de A3 (los tres grupos son del mismo curso)
insert into auth.users (id, email)
select ('f0000000-0000-0000-0000-00000000000' || n)::uuid, 'u' || n || '@asignacion.mx'
from generate_series(1, 6) as n;
insert into public.profiles (id, email, full_name, role, status)
select ('f0000000-0000-0000-0000-00000000000' || n)::uuid, 'u' || n || '@asignacion.mx', 'Usuario ' || n,
  case when n = 1 then 'admin' when n <= 3 then 'teacher' else 'student' end, 'active'
from generate_series(1, 6) as n;

insert into public.courses (id, name) values
  ('f1000000-0000-0000-0000-000000000001', 'Curso'),
  ('f1000000-0000-0000-0000-000000000002', 'Otro curso');
insert into public.groups (id, course_id, name, code) values
  ('f2000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'Grupo 1', 'A1'),
  ('f2000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000001', 'Grupo 2', 'A2'),
  ('f2000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000001', 'Grupo 3', 'A3'),
  ('f2000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000002', 'Grupo 4', 'B1');
insert into public.group_teachers (group_id, teacher_id) values
  ('f2000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002'),
  ('f2000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000002'),
  ('f2000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000003');
insert into public.group_students (group_id, student_id) values
  ('f2000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000004'),
  ('f2000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000005'),
  ('f2000000-0000-0000-0000-000000000003', 'f0000000-0000-0000-0000-000000000006');
insert into public.modules (id, course_id, title, position) values
  ('f3000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'Matemático', 0);
-- A3 no tiene habilitada el área del quiz.
insert into public.group_modules (group_id, module_id, course_id)
select ('f2000000-0000-0000-0000-00000000000' || n)::uuid, 'f3000000-0000-0000-0000-000000000001',
  'f1000000-0000-0000-0000-000000000001'
from generate_series(1, 2) as n;

-- 1 quiz · 2 simulador de 120 minutos · 3 cuestionario · 4 quiz en borrador
insert into public.evaluations (id, course_id, module_id, kind, title, time_limit_minutes, created_by) values
  ('f5000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001', 'quiz', 'Quiz', null, 'f0000000-0000-0000-0000-000000000001'),
  ('f5000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000001', null, 'simulador', 'Simulador', 120, 'f0000000-0000-0000-0000-000000000001'),
  ('f5000000-0000-0000-0000-000000000003', 'f1000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001', 'cuestionario', 'Cuestionario', null, 'f0000000-0000-0000-0000-000000000001'),
  ('f5000000-0000-0000-0000-000000000004', 'f1000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001', 'quiz', 'Borrador', null, 'f0000000-0000-0000-0000-000000000001');
insert into public.questions (id, evaluation_id, position, prompt, media_kind, media_path)
select ('f6000000-0000-0000-0000-00000000000' || n)::uuid, ('f5000000-0000-0000-0000-00000000000' || n)::uuid, 0, 'P' || n,
  case when n = 1 then 'image' end,
  case when n = 1 then 'f6000000-0000-0000-0000-000000000001/figura.png' end
from generate_series(1, 4) as n;
insert into public.question_options (id, question_id, position, body)
select ('f7000000-0000-0000-0000-0000000000' || n || o)::uuid, ('f6000000-0000-0000-0000-00000000000' || n)::uuid, o, 'O' || o
from generate_series(1, 4) as n, generate_series(0, 1) as o;
insert into public.question_keys (question_id, correct_option_ids)
select ('f6000000-0000-0000-0000-00000000000' || n)::uuid, array[('f7000000-0000-0000-0000-0000000000' || n || '0')::uuid]
from generate_series(1, 4) as n;
update public.evaluations set status = 'published'
where id in ('f5000000-0000-0000-0000-000000000001', 'f5000000-0000-0000-0000-000000000002', 'f5000000-0000-0000-0000-000000000003');

create function pg_temp.como(n integer) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', 'f0000000-0000-0000-0000-00000000000' || n)::text, true)
$$;
create function pg_temp.ev(n integer) returns uuid language sql as $$
  select ('f5000000-0000-0000-0000-00000000000' || n)::uuid
$$;
create function pg_temp.grupos(variadic n integer[]) returns uuid[] language sql as $$
  select array(select ('f2000000-0000-0000-0000-00000000000' || x)::uuid from unnest(n) as x)
$$;
-- Evento de una evaluación para un grupo, sin pasar por la RLS.
create function pg_temp.evento(n integer, grupo integer) returns uuid language sql security definer as $$
  select e.id from public.calendar_events e
  join public.calendar_event_groups g on g.event_id = e.id
  where e.evaluation_id = ('f5000000-0000-0000-0000-00000000000' || n)::uuid
    and g.group_id = ('f2000000-0000-0000-0000-00000000000' || grupo)::uuid
$$;
-- Eventos que ve la sesión, de hace un mes a dentro de un mes.
create function pg_temp.vistos() returns text[] language sql as $$
  select coalesce(array_agg(kind || ':' || title order by title), '{}')
  from public.calendar_events_between(now() - interval '1 month', now() + interval '1 month')
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ── Sin asignar: como antes ──────────────────────────────────────────────────
select pg_temp.como(5);
set local role authenticated;
select lives_ok($$ select public.start_attempt(pg_temp.ev(1)) $$, 'una evaluación sin asignar se inicia como antes');
select is((select expires_at from public.attempts), null, 'sin temporizador ni cierre, no vence');

-- ── Quién asigna ─────────────────────────────────────────────────────────────
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(2), now(), now() + interval '1 day') $$,
  '42501', null, 'el alumno no asigna'
);
reset role;
select pg_temp.como(3);
set local role authenticated;
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(1, 3), now(), now() + interval '1 day') $$,
  '42501', 'Solo puedes asignar a tus grupos.', 'el profesor no asigna si un grupo es ajeno'
);

reset role;
select pg_temp.como(1);
set local role authenticated;
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), '{}', now(), now() + interval '1 day') $$,
  'CA053', null, 'asignar exige un grupo'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(3), now(), now() + interval '1 day') $$,
  'CA058', null, 'no se asigna a un grupo sin el área habilitada'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(4), now(), now() + interval '1 day') $$,
  'CA058', null, 'no se asigna a un grupo de otro curso'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(3), pg_temp.grupos(1), now(), now() + interval '1 day') $$,
  'CA058', null, 'los cuestionarios no se asignan'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(4), pg_temp.grupos(1), now(), now() + interval '1 day') $$,
  'CA058', null, 'un borrador no se asigna'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(1), now(), null) $$,
  '23514', null, 'el cierre es obligatorio'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(1), now(), now() - interval '1 day') $$,
  '23514', null, 'el cierre va después de la apertura'
);

-- ── Asignar crea el evento ───────────────────────────────────────────────────
reset role;
select pg_temp.como(2);
set local role authenticated;
select lives_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(1), now() + interval '1 day', now() + interval '2 days') $$,
  'el profesor asigna a su grupo un quiz del curso'
);
select results_eq(
  $$ select kind, title, evaluation_id, starts_at, ends_at, groups #>> '{0,code}', can_edit, attempt_count
     from public.calendar_events_between(now(), now() + interval '1 month') $$,
  $$ values ('quiz', 'Quiz', pg_temp.ev(1), now() + interval '1 day', now() + interval '2 days', 'A1', true, 0::bigint) $$,
  'asignar crea el evento con lo necesario para enlazar a la evaluación'
);
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(1, 2), now(), now() + interval '1 day') $$,
  'CA057', null, 'un grupo no tiene dos ventanas de la misma evaluación'
);
select throws_ok(
  $$ select public.save_calendar_event('aviso', 'Disfraz', now(), 'grupos', p_group_ids => pg_temp.grupos(1), p_event_id => pg_temp.evento(1, 1)) $$,
  '23514', null, 'una asignación no se convierte en aviso'
);
select throws_ok(
  $$ select public.save_calendar_event('quiz', null, now(), 'grupos', now() + interval '9 days',
       p_group_ids => pg_temp.grupos(1, 2), p_event_id => pg_temp.evento(1, 1)) $$,
  '23514', null, 'una asignación solo se cambia con assign_evaluation'
);
select is(
  (select ends_at from public.calendar_events where id = pg_temp.evento(1, 1)),
  now() + interval '2 days', 'el intento de cambiarla no mueve el cierre'
);

-- ── Antes de la apertura ─────────────────────────────────────────────────────
reset role;
select pg_temp.como(4);
set local role authenticated;
select is(pg_temp.vistos(), array['quiz:Quiz'], 'el alumno ve el quiz de su grupo en el calendario');
select throws_ok($$ select public.start_attempt(pg_temp.ev(1)) $$, 'CA054', null, 'antes de la apertura no se inicia');
select is((select count(*) from public.questions where evaluation_id = pg_temp.ev(1)), 0::bigint,
  'antes de la apertura el alumno no lee las preguntas');
select is((select count(*) from public.question_options where question_id = 'f6000000-0000-0000-0000-000000000001'), 0::bigint,
  'antes de la apertura el alumno no lee las opciones');
select ok(not app_private.reads_question_object('f6000000-0000-0000-0000-000000000001/figura.png'),
  'antes de la apertura el alumno no abre las imágenes');

-- El alumno de A2 empezó antes de que se asignara: conserva y retoma su intento.
reset role;
select pg_temp.como(5);
set local role authenticated;
select is(pg_temp.vistos(), '{}'::text[], 'el alumno de un grupo sin asignar no ve el evento');
select is((select status from public.attempts), 'in_progress', 'asignar a otro grupo no cierra su intento');
select lives_ok($$ select public.start_attempt(pg_temp.ev(1)) $$, 'retoma el intento que ya tenía');
select is((select count(*) from public.questions where evaluation_id = pg_temp.ev(1)), 1::bigint,
  'quien ya empezó conserva las preguntas');
select public.submit_attempt((select id from public.attempts));
select throws_ok($$ select public.start_attempt(pg_temp.ev(1)) $$, 'CA056', null,
  'un grupo sin asignar no inicia una evaluación asignada');

-- ── Dentro de la ventana ─────────────────────────────────────────────────────
reset role;
select pg_temp.como(2);
set local role authenticated;
select is(
  (select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(1), now() - interval '1 hour', now() + interval '3 days', pg_temp.evento(1, 1))),
  pg_temp.evento(1, 1), 'cambiar las fechas conserva el evento'
);
select is(
  (select ends_at from public.calendar_events_between(now(), now() + interval '1 month')),
  now() + interval '3 days', 'cambiar el cierre actualiza el evento'
);
reset role;
select pg_temp.como(4);
set local role authenticated;
select is((select count(*) from public.questions where evaluation_id = pg_temp.ev(1)), 1::bigint,
  'al abrir, el alumno lee las preguntas');
select ok(app_private.reads_question_object('f6000000-0000-0000-0000-000000000001/figura.png'),
  'al abrir, el alumno abre las imágenes');
select is((select expires_at from public.start_attempt(pg_temp.ev(1))), now() + interval '3 days',
  'un quiz sin temporizador vence al cierre');
select public.save_answer((select id from public.attempts), 'f6000000-0000-0000-0000-000000000001',
  array['f7000000-0000-0000-0000-000000000010']::uuid[]);

-- ── Al llegar el cierre ──────────────────────────────────────────────────────
-- Se adelanta el reloj: la ventana y el vencimiento quedan en el pasado.
reset role;
update public.calendar_events set starts_at = now() - interval '2 days', ends_at = now() - interval '1 minute'
where evaluation_id = pg_temp.ev(1);
update public.attempts set started_at = now() - interval '1 hour', expires_at = now() - interval '1 minute'
where status = 'in_progress';
select is(app_private.close_expired_attempts(), 1, 'la tarea programada entrega el intento al cierre');
select results_eq(
  $$ select status, percent, finished_at from public.attempts where student_id = 'f0000000-0000-0000-0000-000000000004' $$,
  $$ values ('expired', 100.00::numeric(5, 2), now() - interval '1 minute') $$,
  'el intento queda entregado con sus respuestas'
);
select pg_temp.como(4);
set local role authenticated;
select throws_ok($$ select public.start_attempt(pg_temp.ev(1)) $$, 'CA055', null, 'después del cierre no se inicia');

-- ── Con intentos: fechas sí, preguntas no ────────────────────────────────────
reset role;
select pg_temp.como(1);
set local role authenticated;
select throws_ok(
  $$ update public.questions set prompt = 'Otra' where evaluation_id = pg_temp.ev(1) $$,
  'CA024', null, 'con intentos no se cambian las preguntas'
);
select lives_ok(
  $$ select public.assign_evaluation(pg_temp.ev(1), pg_temp.grupos(1, 2), now() - interval '1 day', now() + interval '1 day', pg_temp.evento(1, 1)) $$,
  'con intentos sí se cambian fechas y grupos'
);
select is(
  (select attempt_count from public.calendar_events_between(now(), now() + interval '1 day') where evaluation_id = pg_temp.ev(1)),
  2::bigint, 'el evento cuenta los alumnos que ya empezaron'
);

-- ── Simulador: temporizador contra cierre ────────────────────────────────────
select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(1), now() - interval '1 hour', now() + interval '30 minutes');
select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(2, 3), now() - interval '1 hour', now() + interval '1 day');
reset role;
select pg_temp.como(4);
set local role authenticated;
select is((select expires_at from public.start_attempt(pg_temp.ev(2))), now() + interval '30 minutes',
  'si el cierre llega antes que el temporizador, vence al cierre');
reset role;
select pg_temp.como(5);
set local role authenticated;
select is((select expires_at - started_at < interval '121 minutes' and expires_at - started_at > interval '119 minutes'
  from public.start_attempt(pg_temp.ev(2))), true, 'si no, vence con el temporizador');
select is((select attempt_count from public.calendar_events_between(now(), now() + interval '1 day') where kind = 'simulador'),
  null, 'el alumno no recibe cuántos empezaron');

reset role;
select pg_temp.como(1);
set local role authenticated;
select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(1), now() - interval '1 hour', now() + interval '5 hours', pg_temp.evento(2, 1));
select is(
  (select expires_at = started_at + interval '120 minutes' from public.attempts
   where evaluation_id = pg_temp.ev(2) and student_id = 'f0000000-0000-0000-0000-000000000004'),
  true, 'ampliar el cierre no da más tiempo que el temporizador'
);
select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(1), now() - interval '1 hour', now() - interval '1 second', pg_temp.evento(2, 1));
select results_eq(
  $$ select student_id, status from public.attempts where evaluation_id = pg_temp.ev(2) order by student_id $$,
  $$ values ('f0000000-0000-0000-0000-000000000004'::uuid, 'expired'), ('f0000000-0000-0000-0000-000000000005'::uuid, 'in_progress') $$,
  'cerrar antes entrega los intentos abiertos de ese grupo y no los de otros'
);
select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(3), now() - interval '1 hour', now() + interval '1 day', pg_temp.evento(2, 2));
select is(
  (select status from public.attempts where evaluation_id = pg_temp.ev(2) and student_id = 'f0000000-0000-0000-0000-000000000005'),
  'expired', 'quitar un grupo entrega sus intentos abiertos'
);

-- ── Eliminar la asignación ───────────────────────────────────────────────────
reset role;
select pg_temp.como(6);
set local role authenticated;
select lives_ok($$ select public.start_attempt(pg_temp.ev(2)) $$, 'el alumno de A3 inicia el simulador');
reset role;
select pg_temp.como(3);
set local role authenticated;
select throws_ok(
  $$ select public.assign_evaluation(pg_temp.ev(2), pg_temp.grupos(3), now(), now() + interval '2 days', pg_temp.evento(2, 3)) $$,
  '42501', 'No puedes cambiar este evento.', 'el profesor no cambia la asignación del administrador'
);
select throws_ok($$ select public.delete_calendar_event(pg_temp.evento(2, 3)) $$, '42501', null,
  'el profesor no elimina la asignación del administrador');
reset role;
select pg_temp.como(1);
set local role authenticated;
create temp table borrado as select pg_temp.evento(2, 3) as id;
select lives_ok($$ select public.delete_calendar_event((select id from borrado)) $$, 'el administrador elimina la asignación');
select is(
  (select status from public.attempts where student_id = 'f0000000-0000-0000-0000-000000000006'),
  'expired', 'eliminar entrega el intento abierto y conserva el resultado'
);
reset role;
select pg_temp.como(6);
set local role authenticated;
select throws_ok($$ select public.start_attempt(pg_temp.ev(2)) $$, 'CA056', null,
  'sin su evento, la evaluación no vuelve a abrirse para todos');

-- ── Evaluación archivada ─────────────────────────────────────────────────────
reset role;
update public.evaluations set status = 'archived' where id = pg_temp.ev(1);
select pg_temp.como(4);
set local role authenticated;
select ok(not ('quiz:Quiz' = any (pg_temp.vistos())), 'una evaluación archivada sale del calendario del alumno');

-- ── Auditoría ────────────────────────────────────────────────────────────────
reset role;
select pg_temp.como(1);
set local role authenticated;
select results_eq(
  $$ select action, count(*) from public.audit_logs
     where entity_id = (select id from borrado) group by action order by action $$,
  $$ values ('calendar_event.created', 1::bigint), ('calendar_event.deleted', 1::bigint), ('calendar_event.updated', 1::bigint) $$,
  'alta, cambio y baja de una asignación quedan en la auditoría'
);
select is(
  (select metadata #>> '{before,title}' from public.audit_logs
   where entity_id = (select id from borrado) and action = 'calendar_event.deleted'),
  'Simulador', 'la baja dice qué evaluación era'
);
-- Una evaluación publicada sin intentos se puede borrar: su evento se va con ella.
insert into public.evaluations (id, course_id, kind, title, time_limit_minutes, created_by) values
  ('f5000000-0000-0000-0000-000000000005', 'f1000000-0000-0000-0000-000000000001', 'simulador', 'Sin intentos', 60, 'f0000000-0000-0000-0000-000000000001');
insert into public.questions (id, evaluation_id, position, prompt) values
  ('f6000000-0000-0000-0000-000000000005', pg_temp.ev(5), 0, 'P5');
insert into public.question_options (id, question_id, position, body) values
  ('f7000000-0000-0000-0000-000000000050', 'f6000000-0000-0000-0000-000000000005', 0, 'O0'),
  ('f7000000-0000-0000-0000-000000000051', 'f6000000-0000-0000-0000-000000000005', 1, 'O1');
insert into public.question_keys (question_id, correct_option_ids) values
  ('f6000000-0000-0000-0000-000000000005', array['f7000000-0000-0000-0000-000000000050']::uuid[]);
update public.evaluations set status = 'published' where id = pg_temp.ev(5);
create temp table cascada as
  select public.assign_evaluation(pg_temp.ev(5), pg_temp.grupos(1), now(), now() + interval '1 day') as id;
delete from public.evaluations where id = pg_temp.ev(5);
select is(
  (select count(*) from public.audit_logs where entity_id = (select id from cascada) and action = 'calendar_event.deleted'),
  1::bigint, 'borrar la evaluación también deja la baja del evento en la auditoría'
);
reset role;

select * from finish();
rollback;
