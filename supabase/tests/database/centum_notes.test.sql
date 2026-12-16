-- Centum Notes (#54). Ejecutar con `supabase test db`.
-- Son material marcado con is_note: aquí solo se prueba lo propio de las
-- notas; la carga, la confirmación y la RLS del material están en
-- storage.test.sql y material.test.sql.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(10);

-- ── Datos de prueba ──────────────────────────────────────────────────────────
-- 1 profesor del curso · 2 alumno del grupo · 3 alumno de otro grupo
insert into auth.users (id, email) values
  ('f0000000-0000-0000-0000-000000000001', 'profe@notas.mx'),
  ('f0000000-0000-0000-0000-000000000002', 'alumno@notas.mx'),
  ('f0000000-0000-0000-0000-000000000003', 'ajeno@notas.mx');

insert into public.profiles (id, email, full_name, role, status) values
  ('f0000000-0000-0000-0000-000000000001', 'profe@notas.mx', 'Profe', 'teacher', 'active'),
  ('f0000000-0000-0000-0000-000000000002', 'alumno@notas.mx', 'Alumno', 'student', 'active'),
  ('f0000000-0000-0000-0000-000000000003', 'ajeno@notas.mx', 'Ajeno', 'student', 'active');

insert into public.courses (id, name) values
  ('f1000000-0000-0000-0000-000000000001', 'Curso');
insert into public.groups (id, course_id, name, code) values
  ('f2000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'A1', 'NA1'),
  ('f2000000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-000000000001', 'A2', 'NA2');
insert into public.group_teachers (group_id, teacher_id) values
  ('f2000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001');
insert into public.group_students (group_id, student_id) values
  ('f2000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002'),
  ('f2000000-0000-0000-0000-000000000002', 'f0000000-0000-0000-0000-000000000003');
insert into public.modules (id, course_id, title) values
  ('f3000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 'Matemático');
-- Solo el grupo A1 tiene el área.
insert into public.group_modules (group_id, module_id, course_id) values
  ('f2000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001');
insert into public.sessions (id, module_id, title, position) values
  ('f4000000-0000-0000-0000-000000000001', 'f3000000-0000-0000-0000-000000000001', 'Clase 1', 0);

create function pg_temp.como(usuario text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario)::text, true)
$$;
grant execute on function pg_temp.como(text) to authenticated;

-- ── Formatos ─────────────────────────────────────────────────────────────────
select pg_temp.como('f0000000-0000-0000-0000-000000000001');
set local role authenticated;

select lives_ok(
  $$ insert into public.materials (id, session_id, title, kind, storage_path, status, created_by, is_note) values
     ('f5000000-0000-0000-0000-000000000001', 'f4000000-0000-0000-0000-000000000001', 'Tarea 1',
      'document', 'f5000000-0000-0000-0000-000000000001/tarea-1.pdf', 'draft',
      'f0000000-0000-0000-0000-000000000001', true) $$,
  'el profesor registra una Centum Note en PDF'
);
select lives_ok(
  $$ insert into public.materials (id, session_id, title, kind, storage_path, status, created_by, is_note) values
     ('f5000000-0000-0000-0000-000000000002', 'f4000000-0000-0000-0000-000000000001', 'Tarea 2',
      'document', 'f5000000-0000-0000-0000-000000000002/tarea-2.PPTX', 'draft',
      'f0000000-0000-0000-0000-000000000001', true) $$,
  'acepta PowerPoint sin importar mayúsculas'
);
select lives_ok(
  $$ insert into public.materials (id, session_id, title, kind, storage_path, status, created_by, is_note) values
     ('f5000000-0000-0000-0000-000000000003', 'f4000000-0000-0000-0000-000000000001', 'Tarea 3',
      'document', 'f5000000-0000-0000-0000-000000000003/tarea-3.docx', 'draft',
      'f0000000-0000-0000-0000-000000000001', true) $$,
  'acepta Word'
);
select throws_ok(
  $$ insert into public.materials (session_id, title, kind, storage_path, status, created_by, is_note) values
     ('f4000000-0000-0000-0000-000000000001', 'Comprimido', 'document',
      'f5000000-0000-0000-0000-000000000004/tareas.zip', 'draft',
      'f0000000-0000-0000-0000-000000000001', true) $$,
  '23514', null, 'una Centum Note no puede ser un comprimido'
);
select throws_ok(
  $$ insert into public.materials (session_id, title, kind, storage_path, status, created_by, is_note) values
     ('f4000000-0000-0000-0000-000000000001', 'Imagen', 'image',
      'f5000000-0000-0000-0000-000000000005/tarea.png', 'draft',
      'f0000000-0000-0000-0000-000000000001', true) $$,
  '23514', null, 'una Centum Note no puede ser una imagen'
);
select throws_ok(
  $$ insert into public.materials (session_id, title, kind, external_url, status, created_by,
       published_by, published_at, is_note) values
     ('f4000000-0000-0000-0000-000000000001', 'Enlace', 'external_link', 'https://canva.com/x',
      'published', 'f0000000-0000-0000-0000-000000000001',
      'f0000000-0000-0000-0000-000000000001', now(), true) $$,
  '23514', null, 'una Centum Note no puede ser un enlace'
);
select is(
  (select is_note from public.materials where id = 'f5000000-0000-0000-0000-000000000001'),
  true, 'la nota queda marcada'
);

-- Publica la primera nota como si ya se hubiera confirmado su archivo.
reset role;
update public.materials
set file_version = 1, status = 'published',
    published_by = 'f0000000-0000-0000-0000-000000000001', published_at = now()
where id = 'f5000000-0000-0000-0000-000000000001';

-- ── Lectura del alumno ───────────────────────────────────────────────────────
select pg_temp.como('f0000000-0000-0000-0000-000000000002');
set local role authenticated;

select results_eq(
  $$ select m.title, s.title, mo.title
     from public.materials m
     join public.sessions s on s.id = m.session_id
     join public.modules mo on mo.id = s.module_id
     where m.is_note and m.status = 'published' $$,
  $$ values ('Tarea 1'::text, 'Clase 1'::text, 'Matemático'::text) $$,
  'el alumno ve la nota publicada de su área con su clase y su módulo, y no los borradores'
);
select is_empty(
  $$ update public.materials set title = 'Cambiada'
     where id = 'f5000000-0000-0000-0000-000000000001' returning id $$,
  'el alumno no modifica la nota'
);

select pg_temp.como('f0000000-0000-0000-0000-000000000003');
select is_empty(
  $$ select id from public.materials where is_note $$,
  'un alumno sin el área no ve la nota'
);

select * from finish();
rollback;
