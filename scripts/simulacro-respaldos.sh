#!/usr/bin/env bash
# Simulacro de pérdida total y recuperación (#40), en un stack de Supabase
# aislado (proyecto centum-simulacro, puertos 553xx) que no toca el local de
# desarrollo ni ningún proyecto remoto.
#
#   scripts/simulacro-respaldos.sh [carpeta-de-trabajo]
#
# 1. Levanta el stack con las migraciones y el seed del repo, más usuarios y un
#    archivo por bucket. 2. Respalda base y Storage con los scripts del repo.
# 3. Destruye el stack con sus volúmenes. 4. Restaura en un stack vacío.
# 5. Compara conteos de filas, sha256 de archivos, historial y esquema.
# Requiere Docker, la CLI de Supabase, psql y jq. Al final destruye el stack.
set -euo pipefail

REPO=$(cd "$(dirname "$0")/.." && pwd)
TRABAJO=${1:-$(mktemp -d)}
AISLADO=$TRABAJO/aislado
RESPALDOS=$TRABAJO/respaldos
DB=postgresql://postgres:postgres@127.0.0.1:55322/postgres
export SUPABASE_URL=http://127.0.0.1:55321
# Clave service_role de demostración que usa todo stack local (no es secreta).
export SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU
SIN_SERVICIOS=studio,imgproxy,edge-runtime,logflare,vector,supavisor,realtime,mailpit,postgres-meta

supa() { supabase --workdir "$AISLADO" "$@" 2>&1 | grep -v 'new version\|recommend' || true; }
contar() {
  psql "$DB" -qAt <<'SQL'
select 'auth.users', count(*) from auth.users
union all select 'storage.buckets', count(*) from storage.buckets
union all select 'storage.objects', count(*) from storage.objects;
select format('select %L, count(*) from %I.%I', 'public.' || tablename, schemaname, tablename)
from pg_tables where schemaname = 'public' order by 1 \gexec
SQL
}
huellas() { jq -S '[.objetos[] | {bucket, ruta, sha256}] | sort_by(.bucket, .ruta)' "$1"/storage-*/manifiesto.json; }
trap 'supa stop --no-backup >/dev/null' EXIT

echo "== 1. Origen: migraciones, seed y datos de prueba en $AISLADO"
mkdir -p "$AISLADO/supabase" "$RESPALDOS"
cat > "$AISLADO/supabase/config.toml" <<'TOML'
project_id = "centum-simulacro"
[api]
port = 55321
[db]
port = 55322
shadow_port = 55320
major_version = 17
[db.pooler]
port = 55329
[studio]
port = 55323
[local_smtp]
port = 55324
[analytics]
enabled = false
port = 55327
[edge_runtime]
inspector_port = 8183
TOML
cp -R "$REPO/supabase/migrations" "$REPO/supabase/seed.sql" "$AISLADO/supabase/"
supa start -x "$SIN_SERVICIOS" >/dev/null
supa db reset --local | tail -1
(cd "$REPO" && node --input-type=module -e "
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
for (const email of ['alumno.simulacro@example.com', 'profe.simulacro@example.com']) {
  const { error } = await sb.auth.admin.createUser({ email, password: randomBytes(12).toString('hex'), email_confirm: true });
  if (error) throw error;
}
for (const [bucket, ruta, tipo] of [
  ['materiales', randomUUID() + '/guia.pdf', 'application/pdf'],
  ['materiales', randomUUID() + '/tema 2/ejercicios.pdf', 'application/pdf'],
  ['reactivos', randomUUID() + '/figura.png', 'image/png'],
  ['terminos', randomUUID() + '/firma.pdf', 'application/pdf'],
  ['modulos', randomUUID() + '/portada.webp', 'image/webp'],
]) {
  const { error } = await sb.storage.from(bucket).upload(ruta, randomBytes(50000), { contentType: tipo });
  if (error) throw new Error(bucket + '/' + ruta + ': ' + error.message);
}")
contar > "$TRABAJO/conteo-antes.txt"

echo "== 2. Respaldos"
cd "$REPO"
SUPABASE_DB_URL=$DB node scripts/respaldo-db.mjs respaldar "$RESPALDOS" 2>&1 | grep '^Respaldo'
node scripts/respaldo-storage.mjs respaldar "$RESPALDOS"

echo "== 3. Pérdida total: se destruye el stack con sus volúmenes"
supa stop --no-backup >/dev/null
rm -rf "$AISLADO/supabase/migrations" "$AISLADO/supabase/seed.sql"
supa start -x "$SIN_SERVICIOS" >/dev/null
psql "$DB" -qAt -c "select 'Vacío: ' || (select count(*) from auth.users) || ' usuarios, ' || (select count(*) from storage.objects) || ' objetos, ' || (select count(*) from pg_tables where schemaname = 'public') || ' tablas en public'"

echo "== 4. Restauración: primero la base, luego los archivos"
SUPABASE_DB_URL=$DB node scripts/respaldo-db.mjs restaurar "$RESPALDOS"/db-* 2>&1 | grep -v 'log_min_messages'
node scripts/respaldo-storage.mjs restaurar "$RESPALDOS"/storage-*

echo "== 5. Verificación"
contar > "$TRABAJO/conteo-despues.txt"
diff "$TRABAJO/conteo-antes.txt" "$TRABAJO/conteo-despues.txt"
echo "Conteos iguales en $(wc -l < "$TRABAJO/conteo-despues.txt" | tr -d ' ') tablas"
mkdir -p "$TRABAJO/verificacion"
node scripts/respaldo-storage.mjs respaldar "$TRABAJO/verificacion" >/dev/null
diff <(huellas "$RESPALDOS") <(huellas "$TRABAJO/verificacion")
echo "Archivos idénticos (sha256): $(huellas "$RESPALDOS" | jq length)"
echo "Migraciones registradas: $(psql "$DB" -qAt -c 'select count(*) from supabase_migrations.schema_migrations') de $(ls supabase/migrations | wc -l | tr -d ' ')"
supabase db dump --db-url "$DB" -f "$TRABAJO/esquema-restaurado.sql" >/dev/null 2>&1
# pg_dump puede listar los GRANT de un objeto en otro orden; se comparan líneas.
diff <(sort "$RESPALDOS"/db-*/schema.sql) <(sort "$TRABAJO/esquema-restaurado.sql")
echo "Esquema y permisos idénticos al respaldo"

echo "== 6. Restaurar sobre una base con esquema falla sin cambiar nada"
if SUPABASE_DB_URL=$DB node scripts/respaldo-db.mjs restaurar "$RESPALDOS"/db-* >/dev/null 2>&1; then
  echo 'La restauración debía fallar.' >&2; exit 1
fi
contar | diff - "$TRABAJO/conteo-antes.txt"
echo "Falló y no cambió nada"
echo "== Simulacro completo"
