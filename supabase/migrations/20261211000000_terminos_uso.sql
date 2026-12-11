-- Términos de uso y firma del adulto responsable (#62). Decisiones del cliente
-- (1.10): todos los usuarios aceptan los términos; si el alumno es menor de
-- edad, un adulto firma en papel y el administrador sube el escaneo. El menor
-- no entra hasta que se registre esa firma.
--
-- El bloqueo vive en app_private.current_app_role(): una cuenta con algo
-- pendiente se comporta como una suspendida y RLS le niega todo. Mientras no
-- haya términos publicados, nadie tiene la aceptación pendiente.

-- ── Versiones de los términos ────────────────────────────────────────────────
-- La vigente es la de número más alto. Una versión publicada no se edita: para
-- corregirla se publica otra, y todos vuelven a aceptar.
create table public.terms_versions (
  id uuid primary key default gen_random_uuid(),
  version integer not null unique check (version > 0),
  body text not null check (length(btrim(body)) > 0),
  published_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz not null default now()
);

create table public.terms_acceptances (
  user_id uuid not null references public.profiles (id) on delete restrict,
  terms_version_id uuid not null references public.terms_versions (id) on delete restrict,
  accepted_at timestamptz not null default now(),
  primary key (user_id, terms_version_id)
);

-- ── Menor de edad y firma ────────────────────────────────────────────────────
alter table public.profiles
  add column is_minor boolean not null default false,
  add constraint profiles_minor_is_student check (not is_minor or role = 'student');

-- Una firma por alumno: reemplazar el escaneo actualiza la fila.
create table public.guardian_signatures (
  student_id uuid primary key references public.profiles (id) on delete restrict,
  -- El escaneo vive en la carpeta del alumno: terminos/{student_id}/{nombre}.
  storage_path text not null check (split_part(storage_path, '/', 1) = student_id::text),
  registered_by uuid references public.profiles (id) on delete set null,
  registered_at timestamptz not null default now()
);

alter table public.terms_versions enable row level security;
alter table public.terms_acceptances enable row level security;
alter table public.guardian_signatures enable row level security;

-- Sin insert, update ni delete directos: los cambios pasan por las funciones.
grant select on public.terms_versions, public.terms_acceptances, public.guardian_signatures to authenticated;
grant all on public.terms_versions, public.terms_acceptances, public.guardian_signatures to service_role;

-- Cualquiera con sesión lee los términos, incluso quien aún no los acepta.
create policy "terms_versions_select"
  on public.terms_versions for select
  to authenticated
  using (true);

create policy "terms_acceptances_select_own"
  on public.terms_acceptances for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "terms_acceptances_select_admin"
  on public.terms_acceptances for select
  to authenticated
  using ((select app_private.is_admin()));

create policy "guardian_signatures_select_admin"
  on public.guardian_signatures for select
  to authenticated
  using ((select app_private.is_admin()));

-- ── Qué le falta a cada cuenta ───────────────────────────────────────────────
-- No pasa por current_app_role(): la usan las funciones que deciden el acceso.
create function app_private.access_pending(target_profile uuid)
returns table (terms_pending boolean, signature_pending boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (select 1 from public.terms_versions)
      and not exists (
        select 1
        from public.terms_acceptances a
        where a.user_id = target_profile
          and a.terms_version_id = (
            select v.id from public.terms_versions v order by v.version desc limit 1
          )
      ),
    coalesce(p.is_minor, false)
      and not exists (select 1 from public.guardian_signatures s where s.student_id = target_profile)
  from (select target_profile as id) t
  left join public.profiles p on p.id = t.id
$$;

revoke all on function app_private.access_pending(uuid) from public, authenticated;

create or replace function app_private.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  -- Una cuenta suspendida o eliminada pierde el acceso sin esperar a que
  -- caduque su access token. Lo mismo una con términos o firma pendientes.
  select p.role
  from public.profiles p
  cross join lateral app_private.access_pending(p.id) pendiente
  where p.id = (select auth.uid())
    and p.status = 'active'
    and not pendiente.terms_pending
    and not pendiente.signature_pending
$$;

-- ── Funciones del usuario ────────────────────────────────────────────────────
-- Lo que la pantalla necesita para decidir si deja pasar a la cuenta.
create function public.my_access_status()
returns table (
  terms_pending boolean,
  signature_pending boolean,
  terms_version_id uuid,
  terms_version integer,
  terms_body text
)
language sql
stable
security definer
set search_path = ''
as $$
  select pendiente.terms_pending,
         pendiente.signature_pending,
         v.id,
         v.version,
         v.body
  from app_private.access_pending((select auth.uid())) pendiente
  left join lateral (
    select tv.id, tv.version, tv.body
    from public.terms_versions tv
    order by tv.version desc
    limit 1
  ) v on true
  where exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.status = 'active'
  )
$$;

-- Solo se acepta la versión vigente: si el administrador publicó otra mientras
-- la persona leía, se le pide leer la nueva.
create function public.accept_terms(target_version uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'active'
  ) then
    raise exception 'La cuenta no está activa.' using errcode = 'CA040';
  end if;
  if target_version is distinct from (
    select id from public.terms_versions order by version desc limit 1
  ) then
    raise exception 'Los términos cambiaron. Lee la versión vigente.' using errcode = 'CA041';
  end if;

  insert into public.terms_acceptances (user_id, terms_version_id)
  values ((select auth.uid()), target_version)
  on conflict do nothing;
end;
$$;

-- ── Funciones del administrador ──────────────────────────────────────────────
-- Publica una versión nueva. Quien la publica la acepta en el mismo paso, para
-- no quedarse fuera de la plataforma que administra.
create function public.publish_terms(new_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  nueva uuid;
begin
  if not (select app_private.is_admin()) then
    raise exception 'Solo un administrador publica los términos.' using errcode = '42501';
  end if;
  if length(btrim(coalesce(new_body, ''))) = 0 then
    raise exception 'Los términos no pueden estar vacíos.' using errcode = 'CA042';
  end if;

  -- Dos publicaciones al mismo tiempo no deben tomar el mismo número.
  lock table public.terms_versions in exclusive mode;

  insert into public.terms_versions (version, body, published_by)
  values (
    coalesce((select max(version) from public.terms_versions), 0) + 1,
    btrim(new_body),
    (select auth.uid())
  )
  returning id into nueva;

  insert into public.terms_acceptances (user_id, terms_version_id)
  values ((select auth.uid()), nueva);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), 'terms.publish', 'terms_version', nueva, '{}'::jsonb);
  return nueva;
