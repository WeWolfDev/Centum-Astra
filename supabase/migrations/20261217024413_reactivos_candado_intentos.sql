-- Archivos de reactivos serializados con el primer intento (#105). Cierra el
-- límite anotado en 20261122050000_reactivos_permisos.sql: la política revisaba
-- los intentos sin compartir candado con start_attempt.
--
-- Va en un trigger y no en la política porque Storage solo evalúa las políticas
-- al empezar la subida: al terminarla guarda el objeto como superusuario, sin
-- RLS. El trigger corre en los dos momentos y también para service_role.
--
-- FOR UPDATE choca con el FOR KEY SHARE del insert de attempts, igual que en
-- lock_questions_with_attempts (#104): el primero en llegar gana.
create function app_private.lock_question_objects_with_attempts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_evaluations uuid[];
begin
  -- Al mover un archivo cuentan la pregunta de origen y la de destino. Un
  -- huérfano no tiene evaluación: no se bloquea nada y deciden las políticas.
  select array_agg(q.evaluation_id) into v_evaluations
  from public.questions q
  where (tg_op <> 'INSERT' and old.bucket_id = 'reactivos'
         and q.id = app_private.question_of_object(old.name))
     or (tg_op <> 'DELETE' and new.bucket_id = 'reactivos'
         and q.id = app_private.question_of_object(new.name));

  if v_evaluations is not null then
    perform 1
    from public.evaluations e
    where e.id = any (v_evaluations)
    order by e.id
    for update;

    if exists (select 1 from public.attempts a where a.evaluation_id = any (v_evaluations)) then
      -- 42501 y no CA024: Storage lo traduce a "sin permiso" (403).
      raise exception 'Esta evaluación ya tiene intentos; sus archivos no se pueden cambiar.'
        using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function app_private.lock_question_objects_with_attempts() from public, anon, authenticated;

create trigger reactivos_lock_with_attempts
before insert or update or delete on storage.objects
for each row
execute function app_private.lock_question_objects_with_attempts();

-- Rollback:
--   drop trigger reactivos_lock_with_attempts on storage.objects;
--   drop function app_private.lock_question_objects_with_attempts();
