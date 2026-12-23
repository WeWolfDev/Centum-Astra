#!/usr/bin/env node
// Respaldo y recuperación de PostgreSQL (#40), independiente de Storage: estas
// copias guardan las filas de storage.objects, no el contenido de los archivos.
//
//   node scripts/respaldo-db.mjs respaldar <carpeta-destino>
//   node scripts/respaldo-db.mjs restaurar <carpeta-de-un-respaldo>
//
// Variables: SUPABASE_DB_URL (cadena de conexión con la contraseña de la base;
// nunca en VITE_* ni en Git). Opcional: RESPALDO_RETENER (por omisión 7
// respaldos: uno cada 3 días durante 3 semanas). Requiere la CLI de Supabase y
// Docker para respaldar, y psql para restaurar.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

// Tablas internas de Storage que el proyecto no usa (vectores, iceberg) o que
// solo guardan subidas en curso. postgres no puede escribir en ellas y harían
// fallar la restauración.
const SIN_DATOS = [
  'storage.buckets_vectors', 'storage.vector_indexes', 'storage.iceberg_namespaces',
  'storage.iceberg_tables', 'storage.s3_multipart_uploads', 'storage.s3_multipart_uploads_parts',
];

// Las tres primeras son las de la guía de Supabase. El historial de migraciones
// (supabase_migrations) no entra en ellas: sin él, el siguiente db push
// intentaría aplicar de nuevo todas las migraciones.
const PARTES = [
  { archivo: 'roles.sql', banderas: ['--role-only'] },
  { archivo: 'schema.sql', banderas: [] },
  { archivo: 'data.sql', banderas: ['--data-only', '--use-copy', '--exclude', SIN_DATOS.join(',')] },
  { archivo: 'historial-esquema.sql', banderas: ['--schema', 'supabase_migrations'] },
  { archivo: 'historial-datos.sql', banderas: ['--schema', 'supabase_migrations', '--data-only', '--use-copy'] },
];

function conexion() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error('Falta SUPABASE_DB_URL.');
  return url;
}

const sha256 = datos => createHash('sha256').update(datos).digest('hex');

// El manifiesto guarda el servidor de origen, nunca la contraseña.
const sinClave = url => {
  const { hostname, port, pathname } = new URL(url);
  return `${hostname}:${port || 5432}${pathname}`;
};

async function respaldar(destinoBase) {
  const url = conexion();
  const sello = new Date().toISOString().replace(/[:.]/g, '-');
  const destino = join(destinoBase, `db-${sello}`);
  await mkdir(destino, { recursive: true });
  const manifiesto = { creado: new Date().toISOString(), origen: sinClave(url), archivos: [] };

  for (const { archivo, banderas } of PARTES) {
    const ruta = join(destino, archivo);
    execFileSync('supabase', ['db', 'dump', '--db-url', url, '--file', ruta, ...banderas], { stdio: ['ignore', 'ignore', 'inherit'] });
    const datos = await readFile(ruta);
    manifiesto.archivos.push({ archivo, bytes: datos.length, sha256: sha256(datos) });
  }

  await writeFile(join(destino, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2));
  console.log(`Respaldo completo: ${destino}`);
  await podar(destinoBase, Number(process.env.RESPALDO_RETENER ?? 7));
}

const completo = carpeta => access(join(carpeta, 'manifiesto.json')).then(() => true, () => false);

// Igual que en respaldo-storage.mjs: una carpeta sin manifiesto es un respaldo
// que falló y no desplaza a los buenos.
async function podar(destinoBase, retener) {
  const respaldos = [];
  for (const nombre of (await readdir(destinoBase)).filter(n => n.startsWith('db-')).sort()) {
    if (await completo(join(destinoBase, nombre))) respaldos.push(nombre);
  }
  for (const viejo of respaldos.slice(0, Math.max(0, respaldos.length - retener))) {
    await rm(join(destinoBase, viejo), { recursive: true, force: true });
    console.log(`Respaldo antiguo eliminado: ${viejo}`);
  }
}

// Un proyecto nuevo da todo a anon y authenticated en cada objeto que se crea
// en public, y pg_dump no revoca lo que el origen nunca otorgó: sin esto, la
// copia restaurada abre tablas y funciones a la clave pública. El final de
// schema.sql vuelve a dejar los permisos por omisión del origen.
const QUITAR_PERMISOS_POR_OMISION = ['TABLES', 'SEQUENCES', 'FUNCTIONS']
  .map(tipo => `ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON ${tipo} FROM anon, authenticated;`)
  .join(' ');

// Los roles van aparte y sus errores solo se muestran: el proyecto nuevo ya
// trae los ajustes que administra Supabase (p. ej. GRANT SET ON PARAMETER) y
// postgres no puede volver a otorgarlos. Esquema y datos van en una sola
// transacción: si la base destino ya tiene el esquema, o algo falla, no queda
// nada a medias.
async function restaurar(origen) {
  const url = conexion();
  const manifiesto = JSON.parse(await readFile(join(origen, 'manifiesto.json'), 'utf8'));
  for (const { archivo, sha256: esperado } of manifiesto.archivos) {
    if (sha256(await readFile(join(origen, archivo))) !== esperado) {
      throw new Error(`Archivo dañado en el respaldo: ${archivo}. No se restauró nada.`);
    }
  }
  execFileSync('psql', ['--quiet', '--file', join(origen, 'roles.sql'), '--dbname', url], { stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync('psql', [
    '--single-transaction', '--variable', 'ON_ERROR_STOP=1', '--quiet',
    '--command', QUITAR_PERMISOS_POR_OMISION,
    '--file', join(origen, 'schema.sql'),
    '--file', join(origen, 'historial-esquema.sql'),
    '--command', 'SET session_replication_role = replica',
    '--file', join(origen, 'data.sql'),
    '--file', join(origen, 'historial-datos.sql'),
    '--dbname', url,
  ], { stdio: ['ignore', 'ignore', 'inherit'] });
  console.log(`Base restaurada desde ${origen} (origen: ${manifiesto.origen}).`);
}

const [accion, carpeta] = process.argv.slice(2);
const acciones = { respaldar, restaurar };
if (!acciones[accion] || !carpeta) {
  console.error('Uso: node scripts/respaldo-db.mjs <respaldar|restaurar> <carpeta>');
  process.exit(2);
}
try {
  await acciones[accion](carpeta);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
