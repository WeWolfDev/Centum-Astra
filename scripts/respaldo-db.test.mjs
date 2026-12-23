import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('./respaldo-db.mjs', import.meta.url));
const CLAVE = 'CLAVE/DE PRUEBA';
const CLAVE_EN_URL = 'CLAVE%2FDE%20PRUEBA';
const URL_DB = `postgresql://postgres.ref:${CLAVE_EN_URL}@127.0.0.1:1/postgres`;

let carpeta;
beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), 'respaldo-db-'));
  // Programas falsos que fallan y repiten en stderr todo lo que recibieron.
  for (const programa of ['supabase', 'psql']) {
    const ruta = join(carpeta, programa);
    writeFileSync(ruta, '#!/bin/sh\necho "argumentos: $*" >&2\necho "entorno: $PGPASSWORD" >&2\nexit 3\n');
    chmodSync(ruta, 0o755);
  }
  writeFileSync(join(carpeta, 'roles.sql'), '');
  writeFileSync(join(carpeta, 'manifiesto.json'), JSON.stringify({
    archivos: [{ archivo: 'roles.sql', sha256: createHash('sha256').update('').digest('hex') }],
  }));
});
afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

function correr(accion, { url = URL_DB, path = `${carpeta}${delimiter}${process.env.PATH}` } = {}) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, accion, carpeta], {
    encoding: 'utf8',
    env: { ...process.env, PATH: path, SUPABASE_DB_URL: url },
  });
  return { status, salida: stdout + stderr };
}

function sinContrasena(salida) {
  expect(salida).not.toContain(CLAVE);
  expect(salida).not.toContain(CLAVE_EN_URL);
}

describe('respaldo-db: la contraseña no llega a la salida', () => {
  it.each([
    ['respaldar', 'supabase falló (roles.sql): código 3.'],
    ['restaurar', 'psql falló (roles.sql): código 3.'],
  ])('al %s, si el programa falla', (accion, mensaje) => {
    const { status, salida } = correr(accion);
    expect(status).toBe(1);
    expect(salida).toContain(mensaje);
    expect(salida).toContain('argumentos: ');
    expect(salida).toContain('***');
    sinContrasena(salida);
  });

  it('pasa la contraseña a psql por el entorno, no en los argumentos', () => {
    const { salida } = correr('restaurar');
    expect(salida).toContain('--dbname postgresql://postgres.ref@127.0.0.1:1/postgres');
    expect(salida).toContain('entorno: ***');
  });

  it('si falta el programa', () => {
    const { status, salida } = correr('respaldar', { path: join(carpeta, 'no-existe') });
    expect(status).toBe(1);
    expect(salida).toContain('No se pudo ejecutar supabase (roles.sql): ENOENT.');
    sinContrasena(salida);
  });

  it.each([
    ['con caracteres sin codificar', 'postgresql://postgres:12#SECRETA@127.0.0.1:1/postgres'],
    ['con un % inválido', 'postgresql://postgres:SECRETA%zz@127.0.0.1:1/postgres'],
    ['sin contraseña', 'postgresql://postgres@127.0.0.1:1/postgres'],
  ])('si la URL viene %s', (_caso, url) => {
    const { status, salida } = correr('respaldar', { url });
    expect(status).toBe(1);
    expect(salida).toContain('SUPABASE_DB_URL no es válida');
    expect(salida).not.toContain('SECRETA');
  });
});
