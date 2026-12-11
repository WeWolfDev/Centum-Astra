-- Términos de uso y firma del adulto responsable (#62). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(40);

-- Mismo helper que storage.test.sql: sube o reemplaza como la API.
create function pg_temp.subir(bucket text, ruta text, mime text, tamano bigint)
returns void language plpgsql as $$
begin
  update storage.objects
  set metadata = jsonb_build_object('mimetype', mime, 'size', tamano),
      version = gen_random_uuid()::text
  where bucket_id = bucket and name = ruta;
  if not found then
    insert into storage.objects (bucket_id, name, owner, metadata, version)
    values (bucket, ruta, (select auth.uid()),
            jsonb_build_object('mimetype', mime, 'size', tamano), gen_random_uuid()::text);
  end if;
end;
$$;
grant execute on function pg_temp.subir(text, text, text, bigint) to authenticated;

create function pg_temp.como(usuario text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario)::text, true)
$$;
grant execute on function pg_temp.como(text) to authenticated;

-- 1 admin · 2 profesor · 3 alumno mayor · 4 alumno menor · 5 otro admin
insert into auth.users (id, email) values
  ('f6200000-0000-0000-0000-000000000001', 'admin@terminos.mx'),
  ('f6200000-0000-0000-0000-000000000002', 'profe@terminos.mx'),
  ('f6200000-0000-0000-0000-000000000003', 'mayor@terminos.mx'),
  ('f6200000-0000-0000-0000-000000000004', 'menor@terminos.mx'),
  ('f6200000-0000-0000-0000-000000000005', 'admin2@terminos.mx');
insert into public.profiles (id, email, full_name, role, status) values
  ('f6200000-0000-0000-0000-000000000001', 'admin@terminos.mx', 'Admin', 'admin', 'active'),
  ('f6200000-0000-0000-0000-000000000002', 'profe@terminos.mx', 'Profe', 'teacher', 'active'),
  ('f6200000-0000-0000-0000-000000000003', 'mayor@terminos.mx', 'Mayor', 'student', 'active'),
  ('f6200000-0000-0000-0000-000000000004', 'menor@terminos.mx', 'Menor', 'student', 'active'),
  ('f6200000-0000-0000-0000-000000000005', 'admin2@terminos.mx', 'Admin dos', 'admin', 'active');

-- ── Sin términos publicados no hay bloqueo ───────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000003');
set local role authenticated;
select is(
  app_private.current_app_role(), 'student',
  'sin términos publicados el alumno entra'
);
select is(
  (select row(terms_pending, signature_pending, terms_version_id)::text from public.my_access_status()),
  '(f,f,)',
  'sin términos publicados no hay nada pendiente'
);
reset role;

-- ── Publicar ─────────────────────────────────────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000003');
set local role authenticated;
select throws_ok(
  $$ select public.publish_terms('Términos del alumno') $$,
  '42501', null,
  'el alumno no publica términos'
);
reset role;

select pg_temp.como('f6200000-0000-0000-0000-000000000001');
set local role authenticated;
select throws_ok(
  $$ select public.publish_terms('   ') $$,
  'CA042', null,
  'no se publican términos vacíos'
);
select lives_ok(
  $$ select public.publish_terms('Términos versión 1') $$,
  'el administrador publica la primera versión'
);
select is(
  app_private.current_app_role(), 'admin',
  'quien publica queda con los términos aceptados'
);
select throws_ok(
  $$ insert into public.terms_versions (version, body) values (9, 'directo') $$,
  '42501', null,
  'nadie inserta versiones sin la función'
);
reset role;

select is(
  (select version from public.terms_versions order by version desc limit 1), 1,
  'la primera versión es la 1'
);
select is(
  (select count(*)::int from public.audit_logs where action = 'terms.publish'), 1,
  'la publicación queda en la auditoría'
);

-- ── Aceptar ──────────────────────────────────────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000002');
set local role authenticated;
select is(
  app_private.current_app_role(), null,
  'el profesor no usa la plataforma sin aceptar'
);
select is(
  (select row(terms_pending, signature_pending, terms_version, terms_body)::text from public.my_access_status()),
  '(t,f,1,"Términos versión 1")',
  'el profesor ve qué versión le falta aceptar'
);
select is(
  (select role from public.profiles where id = 'f6200000-0000-0000-0000-000000000002'), 'teacher',
  'aun sin aceptar puede leer su propio perfil'
);
select throws_ok(
  $$ select public.accept_terms(gen_random_uuid()) $$,
  'CA041', null,
  'solo se acepta la versión vigente'
);
select lives_ok(
  $$ select public.accept_terms((select terms_version_id from public.my_access_status())) $$,
  'el profesor acepta la versión vigente'
);
select lives_ok(
  $$ select public.accept_terms((select id from public.terms_versions where version = 1)) $$,
  'aceptar dos veces no falla'
);
select is(
  app_private.current_app_role(), 'teacher',
  'después de aceptar, entra'
);
select is(
  (select count(*)::int from public.terms_acceptances), 1,
  'el profesor solo ve su propia aceptación'
);
select throws_ok(
  $$ insert into public.terms_acceptances (user_id, terms_version_id)
     values ('f6200000-0000-0000-0000-000000000003', (select id from public.terms_versions limit 1)) $$,
  '42501', null,
  'nadie acepta por otra persona'
);
reset role;

