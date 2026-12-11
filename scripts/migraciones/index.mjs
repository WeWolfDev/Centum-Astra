#!/usr/bin/env node
// Revisa las migraciones de la rama actual contra una rama base (#39).
//   node scripts/migraciones/index.mjs origin/main
// Sale con código 1 si encuentra problemas; el CI lo usa para bloquear el PR.
import { execFileSync } from 'node:child_process';
import { leerCambios, revisarMigraciones } from './reglas.mjs';

const CARPETA = 'supabase/migrations';
const base = process.argv[2] ?? 'origin/main';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

const enMain = git('ls-tree', '--name-only', `${base}:${CARPETA}`).split('\n').filter(Boolean);
// Tres puntos: solo lo que cambió el PR desde que se separó de la base.
const cambios = leerCambios(git('diff', '--name-status', '--find-renames', `${base}...HEAD`, '--', CARPETA));
const problemas = revisarMigraciones({ enMain, cambios });

if (problemas.length === 0) {
  console.log(`Migraciones en orden (${cambios.length} cambio${cambios.length === 1 ? '' : 's'} contra ${base}).`);
} else {
  console.error(`Problemas con las migraciones contra ${base}:`);
  problemas.forEach(p => console.error(`- ${p}`));
  process.exitCode = 1;
}
