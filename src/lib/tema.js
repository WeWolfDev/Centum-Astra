// Preferencia de modo claro u oscuro (#58). El valor vive en data-theme de <html>
// y src/index.css define los colores de cada modo. El claro (marfil) es el
// principal: el oscuro solo se usa si la persona lo elige.

export const TEMA_STORAGE_KEY = 'centum-astra:tema';

/** @returns {'light' | 'dark' | null} */
function leerGuardado() {
  try {
    const guardado = localStorage.getItem(TEMA_STORAGE_KEY);
    return guardado === 'light' || guardado === 'dark' ? guardado : null;
  } catch {
    // Sin acceso al almacenamiento (modo privado o bloqueado): se usa el claro.
    return null;
  }
}

/**
 * Tema guardado por el usuario; si no eligió uno, el claro.
 * @returns {'light' | 'dark'}
 */
export function temaInicial() {
  return leerGuardado() ?? 'light';
}

/** @param {'light' | 'dark'} tema */
export function aplicarTema(tema) {
  document.documentElement.dataset.theme = tema;
}

/** @param {'light' | 'dark'} tema */
export function guardarTema(tema) {
  try {
    localStorage.setItem(TEMA_STORAGE_KEY, tema);
  } catch {
    // Sin almacenamiento el cambio dura solo esta sesión; no es un error para el usuario.
  }
}
