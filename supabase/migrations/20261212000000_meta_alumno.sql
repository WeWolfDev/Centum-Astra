-- Meta del alumno (#56). No hay un puntaje general para aprobar: el alumno
-- compara su puntaje estimado con el corte de la facultad a la que aspira. El
-- propio alumno propone la facultad y el puntaje meta (pedido del cliente), en
-- la escala del puntaje estimado: 700 a 1300 (decisión 1.10, src/config/rediseno.js).

create table public.student_goals (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  faculty text not null check (length(btrim(faculty)) between 1 and 120),
  target_score integer not null check (target_score between 700 and 1300),
  updated_at timestamptz not null default now()
);

alter table public.student_goals enable row level security;

-- Sin escritura directa: el alumno la cambia con set_my_goal y clear_my_goal.
grant select on public.student_goals to authenticated;
grant all on public.student_goals to service_role;

create policy "student_goals_select_own"
  on public.student_goals for select
  to authenticated
  using (
    student_id = (select auth.uid())
    and (select app_private.current_app_role()) = 'student'
  );

-- El profesor del grupo y el administrador la ven para acompañar al alumno.
create policy "student_goals_select_staff"
  on public.student_goals for select
  to authenticated
  using ((select app_private.is_admin()) or app_private.teaches_student(student_id));

create function public.set_my_goal(faculty_name text, target integer)
returns public.student_goals
language plpgsql
security definer
set search_path = ''
as $$
declare
  facultad text := btrim(coalesce(faculty_name, ''));
  meta public.student_goals;
begin
  if (select app_private.current_app_role()) is distinct from 'student' then
    raise exception 'Solo un alumno propone su meta.' using errcode = '42501';
  end if;
  if length(facultad) not between 1 and 120 then
    raise exception 'Escribe la facultad o carrera a la que aspiras.' using errcode = 'CA051';
  end if;
  if target is null or target not between 700 and 1300 then
    raise exception 'La meta debe estar entre 700 y 1300 puntos.' using errcode = 'CA052';
  end if;

  insert into public.student_goals (student_id, faculty, target_score)
  values ((select auth.uid()), facultad, target)
  on conflict (student_id) do update
  set faculty = excluded.faculty,
      target_score = excluded.target_score,
      updated_at = now()
  returning * into meta;
  return meta;
end;
$$;

create function public.clear_my_goal()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select app_private.current_app_role()) is distinct from 'student' then
    raise exception 'Solo un alumno quita su meta.' using errcode = '42501';
  end if;
  delete from public.student_goals where student_id = (select auth.uid());
end;
$$;

revoke all on function public.set_my_goal(text, integer), public.clear_my_goal() from public, anon;
grant execute on function public.set_my_goal(text, integer), public.clear_my_goal() to authenticated;
