// Módulos habilitados por grupo (#49). RLS reserva los cambios al administrador.
import { supabase } from './supabaseClient';

const LOAD_ERROR = 'No pudimos cargar los módulos. Intenta de nuevo.';
const SAVE_ERROR = 'No se pudieron guardar los módulos. Intenta de nuevo.';

export async function loadGroupModules(group) {
  const [modulos, habilitados] = await Promise.all([
    supabase
      .from('modules')
      .select('id, title')
      .eq('course_id', group.courseId)
      .eq('status', 'active')
      .order('position'),
    supabase.from('group_modules').select('module_id').eq('group_id', group.id),
  ]);
  if (modulos.error || habilitados.error) throw new Error(LOAD_ERROR);
  return { modules: modulos.data, enabled: habilitados.data.map(fila => fila.module_id) };
}

/**
 * Bajas y altas en una sola transacción de la base (#68): si una alta falla,
 * el grupo conserva los módulos que tenía. Sin cambios, no escribe.
 */
export async function setGroupModules(group, actuales, nuevos) {
  const sinCambios = actuales.length === nuevos.length && nuevos.every(id => actuales.includes(id));
  if (sinCambios) return;
  const { error } = await supabase.rpc('set_group_modules', { target_group: group.id, module_ids: nuevos });
  if (error) throw new Error(SAVE_ERROR);
}
