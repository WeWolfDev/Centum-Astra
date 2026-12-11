// Estrellas y racha del alumno (#57). Las calcula la base con sus intentos
// (my_stars); las reglas están en la migración y en src/lib/estrellas.js.
import { supabase } from './supabaseClient';

const LOAD_ERROR = 'No pudimos cargar tus estrellas. Intenta de nuevo.';

export const SIN_ESTRELLAS = { total: 0, racha: 0, ganadaHoy: false };

export async function getMyStars() {
  const { data, error } = await supabase.rpc('my_stars');
  if (error) throw new Error(LOAD_ERROR);
  const fila = data?.[0];
  if (!fila) return SIN_ESTRELLAS;
  return { total: fila.total, racha: fila.streak, ganadaHoy: Boolean(fila.earned_today) };
}
