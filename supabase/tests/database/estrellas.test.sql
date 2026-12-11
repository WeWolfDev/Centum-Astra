-- Estrellas y racha del alumno (#57). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(12);

create function pg_temp.como(usuario text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario)::text, true)
$$;
grant execute on function pg_temp.como(text) to authenticated;

-- 1 admin · 2 alumna con racha · 3 alumno sin intentos · 4 alumna que hoy practicó
insert into auth.users (id, email) values
  ('f5700000-0000-0000-0000-000000000001', 'admin@estrellas.mx'),
  ('f5700000-0000-0000-0000-000000000002', 'ana@estrellas.mx'),
  ('f5700000-0000-0000-0000-000000000003', 'beto@estrellas.mx'),
  ('f5700000-0000-0000-0000-000000000004', 'caro@estrellas.mx');
insert into public.profiles (id, email, full_name, role, status) values
  ('f5700000-0000-0000-0000-000000000001', 'admin@estrellas.mx', 'Admin', 'admin', 'active'),
  ('f5700000-0000-0000-0000-000000000002', 'ana@estrellas.mx', 'Ana', 'student', 'active'),
  ('f5700000-0000-0000-0000-000000000003', 'beto@estrellas.mx', 'Beto', 'student', 'active'),
  ('f5700000-0000-0000-0000-000000000004', 'caro@estrellas.mx', 'Caro', 'student', 'active');
insert into public.courses (id, name) values ('f5710000-0000-0000-0000-000000000001', 'Curso');
insert into public.modules (id, course_id, title, position) values
  ('f5730000-0000-0000-0000-000000000001', 'f5710000-0000-0000-0000-000000000001', 'Biología', 0);
insert into public.evaluations (id, course_id, module_id, kind, title, time_limit_minutes, created_by) values
  ('f5750000-0000-0000-0000-000000000001', 'f5710000-0000-0000-0000-000000000001', 'f5730000-0000-0000-0000-000000000001', 'quiz', 'Quiz A', null, 'f5700000-0000-0000-0000-000000000001'),
  ('f5750000-0000-0000-0000-000000000002', 'f5710000-0000-0000-0000-000000000001', 'f5730000-0000-0000-0000-000000000001', 'cuestionario', 'Quiz B', null, 'f5700000-0000-0000-0000-000000000001'),
  ('f5750000-0000-0000-0000-000000000003', 'f5710000-0000-0000-0000-000000000001', null, 'simulador', 'Simulador', 120, 'f5700000-0000-0000-0000-000000000001');

-- Hoy es 2026-12-10 en Mérida (UTC-6). Ana: 12-09 (Quiz A dos veces y Quiz B),
-- 12-08 (Simulador a las 23:30, ya 12-09 en UTC), 12-07 (Quiz A), un hueco el
-- 12-06 y 12-05 (Quiz B). También un intento en curso, que no cuenta.
insert into public.attempts
  (evaluation_id, student_id, status, started_at, finished_at, total_questions, correct_count, percent, duration_seconds)
values
  ('f5750000-0000-0000-0000-000000000001', 'f5700000-0000-0000-0000-000000000002', 'submitted', '2026-12-09 09:00-06', '2026-12-09 09:10-06', 5, 3, 60, 600),
  ('f5750000-0000-0000-0000-000000000001', 'f5700000-0000-0000-0000-000000000002', 'submitted', '2026-12-09 18:00-06', '2026-12-09 18:10-06', 5, 5, 100, 600),
  ('f5750000-0000-0000-0000-000000000002', 'f5700000-0000-0000-0000-000000000002', 'submitted', '2026-12-09 19:00-06', '2026-12-09 19:10-06', 5, 4, 80, 600),
  ('f5750000-0000-0000-0000-000000000003', 'f5700000-0000-0000-0000-000000000002', 'expired', '2026-12-08 21:30-06', '2026-12-08 23:30-06', 120, 80, 66.67, 7200),
  ('f5750000-0000-0000-0000-000000000001', 'f5700000-0000-0000-0000-000000000002', 'submitted', '2026-12-07 10:00-06', '2026-12-07 10:10-06', 5, 2, 40, 600),
  ('f5750000-0000-0000-0000-000000000002', 'f5700000-0000-0000-0000-000000000002', 'submitted', '2026-12-05 10:00-06', '2026-12-05 10:10-06', 5, 2, 40, 600);
insert into public.attempts (evaluation_id, student_id, started_at) values
  ('f5750000-0000-0000-0000-000000000003', 'f5700000-0000-0000-0000-000000000002', '2026-12-10 08:00-06');
-- Caro: solo hoy.
insert into public.attempts
  (evaluation_id, student_id, status, started_at, finished_at, total_questions, correct_count, percent, duration_seconds)
values
  ('f5750000-0000-0000-0000-000000000001', 'f5700000-0000-0000-0000-000000000004', 'submitted', '2026-12-10 08:00-06', '2026-12-10 08:10-06', 5, 5, 100, 600);

-- ── Reglas ───────────────────────────────────────────────────────────────────
select is(
  (select total from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-10')), 5,
  'una estrella por evaluación al día; repetirla el mismo día no da otra y el intento en curso no cuenta'
);
select is(
  (select streak from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-10')), 3,
  'sin estrella hoy, la racha cuenta desde ayer hasta el primer hueco'
);
select is(
  (select earned_today from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-10')), false,
  'Ana todavía no gana estrella hoy'
);
select is(
  (select streak from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-09')), 3,
  'el simulador de las 23:30 cuenta para el día de Mérida, no para el de UTC'
);
select is(
  (select streak from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-11')), 0,
  'después de un día completo sin estrella, la racha se pierde'
);
select is(
  (select total from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-06')), 5,
  'el total cuenta todas las estrellas, aunque la racha se haya cortado'
);
select is(
  (select streak from app_private.star_summary('f5700000-0000-0000-0000-000000000002', '2026-12-06')), 1,
  'la racha no cuenta días posteriores al de hoy'
);
select is(
  (select row(total, streak, earned_today)::text from app_private.star_summary('f5700000-0000-0000-0000-000000000004', '2026-12-10')),
  '(1,1,t)',
  'practicar hoy aumenta la racha el mismo día'
);
select is(
  (select row(total, streak, earned_today)::text from app_private.star_summary('f5700000-0000-0000-0000-000000000003', '2026-12-10')),
  '(0,0,f)',
  'sin intentos no hay estrellas ni racha'
);

-- ── Quién las ve ─────────────────────────────────────────────────────────────
select pg_temp.como('f5700000-0000-0000-0000-000000000002');
set local role authenticated;
select is(
  (select total from public.my_stars()), 5,
  'la alumna ve sus propias estrellas'
);
select throws_ok(
  $$ select * from app_private.star_summary('f5700000-0000-0000-0000-000000000004', current_date) $$,
  '42501', null,
  'nadie consulta las estrellas de otra persona'
);
reset role;

select pg_temp.como('f5700000-0000-0000-0000-000000000001');
set local role authenticated;
select is(
  (select count(*)::int from public.my_stars()), 0,
  'un administrador no tiene estrellas'
);
reset role;

select * from finish();
rollback;
