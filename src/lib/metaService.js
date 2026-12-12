// Meta del alumno (#56): la facultad a la que aspira y el puntaje que se propone.
// La propone el propio alumno; la base valida la escala y que sea suya.
import { supabase } from './supabaseClient';
import { ESCALA_PUNTAJE } from '../config/rediseno';

const LOAD_ERROR = 'No pudimos cargar tu meta. Intenta de nuevo.';
const ACTION_ERROR = 'No se pudo guardar tu meta. Intenta de nuevo.';

export const MAX_FACULTAD = 120;

const MENSAJES = {
  CA051: 'Escribe la facultad o carrera a la que aspiras.',
  CA052: `La meta debe estar entre ${ESCALA_PUNTAJE.min} y ${ESCALA_PUNTAJE.max} puntos.`,
};

const aMeta = fila => (fila ? { facultad: fila.faculty, puntaje: fila.target_score } : null);

/** Revisa la meta antes de mandarla; la base vuelve a revisar lo mismo. */
export function validarMeta({ facultad, puntaje }) {
  const nombre = facultad.trim();
  if (!nombre || nombre.length > MAX_FACULTAD) throw new Error(MENSAJES.CA051);
  if (!Number.isInteger(puntaje) || puntaje < ESCALA_PUNTAJE.min || puntaje > ESCALA_PUNTAJE.max) {
    throw new Error(MENSAJES.CA052);
  }
  return { facultad: nombre, puntaje };
}

/** Meta de quien tiene la sesión, o null si todavía no propone una. */
export async function getMyGoal() {
  const { data, error } = await supabase
    .from('student_goals')
    .select('faculty, target_score')
    .maybeSingle();
  if (error) throw new Error(LOAD_ERROR);
  return aMeta(data);
}

export async function saveMyGoal(meta) {
  const { facultad, puntaje } = validarMeta(meta);
  const { data, error } = await supabase.rpc('set_my_goal', { faculty_name: facultad, target: puntaje });
  if (error) throw new Error(MENSAJES[error.code] ?? ACTION_ERROR);
  return aMeta(data);
}

export async function clearMyGoal() {
  const { error } = await supabase.rpc('clear_my_goal');
  if (error) throw new Error(ACTION_ERROR);
}
