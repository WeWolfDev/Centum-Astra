-- Meta del alumno (#56). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(13);

create function pg_temp.como(usuario text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario)::text, true)
$$;
grant execute on function pg_temp.como(text) to authenticated;

-- 1 admin · 2 profesor de Ana · 3 otro profesor · 4 Ana · 5 Beto (otro grupo)
insert into auth.users (id, email) values
  ('f5600000-0000-0000-0000-000000000001', 'admin@meta.mx'),
  ('f5600000-0000-0000-0000-000000000002', 'profe@meta.mx'),
  ('f5600000-0000-0000-0000-000000000003', 'otro@meta.mx'),
  ('f5600000-0000-0000-0000-000000000004', 'ana@meta.mx'),
  ('f5600000-0000-0000-0000-000000000005', 'beto@meta.mx');
insert into public.profiles (id, email, full_name, role, status) values
  ('f5600000-0000-0000-0000-000000000001', 'admin@meta.mx', 'Admin', 'admin', 'active'),
  ('f5600000-0000-0000-0000-000000000002', 'profe@meta.mx', 'Profe', 'teacher', 'active'),
  ('f5600000-0000-0000-0000-000000000003', 'otro@meta.mx', 'Otro', 'teacher', 'active'),
  ('f5600000-0000-0000-0000-000000000004', 'ana@meta.mx', 'Ana', 'student', 'active'),
  ('f5600000-0000-0000-0000-000000000005', 'beto@meta.mx', 'Beto', 'student', 'active');
insert into public.courses (id, name) values ('f5610000-0000-0000-0000-000000000001', 'Curso');
insert into public.groups (id, course_id, name, code, generation) values
  ('f5620000-0000-0000-0000-000000000001', 'f5610000-0000-0000-0000-000000000001', 'Grupo 1', 'MG1', '2027'),
  ('f5620000-0000-0000-0000-000000000002', 'f5610000-0000-0000-0000-000000000001', 'Grupo 2', 'MG2', '2027');
insert into public.group_teachers (group_id, teacher_id) values
  ('f5620000-0000-0000-0000-000000000001', 'f5600000-0000-0000-0000-000000000002'),
  ('f5620000-0000-0000-0000-000000000002', 'f5600000-0000-0000-0000-000000000003');
insert into public.group_students (group_id, student_id) values
  ('f5620000-0000-0000-0000-000000000001', 'f5600000-0000-0000-0000-000000000004'),
  ('f5620000-0000-0000-0000-000000000002', 'f5600000-0000-0000-0000-000000000005');

-- ── El alumno propone y cambia su meta ───────────────────────────────────────
select pg_temp.como('f5600000-0000-0000-0000-000000000004');
set local role authenticated;
select is(
  (select row(faculty, target_score)::text from public.set_my_goal('  Medicina UADY ', 1180)),
  '("Medicina UADY",1180)',
  'la alumna propone su facultad y su meta'
);
select is(
  (select row(faculty, target_score)::text from public.set_my_goal('Odontología UADY', 1150)),
  '("Odontología UADY",1150)',
  'la alumna cambia su meta'
);
select is((select count(*)::int from public.student_goals), 1, 'la meta es una sola por alumno');
select throws_ok(
  $$ select public.set_my_goal('   ', 1100) $$,
  'CA051', null,
  'la facultad no puede quedar vacía'
);
select throws_ok(
  $$ select public.set_my_goal('Medicina', 1301) $$,
  'CA052', null,
  'la meta está en la escala de 700 a 1300'
);
select throws_ok(
  $$ insert into public.student_goals (student_id, faculty, target_score)
     values ('f5600000-0000-0000-0000-000000000005', 'Derecho', 900) $$,
  '42501', null,
  'nadie escribe la tabla directamente'
);
reset role;

select pg_temp.como('f5600000-0000-0000-0000-000000000005');
set local role authenticated;
select lives_ok($$ select public.set_my_goal('Derecho', 900) $$, 'Beto propone su meta');
select is(
  (select array_agg(faculty) from public.student_goals),
  array['Derecho'],
  'cada alumno solo ve su meta'
);
select lives_ok($$ select public.clear_my_goal() $$, 'Beto quita su meta');
select is((select count(*)::int from public.student_goals), 0, 'la meta de Beto ya no existe');
reset role;

-- ── Quién más la ve ──────────────────────────────────────────────────────────
select pg_temp.como('f5600000-0000-0000-0000-000000000002');
set local role authenticated;
select is(
  (select array_agg(faculty) from public.student_goals),
  array['Odontología UADY'],
  'el profesor ve la meta de sus alumnos'
);
select throws_ok(
  $$ select public.set_my_goal('Medicina', 1200) $$,
  '42501', null,
  'un profesor no propone metas'
);
reset role;

select pg_temp.como('f5600000-0000-0000-0000-000000000003');
set local role authenticated;
select is((select count(*)::int from public.student_goals), 0, 'otro profesor no ve metas de alumnos ajenos');
reset role;

select * from finish();
rollback;
