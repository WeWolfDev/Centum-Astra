-- Comprobantes de pago (#53). Ejecutar con `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
-- Storage bloquea los DELETE directos; en la prueba se permiten para probar la RLS.
set local storage.allow_delete_query = 'true';

select plan(29);

-- Mismo helper que storage.test.sql: sube como la API.
create function pg_temp.subir(bucket text, ruta text, mime text, tamano bigint)
returns void language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name, owner, metadata, version)
  values (bucket, ruta, (select auth.uid()),
          jsonb_build_object('mimetype', mime, 'size', tamano), gen_random_uuid()::text);
end;
$$;
grant execute on function pg_temp.subir(text, text, text, bigint) to authenticated;

create function pg_temp.como(usuario text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', usuario)::text, true)
$$;
grant execute on function pg_temp.como(text) to authenticated;

-- 1 admin · 2 profesor · 3 Ana · 4 Beto · 5 Caro (suspendida)
insert into auth.users (id, email) values
  ('f5300000-0000-0000-0000-000000000001', 'admin@pagos.mx'),
  ('f5300000-0000-0000-0000-000000000002', 'profe@pagos.mx'),
  ('f5300000-0000-0000-0000-000000000003', 'ana@pagos.mx'),
  ('f5300000-0000-0000-0000-000000000004', 'beto@pagos.mx'),
  ('f5300000-0000-0000-0000-000000000005', 'caro@pagos.mx');
insert into public.profiles (id, email, full_name, role, status) values
  ('f5300000-0000-0000-0000-000000000001', 'admin@pagos.mx', 'Admin', 'admin', 'active'),
  ('f5300000-0000-0000-0000-000000000002', 'profe@pagos.mx', 'Profe', 'teacher', 'active'),
  ('f5300000-0000-0000-0000-000000000003', 'ana@pagos.mx', 'Ana', 'student', 'active'),
  ('f5300000-0000-0000-0000-000000000004', 'beto@pagos.mx', 'Beto', 'student', 'active'),
  ('f5300000-0000-0000-0000-000000000005', 'caro@pagos.mx', 'Caro', 'student', 'suspended');

-- ── Subir el archivo ─────────────────────────────────────────────────────────
select pg_temp.como('f5300000-0000-0000-0000-000000000003');
set local role authenticated;
select lives_ok(
  $$ select pg_temp.subir('comprobantes', 'f5300000-0000-0000-0000-000000000003/uno.pdf', 'application/pdf', 1000) $$,
  'la alumna sube un comprobante a su carpeta'
);
select throws_ok(
  $$ select pg_temp.subir('comprobantes', 'f5300000-0000-0000-0000-000000000004/ajeno.pdf', 'application/pdf', 1000) $$,
  '42501', null,
  'no sube a la carpeta de otro alumno'
);
reset role;

select pg_temp.como('f5300000-0000-0000-0000-000000000002');
set local role authenticated;
select throws_ok(
  $$ select pg_temp.subir('comprobantes', 'f5300000-0000-0000-0000-000000000002/profe.pdf', 'application/pdf', 1000) $$,
  '42501', null,
  'un profesor no sube comprobantes'
);
reset role;

-- ── Enviar ───────────────────────────────────────────────────────────────────
select pg_temp.como('f5300000-0000-0000-0000-000000000004');
set local role authenticated;
select pg_temp.subir('comprobantes', 'f5300000-0000-0000-0000-000000000004/beto.jpg', 'image/jpeg', 1000);
select lives_ok(
  $$ select public.submit_payment_receipt('curso_completo', 1, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000004/beto.jpg') $$,
  'Beto envía el pago del curso completo'
);
reset role;

select pg_temp.como('f5300000-0000-0000-0000-000000000003');
set local role authenticated;
select lives_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 1, '2026-12-01', '  REF-123  ',
       'f5300000-0000-0000-0000-000000000003/uno.pdf') $$,
  'la alumna envía su primer pago'
);
select is(
  (select row(amount, reference, status)::text from public.payment_receipts),
  '(1000.00,REF-123,pending)',
  'el monto sale de la opción, la referencia se limpia y queda pendiente'
);
select is(
  (select count(*)::int from public.payment_receipts),
  1,
  'la alumna solo ve sus comprobantes'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'comprobantes'),
  1,
  'la alumna no ve el archivo de otro alumno'
);