end;
$$;

create function public.set_student_minor(target_student uuid, minor boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select app_private.is_admin()) then
    raise exception 'Solo un administrador cambia este dato.' using errcode = '42501';
  end if;

  update public.profiles
  set is_minor = minor, updated_at = now()
  where id = target_student and role = 'student';
  if not found then
    raise exception 'La cuenta no es de un alumno.' using errcode = 'CA043';
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), 'profile.set_minor', 'profile', target_student,
          jsonb_build_object('is_minor', minor));
end;
$$;

-- Se llama después de subir el escaneo. Revisa que el archivo exista en la
-- carpeta del alumno; así no se da por firmada una autorización sin documento.
create function public.register_guardian_signature(target_student uuid, object_path text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select app_private.is_admin()) then
    raise exception 'Solo un administrador registra la firma.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles where id = target_student and role = 'student'
  ) then
    raise exception 'La cuenta no es de un alumno.' using errcode = 'CA043';
  end if;
  if split_part(object_path, '/', 1) <> target_student::text
    or not exists (
      select 1 from storage.objects where bucket_id = 'terminos' and name = object_path
    )
  then
    raise exception 'No encontramos el documento firmado.' using errcode = 'CA044';
  end if;

  insert into public.guardian_signatures (student_id, storage_path, registered_by)
  values (target_student, object_path, (select auth.uid()))
  on conflict (student_id) do update
  set storage_path = excluded.storage_path,
      registered_by = excluded.registered_by,
      registered_at = now();

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), 'profile.register_signature', 'profile', target_student,
          jsonb_build_object('storage_path', object_path));
end;
$$;

-- Cuentas activas con algo pendiente, para el panel del administrador.
create function public.list_access_pending()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  is_minor boolean,
  terms_pending boolean,
  signature_pending boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.email, p.role, p.is_minor,
         pendiente.terms_pending, pendiente.signature_pending
  from public.profiles p
  cross join lateral app_private.access_pending(p.id) pendiente
  where (select app_private.is_admin())
    and p.status = 'active'
    and (pendiente.terms_pending or pendiente.signature_pending)
  order by pendiente.signature_pending desc, p.full_name, p.id
$$;

revoke all on function
  public.my_access_status(),
  public.accept_terms(uuid),
  public.publish_terms(text),
  public.set_student_minor(uuid, boolean),
  public.register_guardian_signature(uuid, text),
  public.list_access_pending()
from public, anon;

grant execute on function
  public.my_access_status(),
  public.accept_terms(uuid),
  public.publish_terms(text),
  public.set_student_minor(uuid, boolean),
  public.register_guardian_signature(uuid, text),
  public.list_access_pending()
to authenticated;
