-- Retiro indirecto de material publicado (#68). Solo el administrador retira
-- material publicado (#49), pero un profesor podía ocultarlo a los alumnos sin
-- retirarlo: moviendo el material a otra clase, moviendo la clase a otra área
-- o archivando la clase. También: cambiar las áreas de un grupo en una sola
-- transacción, para no dejarlo sin áreas si falla una alta.

-- ── Material publicado: no cambia de clase ───────────────────────────────────
-- Misma función del trigger materials_guard_teacher_update, con la regla nueva.
create or replace function app_private.guard_teacher_material_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if app_private.current_app_role() = 'teacher' then
    if old.status = 'published'
      and (new.status <> 'published' or new.published_by is distinct from old.published_by)
    then
      raise exception 'Solo un administrador puede retirar material publicado.'
        using errcode = '42501';
    end if;
    if old.status = 'published' and new.session_id is distinct from old.session_id then
      raise exception 'Solo un administrador puede mover material publicado a otra clase.'
        using errcode = '42501';
    end if;
    if old.status = 'draft'
      and new.status = 'published'
      and new.published_by is distinct from (select auth.uid())
    then
      raise exception 'El material debe publicarse a nombre de quien lo publica.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- ── Clase con material publicado: no cambia de área ni se archiva ────────────
-- SECURITY DEFINER: cuenta el material publicado de cualquier autor, aunque la
-- RLS de quien llama no lo dejara ver todo.
create function app_private.session_has_published_material(target_session uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.materials m
    where m.session_id = target_session and m.status = 'published'
  )
$$;

-- El trigger corre con el rol de quien actualiza, así que authenticated la ejecuta.
revoke all on function app_private.session_has_published_material(uuid) from public, anon;
grant execute on function app_private.session_has_published_material(uuid) to authenticated;

create function app_private.guard_teacher_session_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Solo se consulta el material si el profesor cambia área o estado.
  if app_private.current_app_role() = 'teacher' then
    if new.module_id is distinct from old.module_id
      and app_private.session_has_published_material(old.id)
    then
      raise exception 'Solo un administrador puede mover a otra área una clase con material publicado.'
        using errcode = '42501';
    end if;
    if new.status = 'archived' and old.status <> 'archived'
      and app_private.session_has_published_material(old.id)
    then
      raise exception 'Solo un administrador puede retirar una clase con material publicado.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function app_private.guard_teacher_session_update() from public, anon, authenticated;

create trigger sessions_guard_teacher_update
before update of module_id, status on public.sessions
for each row
execute function app_private.guard_teacher_session_update();

-- ── Áreas de un grupo en una sola transacción ────────────────────────────────
-- SECURITY INVOKER: la RLS de group_modules ya reserva los cambios al
-- administrador. Si una alta falla (por ejemplo, un área de otro curso), la
-- función entera se revierte y el grupo conserva sus áreas anteriores. Los
-- null del arreglo se ignoran: con uno, `not (module_id = any …)` daría nulo
-- y el delete no quitaría nada.
create function public.set_group_modules(target_group uuid, module_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
declare
  curso uuid;
  nuevos uuid[] := array_remove(coalesce(module_ids, '{}'), null);
begin
  if not (select app_private.is_admin()) then
    raise exception 'Solo un administrador cambia las áreas de un grupo.' using errcode = '42501';
  end if;

  select g.course_id into curso from public.groups g where g.id = target_group;
  if curso is null then
    raise exception 'El grupo no existe.' using errcode = 'P0002';
  end if;

  delete from public.group_modules
  where group_id = target_group and not (module_id = any (nuevos));

  insert into public.group_modules (group_id, module_id, course_id)
  select target_group, m, curso from unnest(nuevos) as m
  on conflict (group_id, module_id) do nothing;
end;
$$;

revoke all on function public.set_group_modules(uuid, uuid[]) from public, anon;
grant execute on function public.set_group_modules(uuid, uuid[]) to authenticated;

-- Rollback:
--   drop function public.set_group_modules(uuid, uuid[]);
--   drop trigger sessions_guard_teacher_update on public.sessions;
--   drop function app_private.guard_teacher_session_update();
--   drop function app_private.session_has_published_material(uuid);
--   y volver a crear app_private.guard_teacher_material_update() sin la regla
--   de session_id (versión de 20261109180404_permisos_contenido.sql).
