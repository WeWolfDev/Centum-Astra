// Reglas para las migraciones de un PR (#39). Son puras para poder probarlas:
// index.mjs les pasa lo que dice git.
//
// Supabase aplica las migraciones en orden de fecha y guarda cuáles ya corrió.
// Una migración con fecha anterior a la última de main queda "fuera de orden"
// y `supabase db push` la rechaza en staging y producción (pasó con #74 y #83).
// Editar o borrar una migración que ya está en main no cambia los ambientes
// donde ya corrió: su historia y el repositorio dejan de coincidir.

const NOMBRE = /^(\d{14})_[a-z0-9_]+\.sql$/;

function fechaDe(archivo) {
  return NOMBRE.exec(archivo)?.[1] ?? null;
}

/**
 * @param {object} datos
 * @param {string[]} datos.enMain Nombres de las migraciones que ya están en la rama base.
 * @param {{estado: string, archivo: string}[]} datos.cambios Cambios del PR en
 *   supabase/migrations: estado A (agregada), M (modificada), D (borrada) o R (renombrada,
 *   con `archivo` = nombre anterior y `nuevo` = nombre nuevo).
 * @returns {string[]} Problemas encontrados; vacío si todo está bien.
 */
export function revisarMigraciones({ enMain, cambios }) {
  const problemas = [];
  const existentes = new Set(enMain);
  const ultima = enMain.map(fechaDe).filter(Boolean).sort().at(-1) ?? '';
  const fechasNuevas = new Map();

  for (const { estado, archivo, nuevo } of cambios) {
    if (existentes.has(archivo) && estado !== 'A') {
      const accion = { M: 'modifica', D: 'borra', R: 'renombra' }[estado] ?? 'cambia';
      problemas.push(
        `${archivo}: el PR ${accion} una migración que ya está en main. ` +
        'Crea una migración nueva con el cambio en lugar de editar la anterior.',
      );
      continue;
    }

    const agregada = estado === 'R' ? nuevo : archivo;
    if (estado !== 'A' && estado !== 'R' && estado !== 'M') continue;

    const fecha = fechaDe(agregada);
    if (!fecha) {
      problemas.push(
        `${agregada}: el nombre debe ser AAAAMMDDHHMMSS_descripcion.sql en minúsculas ` +
        '(usa `supabase migration new nombre_del_cambio`).',
      );
      continue;
    }
    if (fecha <= ultima) {
      problemas.push(
        `${agregada}: su fecha (${fecha}) no es posterior a la última migración de main (${ultima}). ` +
        'Renómbrala con una fecha más reciente para que Supabase la aplique en orden.',
      );
    }
    if (fechasNuevas.has(fecha)) {
      problemas.push(`${agregada}: comparte la fecha ${fecha} con ${fechasNuevas.get(fecha)}.`);
    }
    fechasNuevas.set(fecha, agregada);
  }

  return problemas;
}

/** Convierte la salida de `git diff --name-status` en cambios para revisarMigraciones. */
export function leerCambios(salida) {
  return salida
    .split('\n')
    .filter(Boolean)
    .map(linea => {
      const [estado, ...rutas] = linea.split('\t');
      const nombres = rutas.map(r => r.split('/').at(-1));
      const letra = estado[0];
      return letra === 'R' ? { estado: 'R', archivo: nombres[0], nuevo: nombres[1] } : { estado: letra, archivo: nombres[0] };
    });
}