select is(
  (select row(user_id, (select version from public.terms_versions v where v.id = terms_version_id))::text
   from public.terms_acceptances where user_id = 'f6200000-0000-0000-0000-000000000002'),
  '(f6200000-0000-0000-0000-000000000002,1)',
  'la aceptación guarda usuario y versión'
);
select ok(
  (select accepted_at is not null from public.terms_acceptances
   where user_id = 'f6200000-0000-0000-0000-000000000002'),
  'la aceptación guarda la fecha'
);

-- ── Menor de edad ────────────────────────────────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000004');
set local role authenticated;
select throws_ok(
  $$ select public.set_student_minor('f6200000-0000-0000-0000-000000000004', false) $$,
  '42501', null,
  'el alumno no cambia su propio dato de menor de edad'
);
reset role;

select pg_temp.como('f6200000-0000-0000-0000-000000000001');
set local role authenticated;
select throws_ok(
  $$ select public.set_student_minor('f6200000-0000-0000-0000-000000000002', true) $$,
  'CA043', null,
  'solo un alumno puede ser menor de edad'
);
select lives_ok(
  $$ select public.set_student_minor('f6200000-0000-0000-0000-000000000004', true) $$,
  'el administrador marca al alumno como menor'
);
reset role;

select pg_temp.como('f6200000-0000-0000-0000-000000000004');
set local role authenticated;
select lives_ok(
  $$ select public.accept_terms((select terms_version_id from public.my_access_status())) $$,
  'el menor acepta los términos'
);
select is(
  app_private.current_app_role(), null,
  'el menor no entra sin la firma del adulto'
);
select throws_ok(
  $$ select public.register_guardian_signature('f6200000-0000-0000-0000-000000000004',
       'f6200000-0000-0000-0000-000000000004/firma.pdf') $$,
  '42501', null,
  'el alumno no da por firmada su propia autorización'
);
select throws_ok(
  $$ insert into public.guardian_signatures (student_id, storage_path)
     values ('f6200000-0000-0000-0000-000000000004', 'f6200000-0000-0000-0000-000000000004/firma.pdf') $$,
  '42501', null,
  'tampoco escribiendo directo en la tabla'
);
reset role;

-- ── Firma ────────────────────────────────────────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000001');
set local role authenticated;
select throws_ok(
  $$ select public.register_guardian_signature('f6200000-0000-0000-0000-000000000004',
       'f6200000-0000-0000-0000-000000000004/firma.pdf') $$,
  'CA044', null,
  'sin documento subido no se registra la firma'
);
select lives_ok(
  $$ select pg_temp.subir('terminos', 'f6200000-0000-0000-0000-000000000004/firma.pdf', 'application/pdf', 500) $$,
  'el administrador sube el escaneo firmado'
);
select throws_ok(
  $$ select public.register_guardian_signature('f6200000-0000-0000-0000-000000000003',
       'f6200000-0000-0000-0000-000000000004/firma.pdf') $$,
  'CA044', null,
  'el documento debe estar en la carpeta del alumno'
);
select is(
  (select array_agg(email order by email) from public.list_access_pending()),
  array['admin2@terminos.mx', 'mayor@terminos.mx', 'menor@terminos.mx'],
  'el administrador ve quién tiene algo pendiente'
);
select lives_ok(
  $$ select public.register_guardian_signature('f6200000-0000-0000-0000-000000000004',
       'f6200000-0000-0000-0000-000000000004/firma.pdf') $$,
  'el administrador registra la firma'
);
reset role;

select pg_temp.como('f6200000-0000-0000-0000-000000000004');
set local role authenticated;
select is(
  app_private.current_app_role(), 'student',
  'con la firma registrada, el menor entra'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'terminos'), 0,
  'el alumno no lee los documentos firmados'
);
reset role;

-- ── Administrador con términos pendientes ────────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000005');
set local role authenticated;
select is(
  (select count(*)::int from public.profiles), 1,
  'sin aceptar, RLS le niega los perfiles ajenos aunque sea administrador'
);
select is(
  (select count(*)::int from public.list_access_pending()), 0,
  'tampoco ve la lista de pendientes'
);
reset role;

-- ── Versión nueva ────────────────────────────────────────────────────────────
select pg_temp.como('f6200000-0000-0000-0000-000000000001');
set local role authenticated;
select lives_ok(
  $$ select public.publish_terms('Términos versión 2') $$,
  'el administrador publica otra versión'
);
select is(
  (select max(version) from public.terms_versions), 2,
  'la siguiente publicación es la versión 2'
);
reset role;

select pg_temp.como('f6200000-0000-0000-0000-000000000002');
set local role authenticated;
select is(
  (select row(terms_pending, terms_version)::text from public.my_access_status()), '(t,2)',
  'con una versión nueva, el profesor vuelve a aceptar'
);
select is(
  app_private.current_app_role(), null,
  'y mientras no la acepte no entra'
);
reset role;

select * from finish();
rollback;
