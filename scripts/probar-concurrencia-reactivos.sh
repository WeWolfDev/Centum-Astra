#!/usr/bin/env bash
# Concurrencia entre cambiar el archivo de una pregunta y empezar un intento
# (#105), con dos sesiones reales y con la API de Storage. pgTAP corre en una
# sola transacción y no puede probarlo.
#
# Solo contra el Supabase LOCAL: confirma datos de prueba y los borra al final.
#   supabase start
#   bash scripts/probar-concurrencia-reactivos.sh
set -euo pipefail

DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
STORAGE_CONTAINER="${STORAGE_CONTAINER:-supabase_storage_Centum-Astra}"
# Misma revisión que probar-concurrencia-preguntas.sh: solo cuenta el host.
no_local() { echo "Solo corre contra la base local: el host de DB_URL debe ser 127.0.0.1 o localhost." >&2; exit 1; }
case "$DB_URL" in *\?*) no_local ;; esac
resto="${DB_URL#*://}"
resto="${resto##*@}"
case "${resto%%[:/]*}" in
  127.0.0.1|localhost) ;;
  *) no_local ;;
esac
unset PGHOST PGHOSTADDR PGSERVICE PGSERVICEFILE

sql() { psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 -At "$@"; }

ADMIN=c5000000-0000-0000-0000-000000000001
PROFE=c5000000-0000-0000-0000-000000000002
ALUMNO=c5000000-0000-0000-0000-000000000004
HUERFANO=c5699999-0000-0000-0000-000000000000/huerfano.png
evaluacion() { echo "c5500000-0000-0000-0000-00000000000$1"; }
archivo() { echo "c5600000-0000-0000-0000-00000000000$1/figura.png"; }
salida_api=$(mktemp)

limpiar() {
  sql >/dev/null <<SQL
begin;
set local storage.allow_delete_query = 'true';
delete from public.attempts where evaluation_id::text like 'c5500000-%';
delete from storage.objects where bucket_id = 'reactivos' and (name like 'c5600000-%' or name = '$HUERFANO');
delete from public.evaluations where id::text like 'c5500000-%';
delete from public.group_modules where group_id = 'c5200000-0000-0000-0000-000000000001';
delete from public.group_students where group_id = 'c5200000-0000-0000-0000-000000000001';
delete from public.group_teachers where group_id = 'c5200000-0000-0000-0000-000000000001';
delete from public.groups where id = 'c5200000-0000-0000-0000-000000000001';
delete from public.modules where id = 'c5300000-0000-0000-0000-000000000001';
delete from public.courses where id = 'c5100000-0000-0000-0000-000000000001';
delete from public.profiles where id in ('$ADMIN', '$PROFE', '$ALUMNO');
delete from auth.users where id in ('$ADMIN', '$PROFE', '$ALUMNO');
commit;
SQL
}
trap 'limpiar; rm -f "$salida_api"' EXIT
limpiar

# Una evaluación publicada por caso, cada una con una pregunta con imagen.
sql >/dev/null <<SQL
insert into auth.users (id, email) values
  ('$ADMIN', 'react-admin@test.mx'), ('$PROFE', 'react-profe@test.mx'), ('$ALUMNO', 'react-alumno@test.mx');
insert into public.profiles (id, email, full_name, role, status) values
  ('$ADMIN', 'react-admin@test.mx', 'Admin', 'admin', 'active'),
  ('$PROFE', 'react-profe@test.mx', 'Profe', 'teacher', 'active'),
  ('$ALUMNO', 'react-alumno@test.mx', 'Alumno', 'student', 'active');
insert into public.courses (id, name) values ('c5100000-0000-0000-0000-000000000001', 'Curso reactivos');
insert into public.groups (id, course_id, name, code)
  values ('c5200000-0000-0000-0000-000000000001', 'c5100000-0000-0000-0000-000000000001', 'Grupo reactivos', 'REAC1');
insert into public.group_teachers (group_id, teacher_id) values ('c5200000-0000-0000-0000-000000000001', '$PROFE');
insert into public.group_students (group_id, student_id) values ('c5200000-0000-0000-0000-000000000001', '$ALUMNO');
insert into public.modules (id, course_id, title, position)
  values ('c5300000-0000-0000-0000-000000000001', 'c5100000-0000-0000-0000-000000000001', 'Módulo', 0);
insert into public.group_modules (group_id, module_id, course_id)
  values ('c5200000-0000-0000-0000-000000000001', 'c5300000-0000-0000-0000-000000000001', 'c5100000-0000-0000-0000-000000000001');
insert into public.evaluations (id, course_id, module_id, kind, title, created_by)
  select ('c5500000-0000-0000-0000-00000000000' || n)::uuid, 'c5100000-0000-0000-0000-000000000001',
         'c5300000-0000-0000-0000-000000000001', 'quiz', 'Caso ' || n, '$PROFE'
  from generate_series(1, 4) n;
insert into public.questions (id, evaluation_id, position, prompt, media_kind, media_path)
  select ('c5600000-0000-0000-0000-00000000000' || n)::uuid, ('c5500000-0000-0000-0000-00000000000' || n)::uuid,
         0, 'Con imagen', 'image', 'c5600000-0000-0000-0000-00000000000' || n || '/figura.png'
  from generate_series(1, 4) n;
insert into public.question_options (question_id, position, body)
  select q.id, p, 'Opción ' || p from public.questions q, generate_series(0, 1) p where q.id::text like 'c5600000-%';
