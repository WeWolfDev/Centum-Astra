-- Retiro indirecto de material publicado (#68). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(21);

-- ── Datos de prueba ──────────────────────────────────────────────────────────
-- 1 admin · 2 profesor del curso
insert into auth.users (id, email) values
  ('c0000000-0000-0000-0000-000000000001', 'admin@retiro.mx'),
  ('c0000000-0000-0000-0000-000000000002', 'profe@retiro.mx');

insert into public.profiles (id, email, full_name, role, status) values
  ('c0000000-0000-0000-0000-000000000001', 'admin@retiro.mx', 'Admin', 'admin', 'active'),
  ('c0000000-0000-0000-0000-000000000002', 'profe@retiro.mx', 'Profe', 'teacher', 'active');

insert into public.courses (id, name) values
  ('c1000000-0000-0000-0000-000000000001', 'Curso'),
  ('c1000000-0000-0000-0000-000000000002', 'Otro curso');
insert into public.groups (id, course_id, name, code) values
  ('c2000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'Grupo', 'RG');
insert into public.group_teachers (group_id, teacher_id) values
  ('c2000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002');
-- m1 está habilitada para el grupo; m2 no. mx es de otro curso.
insert into public.modules (id, course_id, title, position) values
  ('c3000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'Matemático', 0),
  ('c3000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-000000000001', 'Lectora', 1),
  ('c3000000-0000-0000-0000-00000000000f', 'c1000000-0000-0000-0000-000000000002', 'Ajena', 0);
insert into public.group_modules (group_id, module_id, course_id) values
  ('c2000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001');
-- s1 tiene material publicado y un borrador; s2 está vacía; s3 está en m2; s4 solo tiene un borrador.
insert into public.sessions (id, module_id, title, position) values
  ('c4000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000001', 'Con publicado', 0),
  ('c4000000-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-000000000001', 'Vacía', 1),
  ('c4000000-0000-0000-0000-000000000003', 'c3000000-0000-0000-0000-000000000002', 'Área oculta', 0),
  ('c4000000-0000-0000-0000-000000000004', 'c3000000-0000-0000-0000-000000000001', 'Solo borrador', 2);
insert into public.materials (id, session_id, title, kind, external_url, status, created_by, published_by, published_at) values
  ('c5000000-0000-0000-0000-000000000001', 'c4000000-0000-0000-0000-000000000001', 'Publicado', 'external_link',
   'https://es.khanacademy.org/a', 'published', 'c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', now()),
  ('c5000000-0000-0000-0000-000000000002', 'c4000000-0000-0000-0000-000000000001', 'Borrador', 'external_link',
   'https://es.khanacademy.org/b', 'draft', 'c0000000-0000-0000-0000-000000000002', null, null),
  ('c5000000-0000-0000-0000-000000000003', 'c4000000-0000-0000-0000-000000000004', 'Otro borrador', 'external_link',
   'https://es.khanacademy.org/c', 'draft', 'c0000000-0000-0000-0000-000000000002', null, null);

create function pg_temp.como(usuario text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario)::text, true)
$$;
grant execute on function pg_temp.como(text) to authenticated;

create function pg_temp.areas_del_grupo() returns setof uuid language sql as $$
  select module_id from public.group_modules
  where group_id = 'c2000000-0000-0000-0000-000000000001' order by module_id
$$;

-- ── Profesor ─────────────────────────────────────────────────────────────────
select pg_temp.como('c0000000-0000-0000-0000-000000000002');
set local role authenticated;

select throws_ok(
  $$ update public.materials set session_id = 'c4000000-0000-0000-0000-000000000003'
     where id = 'c5000000-0000-0000-0000-000000000001' $$,
  '42501', 'Solo un administrador puede mover material publicado a otra clase.',
  'el profesor no mueve material publicado a otra clase'
);
select lives_ok(
  $$ update public.materials set session_id = 'c4000000-0000-0000-0000-000000000003'
     where id = 'c5000000-0000-0000-0000-000000000002' $$,
  'el profesor sí mueve un borrador a otra clase'
);
select throws_ok(
  $$ update public.sessions set module_id = 'c3000000-0000-0000-0000-000000000002', topic_id = null
     where id = 'c4000000-0000-0000-0000-000000000001' $$,
  '42501', 'Solo un administrador puede mover a otra área una clase con material publicado.',
  'el profesor no mueve a otra área una clase con material publicado'
);
select throws_ok(
  $$ update public.sessions set status = 'archived' where id = 'c4000000-0000-0000-0000-000000000001' $$,
  '42501', 'Solo un administrador puede retirar una clase con material publicado.',
  'el profesor no archiva una clase con material publicado'
);
select lives_ok(
  $$ update public.sessions set title = 'Con publicado (repaso)' where id = 'c4000000-0000-0000-0000-000000000001' $$,
  'el profesor sí renombra una clase con material publicado'
);
select lives_ok(
  $$ update public.sessions set module_id = 'c3000000-0000-0000-0000-000000000002', topic_id = null, position = 5
     where id = 'c4000000-0000-0000-0000-000000000004' $$,
  'el profesor sí mueve a otra área una clase que solo tiene borradores'
);
select lives_ok(
  $$ update public.sessions set status = 'archived' where id = 'c4000000-0000-0000-0000-000000000002' $$,
  'el profesor sí archiva una clase vacía'
);
select throws_ok(
  $$ select public.set_group_modules('c2000000-0000-0000-0000-000000000001',
       array['c3000000-0000-0000-0000-000000000002']::uuid[]) $$,
  '42501', 'Solo un administrador cambia las áreas de un grupo.',
  'el profesor no cambia las áreas de un grupo'
);
reset role;

select results_eq(
  $$ select session_id, status from public.materials where id = 'c5000000-0000-0000-0000-000000000001' $$,
  $$ values ('c4000000-0000-0000-0000-000000000001'::uuid, 'published'::text) $$,
  'el material publicado sigue en su clase'
);
select results_eq(
  $$ select module_id, status from public.sessions where id = 'c4000000-0000-0000-0000-000000000001' $$,
  $$ values ('c3000000-0000-0000-0000-000000000001'::uuid, 'active'::text) $$,
  'la clase con material publicado sigue en su área y activa'
);

-- ── Administrador ────────────────────────────────────────────────────────────
select pg_temp.como('c0000000-0000-0000-0000-000000000001');
set local role authenticated;

select lives_ok(
  $$ update public.materials set session_id = 'c4000000-0000-0000-0000-000000000002'
     where id = 'c5000000-0000-0000-0000-000000000001' $$,
  'el administrador mueve material publicado a otra clase'
);
select lives_ok(
  $$ update public.sessions set module_id = 'c3000000-0000-0000-0000-000000000002', topic_id = null, position = 6
     where id = 'c4000000-0000-0000-0000-000000000002' $$,
  'el administrador mueve a otra área una clase con material publicado'
);
select lives_ok(
  $$ update public.sessions set status = 'archived' where id = 'c4000000-0000-0000-0000-000000000002' $$,
  'el administrador archiva una clase con material publicado'
);

-- Áreas del grupo en una sola transacción.
select lives_ok(
  $$ select public.set_group_modules('c2000000-0000-0000-0000-000000000001',
       array['c3000000-0000-0000-0000-000000000001', 'c3000000-0000-0000-0000-000000000002']::uuid[]) $$,
  'el administrador habilita dos áreas'
);
select results_eq(
  $$ select * from pg_temp.areas_del_grupo() $$,
  $$ values ('c3000000-0000-0000-0000-000000000001'::uuid), ('c3000000-0000-0000-0000-000000000002'::uuid) $$,
  'el grupo tiene las dos áreas'
);
-- Quitar m1 y agregar un área de otro curso: la alta falla y la baja se revierte.
select throws_ok(
  $$ select public.set_group_modules('c2000000-0000-0000-0000-000000000001',
       array['c3000000-0000-0000-0000-000000000002', 'c3000000-0000-0000-0000-00000000000f']::uuid[]) $$,
  '23503', null, 'una alta inválida hace fallar todo el cambio'
);
select results_eq(
  $$ select * from pg_temp.areas_del_grupo() $$,
  $$ values ('c3000000-0000-0000-0000-000000000001'::uuid), ('c3000000-0000-0000-0000-000000000002'::uuid) $$,
  'si falla una alta, el grupo conserva sus áreas anteriores'
);
select lives_ok(
  $$ select public.set_group_modules('c2000000-0000-0000-0000-000000000001',
       array['c3000000-0000-0000-0000-000000000002']::uuid[]) $$,
  'el administrador deja solo una área'
);
-- Un null en el arreglo se ignora: m2 se quita y m1 se agrega.
select lives_ok(
  $$ select public.set_group_modules('c2000000-0000-0000-0000-000000000001',
       array['c3000000-0000-0000-0000-000000000001', null]::uuid[]) $$,
  'un null en las áreas no hace fallar el cambio'
);
select results_eq(
  $$ select * from pg_temp.areas_del_grupo() $$,
  $$ values ('c3000000-0000-0000-0000-000000000001'::uuid) $$,
  'con un null, el grupo queda solo con las áreas válidas'
);
select throws_ok(
  $$ select public.set_group_modules('c2000000-0000-0000-0000-0000000000ff', '{}'::uuid[]) $$,
  'P0002', null, 'un grupo que no existe se informa'
);
reset role;

select * from finish();
rollback;