select pg_temp.subir('comprobantes', 'f5300000-0000-0000-0000-000000000003/dos.pdf', 'application/pdf', 1000);
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1125', 1, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000003/dos.pdf') $$,
  'CA045', null,
  'el mismo pago no se envía dos veces mientras está pendiente'
);
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 2, '2099-01-01', null,
       'f5300000-0000-0000-0000-000000000003/dos.pdf') $$,
  'CA046', null,
  'la fecha de pago no puede ser futura'
);
select throws_ok(
  $$ select public.submit_payment_receipt('curso_completo', 2, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000003/dos.pdf') $$,
  'CA047', null,
  'el curso completo es un solo pago'
);
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 4, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000003/dos.pdf') $$,
  'CA047', null,
  'las mensualidades son máximo 3 pagos'
);
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 2, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000003/no-existe.pdf') $$,
  'CA048', null,
  'sin archivo subido no se envía'
);
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 2, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000004/beto.jpg') $$,
  'CA048', null,
  'no usa el archivo de otro alumno'
);
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 2, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000003/uno.pdf') $$,
  'CA048', null,
  'un archivo ya registrado no se reutiliza'
);

-- ── Lo que la alumna no puede hacer ──────────────────────────────────────────
select throws_ok(
  $$ update public.payment_receipts set status = 'approved' $$,
  '42501', null,
  'la alumna no se aprueba su propio pago'
);
select throws_ok(
  $$ select public.review_payment_receipt(
       (select id from public.payment_receipts limit 1), true) $$,
  '42501', null,
  'la alumna no revisa comprobantes'
);
delete from storage.objects where name = 'f5300000-0000-0000-0000-000000000003/uno.pdf';
delete from storage.objects where name = 'f5300000-0000-0000-0000-000000000003/dos.pdf';
select is(
  (select array_agg(name order by name) from storage.objects where bucket_id = 'comprobantes'),
  array['f5300000-0000-0000-0000-000000000003/uno.pdf'],
  'borra un archivo que no quedó registrado, pero no uno enviado'
);
reset role;

select pg_temp.como('f5300000-0000-0000-0000-000000000005');
set local role authenticated;
select throws_ok(
  $$ select public.submit_payment_receipt('mensualidad_1000', 1, '2026-12-01', null,
       'f5300000-0000-0000-0000-000000000005/caro.pdf') $$,
  '42501', null,
  'una cuenta suspendida no envía comprobantes'
);
reset role;

select pg_temp.como('f5300000-0000-0000-0000-000000000002');
set local role authenticated;
select is(
  (select count(*)::int from public.payment_receipts),
  0,
  'un profesor no ve comprobantes'
);
select throws_ok(
  $$ select public.review_payment_receipt(
       (select id from public.payment_receipts limit 1), true) $$,
  '42501', null,
  'un profesor no revisa comprobantes'
);
reset role;

-- ── Revisar ──────────────────────────────────────────────────────────────────
select pg_temp.como('f5300000-0000-0000-0000-000000000001');
set local role authenticated;
select is(
  (select count(*)::int from public.payment_receipts),
  2,
  'el administrador ve todos los comprobantes'
);
select throws_ok(
  $$ select public.review_payment_receipt(
       (select id from public.payment_receipts where student_id = 'f5300000-0000-0000-0000-000000000004'),
       false, '   ') $$,
  'CA050', null,
  'rechazar pide un motivo'
);
select lives_ok(
  $$ select public.review_payment_receipt(
       (select id from public.payment_receipts where student_id = 'f5300000-0000-0000-0000-000000000003'),
       true) $$,
  'el administrador aprueba el pago de Ana'
);
select throws_ok(
  $$ select public.review_payment_receipt(
       (select id from public.payment_receipts where student_id = 'f5300000-0000-0000-0000-000000000003'),
       false, 'Otra vez') $$,
  'CA049', null,
  'un comprobante revisado no se vuelve a revisar'
);
select lives_ok(
  $$ select public.review_payment_receipt(
       (select id from public.payment_receipts where student_id = 'f5300000-0000-0000-0000-000000000004'),
       false, 'No se lee el monto') $$,
  'el administrador rechaza el pago de Beto con un motivo'
);
select is(
  (select array_agg(a.action order by a.created_at, a.action)
   from public.audit_logs a
   join public.payment_receipts r on r.id = a.entity_id
   where r.student_id = 'f5300000-0000-0000-0000-000000000003'),
  array['payment.approve', 'payment.submit'],
  'el envío y la revisión quedan en la auditoría'
);
reset role;

-- Tras el rechazo, Beto puede mandar el mismo pago otra vez.
select pg_temp.como('f5300000-0000-0000-0000-000000000004');
set local role authenticated;
select pg_temp.subir('comprobantes', 'f5300000-0000-0000-0000-000000000004/beto-2.jpg', 'image/jpeg', 1000);
select lives_ok(
  $$ select public.submit_payment_receipt('curso_completo', 1, '2026-12-02', null,
       'f5300000-0000-0000-0000-000000000004/beto-2.jpg') $$,
  'un pago rechazado se puede volver a enviar'
);
select is(
  (select array_agg(row(status, review_note)::text order by submitted_at, status) from public.payment_receipts),
  array['(pending,)', '(rejected,"No se lee el monto")'],
  'el alumno ve el motivo del rechazo y su envío nuevo'
);
reset role;

select * from finish();
rollback;