insert into public.question_keys (question_id, correct_option_ids)
  select o.question_id, array[o.id] from public.question_options o
  where o.question_id::text like 'c5600000-%' and o.position = 0;
update public.evaluations set status = 'published' where id::text like 'c5500000-%';
SQL

# api MÉTODO USUARIO RUTA [LETRA] [SEGUNDOS]: imprime el código HTTP y, en GET,
# el tamaño y la primera letra del archivo. La subida manda la mitad, espera y
# manda el resto. Corre dentro del contenedor porque el gateway puede juntar el
# cuerpo antes de pasarlo y la subida dejaría de ser lenta.
api() {
  docker exec -i "$STORAGE_CONTAINER" node - "$@" <<'JS'
const [metodo, sub, ruta, letra = 'A', segundos = '0'] = process.argv.slice(2);
const http = require('http');
const { createHmac } = require('crypto');
const b64 = valor => Buffer.from(JSON.stringify(valor)).toString('base64url');
const expira = Math.floor(Date.now() / 1000) + 600;
const datos = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', exp: expira })}`;
const firma = createHmac('sha256', process.env.AUTH_JWT_SECRET).update(datos).digest('base64url');
const MITAD = 1000;
const sube = metodo === 'POST';
const req = http.request({
  host: '127.0.0.1',
  port: 5000,
  method: metodo,
  path: `/object/${metodo === 'GET' ? 'authenticated/' : ''}reactivos/${ruta}`,
  headers: {
    authorization: `Bearer ${datos}.${firma}`,
    ...(sube && { 'content-type': 'image/png', 'x-upsert': 'true', 'content-length': MITAD * 2 }),
  },
}, res => {
  let cuerpo = '';
  res.on('data', parte => { cuerpo += parte; });
  res.on('end', () => console.log(metodo === 'GET' ? `${res.statusCode} ${cuerpo.length} ${cuerpo[0]}` : res.statusCode));
});
if (sube) {
  req.write(letra.repeat(MITAD));
  setTimeout(() => req.end(letra.repeat(MITAD)), Number(segundos) * 1000);
} else {
  req.end();
}
JS
}

como() { echo "set local role authenticated; select set_config('request.jwt.claims', '{\"sub\":\"$1\"}', true);"; }
empezar() { echo "$(como $ALUMNO) select id from public.start_attempt('$(evaluacion "$1")');"; }
reemplazar() { echo "$(como $PROFE) update storage.objects set version = 'nueva' where bucket_id = 'reactivos' and name = '$(archivo "$1")';"; }
falla=0
revisar() { # nombre, esperado, obtenido
  if [ "$2" = "$3" ]; then echo "ok $1"; else echo "FALLA $1: esperaba '$2', obtuvo '$3'"; falla=1; fi
}

for n in 1 2 3 4; do
  revisar "0.$n: sin intentos, el archivo se sube por la API" 200 "$(api POST $PROFE "$(archivo $n)" A)"
done

# ── 1: subida lenta por la API; el alumno empieza a la mitad ─────────────────
api POST $PROFE "$(archivo 1)" B 3 >"$salida_api" &
subida=$!
sleep 1.5
sql -c "begin; $(empezar 1) commit;" >/dev/null
wait $subida
revisar "1: la subida lenta se rechaza" 400 "$(cat "$salida_api")"
revisar "1: el archivo anterior sigue completo" "200 2000 A" "$(api GET $PROFE "$(archivo 1)")"

# ── 2: el intento llega primero y tarda; borrado por la API en medio ─────────
sql -c "begin; $(empezar 2) select pg_sleep(3); commit;" >/dev/null &
intento=$!
sleep 1
revisar "2: el borrado se rechaza" 400 "$(api DELETE $PROFE "$(archivo 2)")"
wait $intento
revisar "2: el archivo sigue ahí" "200 2000 A" "$(api GET $PROFE "$(archivo 2)")"

# ── 3: el intento llega primero y tarda; reemplazo por SQL en medio ──────────
sql -c "begin; $(empezar 3) select pg_sleep(2); commit;" >/dev/null &
intento=$!
sleep 0.5
salida=$(sql -c "begin; $(reemplazar 3) commit;" 2>&1 || true)
wait $intento
revisar "3: el reemplazo espera al intento y falla" si "$(grep -q 'ya tiene intentos' <<<"$salida" && echo si || echo no)"

# ── 4: el reemplazo llega primero y tarda; el intento espera y ve el nuevo ───
sql -c "begin; $(reemplazar 4) select pg_sleep(3); commit;" >/dev/null &
escritura=$!
sleep 0.5
salida=$(sql -c "begin; $(empezar 4) select 'version=' || version from storage.objects where bucket_id = 'reactivos' and name = '$(archivo 4)'; commit;")
wait $escritura
revisar "4: el intento empieza con el archivo nuevo" "version=nueva" "$(tail -n 1 <<<"$salida")"

# ── 5: el administrador sigue borrando huérfanos ─────────────────────────────
sql -c "insert into storage.objects (bucket_id, name, version) values ('reactivos', '$HUERFANO', '1')"
revisar "5: el administrador borra un huérfano" 200 "$(api DELETE $ADMIN "$HUERFANO")"
revisar "5: el huérfano ya no existe" 0 "$(sql -c "select count(*) from storage.objects where name = '$HUERFANO'")"

exit $falla
