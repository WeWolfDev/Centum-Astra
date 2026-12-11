-- Comprobantes de pago (#53). Decisiones del cliente (1.8 y 1.9): la
-- plataforma no cobra en línea. El alumno paga por fuera, llena el formulario
-- con su comprobante y un administrador lo aprueba o lo rechaza.
--
-- Opciones de pago: curso completo de $4,500 (incluye la inscripción de $500)
-- o mensualidades con descuento de $1,000 o $1,125, máximo 3 pagos contando la
-- inscripción. El cliente todavía no define cuándo aplica cada descuento: aquí
-- solo se registran las opciones; el administrador decide al revisar.
--
-- Ruta de los objetos: comprobantes/{alumno_id}/{nombre}

-- ── Opciones de pago ─────────────────────────────────────────────────────────
-- Cambian por migración, no desde la pantalla. La etiqueta ya dice el monto.
create table public.payment_options (
  id text primary key,
  label text not null check (length(btrim(label)) > 0),
  amount numeric(10, 2) not null check (amount > 0),
  installments integer not null check (installments between 1 and 3),
  position integer not null default 0
);

insert into public.payment_options (id, label, amount, installments, position) values
  ('curso_completo', 'Curso completo de $4,500', 4500, 1, 0),
  ('mensualidad_1000', 'Mensualidad de $1,000', 1000, 3, 1),
  ('mensualidad_1125', 'Mensualidad de $1,125', 1125, 3, 2);

-- ── Comprobantes ─────────────────────────────────────────────────────────────
create table public.payment_receipts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete restrict,
  option_id text not null references public.payment_options (id) on delete restrict,
  -- Número de pago dentro de la opción; en mensualidades, el 1 incluye la inscripción.
  installment integer not null check (installment between 1 and 3),
  -- Copia del monto de la opción al enviar: no lo decide el navegador.
  amount numeric(10, 2) not null check (amount > 0),
  paid_on date not null,
  reference text check (reference is null or length(reference) <= 100),
  -- El archivo vive en la carpeta del alumno.
  storage_path text not null check (split_part(storage_path, '/', 1) = student_id::text),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or length(review_note) <= 500),
  constraint payment_receipts_review_complete check (
    (status = 'pending' and reviewed_at is null)
    or (status <> 'pending' and reviewed_at is not null)
  ),
  constraint payment_receipts_rejection_reason check (
    status <> 'rejected' or length(btrim(coalesce(review_note, ''))) > 0
  )
);

-- Un mismo pago no se envía dos veces mientras siga pendiente o aprobado; si
-- se rechaza, el alumno puede mandar otro.
create unique index payment_receipts_one_active_idx
  on public.payment_receipts (student_id, installment)
  where status <> 'rejected';

create index payment_receipts_status_submitted_idx on public.payment_receipts (status, submitted_at);
create index payment_receipts_student_idx on public.payment_receipts (student_id, submitted_at desc);

alter table public.payment_options enable row level security;
alter table public.payment_receipts enable row level security;

-- Sin insert, update ni delete directos: los cambios pasan por las funciones.
grant select on public.payment_options, public.payment_receipts to authenticated;
grant all on public.payment_options, public.payment_receipts to service_role;

create policy "payment_options_select"
  on public.payment_options for select
  to authenticated
  using ((select app_private.current_app_role()) is not null);

create policy "payment_receipts_select_own"
  on public.payment_receipts for select
  to authenticated
  using (
    student_id = (select auth.uid())
    and (select app_private.current_app_role()) = 'student'
  );

create policy "payment_receipts_select_admin"
  on public.payment_receipts for select
  to authenticated
  using ((select app_private.is_admin()));

-- ── Archivos ─────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('comprobantes', 'comprobantes', false, 10485760, array['image/*', 'application/pdf']);

-- El alumno borra un archivo suyo que no quedó registrado (si el envío falló).
create function app_private.unregistered_receipt_object(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (select 1 from public.payment_receipts r where r.storage_path = object_name)
$$;

revoke all on function app_private.unregistered_receipt_object(text) from public;
grant execute on function app_private.unregistered_receipt_object(text) to authenticated;

create policy "comprobantes_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'comprobantes'
    and (
      (select app_private.is_admin())
      or (
        (storage.foldername(name))[1] = (select auth.uid())::text
        and (select app_private.current_app_role()) = 'student'
      )
    )
  );

