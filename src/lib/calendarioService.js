// Avisos y eventos del calendario en la base (#135, #136). Qué ve y qué cambia
// cada quien lo decide la base; aquí solo se traduce al formato de la interfaz.
import { supabase } from './supabaseClient';

const LOAD_ERROR = 'No pudimos cargar el calendario. Intenta de nuevo.';
const ACTION_ERROR = 'No se pudo guardar. Intenta de nuevo.';
// PostgREST: la función no existe, porque la migración aún no llega al ambiente.
const FUNCION_INEXISTENTE = 'PGRST202';

const MENSAJES = {
  42501: 'No tienes permiso para cambiar este evento.',
  23514: 'Revisa los datos: hay un valor que no es válido.',
  CA053: 'Elige al menos un grupo.',
};

const aEvento = fila => ({
  id: fila.id,
  tipo: fila.kind,
  titulo: fila.title,
  descripcion: fila.description ?? '',
  inicio: new Date(fila.starts_at),
  fin: fila.ends_at ? new Date(fila.ends_at) : undefined,
  audiencia: fila.audience === 'grupos'
    ? { grupos: fila.groups.map(g => ({ id: g.id, codigo: g.code })) }
    : fila.audience,
  editable: fila.can_edit,
});

/** Eventos de [desde, hasta), o null si el ambiente todavía no tiene calendario. */
export async function listEvents(desde, hasta) {
  const { data, error } = await supabase.rpc('calendar_events_between', {
    p_from: desde.toISOString(),
    p_to: hasta.toISOString(),
  });
  if (error?.code === FUNCION_INEXISTENTE) return null;
  if (error) throw new Error(LOAD_ERROR);
  return data.map(aEvento);
}

/** Grupos activos para los que se puede publicar: todos, o los que da el profesor (RLS). */
export async function listEventGroups() {
  const { data, error } = await supabase
    .from('groups')
    .select('id, code, courses(name)')
    .eq('status', 'active')
    .order('code');
  if (error) throw new Error(LOAD_ERROR);
  // El código solo es único dentro de un curso; si se repite, se dice de cuál es.
  const repetido = codigo => data.filter(g => g.code === codigo).length > 1;
  return data.map(g => ({ id: g.id, codigo: repetido(g.code) ? `${g.code} (${g.courses.name})` : g.code }));
}

/** Crea el evento o, con `id`, reemplaza sus datos. */
export async function saveEvent({ tipo, titulo, descripcion, inicio, fin, audiencia }, id = null) {
  const porGrupos = typeof audiencia === 'object';
  const { error } = await supabase.rpc('save_calendar_event', {
    p_kind: tipo,
    p_title: titulo,
    p_starts_at: inicio.toISOString(),
    p_audience: porGrupos ? 'grupos' : audiencia,
    p_ends_at: fin?.toISOString() ?? null,
    p_description: descripcion || null,
    p_group_ids: porGrupos ? audiencia.grupos.map(g => g.id) : [],
    p_event_id: id,
  });
  if (error) throw new Error(MENSAJES[error.code] ?? ACTION_ERROR);
}

export async function deleteEvent(id) {
  const { error } = await supabase.rpc('delete_calendar_event', { p_event_id: id });
  if (error) throw new Error(MENSAJES[error.code] ?? 'No se pudo eliminar. Intenta de nuevo.');
}
