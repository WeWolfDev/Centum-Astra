-- Estrellas y racha del alumno (#57), calculadas en el servidor con sus intentos.
--
-- Reglas (las mismas que src/lib/estrellas.js usa en el modo demo):
--   - Cada quiz, cuestionario o simulador terminado da una estrella, una por
--     evaluación al día: repetir la misma evaluación ese día no da otra.
--   - Terminado es entregado o cerrado por tiempo; un intento en curso no cuenta.
--   - La racha son los días seguidos con al menos una estrella. Si hoy todavía no
--     hay, cuenta desde ayer: se pierde hasta que pasa un día completo sin estrella.
--   - Los días son del calendario de Mérida (America/Merida), donde está Centum.

create function app_private.star_summary(target_student uuid, today date)
returns table (total integer, streak integer, earned_today boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with estrellas as (
    select distinct a.evaluation_id, (a.finished_at at time zone 'America/Merida')::date as dia
    from public.attempts a
    where a.student_id = target_student
      and a.status in ('submitted', 'expired')
      and a.finished_at is not null
  ),
  dias as (
    select distinct dia from estrellas where dia <= today
  ),
  inicio as (
    select case when exists (select 1 from dias where dia = today) then today else today - 1 end as dia
  ),
  -- En una racha, el n-ésimo día hacia atrás es inicio - (n - 1). Al primer
  -- hueco la igualdad deja de cumplirse para todos los días siguientes.
  ordenados as (
    select d.dia, row_number() over (order by d.dia desc) as n
    from dias d, inicio i
    where d.dia <= i.dia
  )
  select
    (select count(*)::integer from estrellas),
    (select count(*)::integer from ordenados o, inicio i where o.dia = i.dia - (o.n - 1)::integer),
    exists (select 1 from dias where dia = today)
$$;

revoke all on function app_private.star_summary(uuid, date) from public, authenticated;

-- Las estrellas del alumno con sesión. Otros roles, o una cuenta con algo
-- pendiente (#62), no reciben filas.
create function public.my_stars()
returns table (total integer, streak integer, earned_today boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select s.total, s.streak, s.earned_today
  from app_private.star_summary(
    (select auth.uid()),
    (now() at time zone 'America/Merida')::date
  ) s
  where (select app_private.current_app_role()) = 'student'
$$;

revoke all on function public.my_stars() from public, anon;
grant execute on function public.my_stars() to authenticated;