-- Sin política de update: un comprobante enviado no se reemplaza.
create policy "comprobantes_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'comprobantes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select app_private.current_app_role()) = 'student'
    and not app_private.is_executable_name(name)
  );

create policy "comprobantes_delete_own_unregistered"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'comprobantes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select app_private.current_app_role()) = 'student'
    and app_private.unregistered_receipt_object(name)
  );

-- ── Enviar ───────────────────────────────────────────────────────────────────
create function public.submit_payment_receipt(
  option text,
  installment_number integer,
  paid_date date,
  payment_reference text,
  object_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  opcion public.payment_options;
  nuevo uuid;
  referencia text := nullif(btrim(payment_reference), '');
begin
  if (select app_private.current_app_role()) is distinct from 'student' then
    raise exception 'Solo un alumno envía comprobantes.' using errcode = '42501';
  end if;

  select * into opcion from public.payment_options where id = option;
  if not found or installment_number is null
    or installment_number not between 1 and opcion.installments
  then
    raise exception 'Elige una opción y un número de pago válidos.' using errcode = 'CA047';
  end if;

  if paid_date is null or paid_date > (now() at time zone 'America/Merida')::date then
    raise exception 'La fecha de pago no puede ser futura.' using errcode = 'CA046';
  end if;

  if length(referencia) > 100 then
    raise exception 'La referencia es demasiado larga.' using errcode = 'CA047';
  end if;

  if split_part(object_path, '/', 1) <> uid::text
    or not exists (
      select 1 from storage.objects where bucket_id = 'comprobantes' and name = object_path
    )
    or exists (select 1 from public.payment_receipts where storage_path = object_path)
  then
    raise exception 'No encontramos el comprobante. Súbelo de nuevo.' using errcode = 'CA048';
  end if;

  begin
    insert into public.payment_receipts
      (student_id, option_id, installment, amount, paid_on, reference, storage_path)
    values
      (uid, opcion.id, installment_number, opcion.amount, paid_date, referencia, object_path)
    returning id into nuevo;
  exception when unique_violation then
    raise exception 'Ya enviaste un comprobante para ese pago.' using errcode = 'CA045';
  end;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (uid, 'payment.submit', 'payment_receipt', nuevo,
          jsonb_build_object('option', opcion.id, 'installment', installment_number, 'amount', opcion.amount));

  return nuevo;
end;
$$;

-- ── Revisar ──────────────────────────────────────────────────────────────────
create function public.review_payment_receipt(target_receipt uuid, approve boolean, note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  comprobante public.payment_receipts;
  nota text := nullif(btrim(note), '');
begin
  if not (select app_private.is_admin()) then
    raise exception 'Solo un administrador revisa comprobantes.' using errcode = '42501';
  end if;
  if approve is null then
    raise exception 'Indica si apruebas o rechazas el comprobante.' using errcode = '22004';
  end if;

  select * into comprobante from public.payment_receipts where id = target_receipt for update;
  if not found then
    raise exception 'El comprobante no existe.' using errcode = 'P0002';
  end if;
  if comprobante.status <> 'pending' then
    raise exception 'Ese comprobante ya fue revisado.' using errcode = 'CA049';
  end if;
  if not approve and nota is null then
    raise exception 'Escribe el motivo del rechazo.' using errcode = 'CA050';
  end if;
  if length(nota) > 500 then
    raise exception 'La nota es demasiado larga.' using errcode = 'CA050';
  end if;

  update public.payment_receipts
  set status = case when approve then 'approved' else 'rejected' end,
      reviewed_by = (select auth.uid()),
      reviewed_at = now(),
      review_note = nota
  where id = target_receipt;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()),
          case when approve then 'payment.approve' else 'payment.reject' end,
          'payment_receipt', target_receipt,
          jsonb_build_object('student_id', comprobante.student_id, 'note', nota));
end;
$$;

revoke all on function
  public.submit_payment_receipt(text, integer, date, text, text),
  public.review_payment_receipt(uuid, boolean, text)
from public, anon;

grant execute on function
  public.submit_payment_receipt(text, integer, date, text, text),
  public.review_payment_receipt(uuid, boolean, text)
to authenticated;
