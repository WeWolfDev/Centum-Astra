import { useCallback, useState } from 'react';

// Meta del modo demo (sin Supabase, #56): vive en este navegador. Con la base,
// el alumno la guarda con metaService.
const CLAVE = 'centum:meta-demo';
const META_EJEMPLO = { facultad: 'Medicina', puntaje: 1240 };

function leer() {
  try {
    const guardada = JSON.parse(window.localStorage.getItem(CLAVE));
    if (guardada && typeof guardada.facultad === 'string' && Number.isInteger(guardada.puntaje)) return guardada;
  } catch {
    // Sin almacenamiento disponible: se usa el ejemplo y no se guarda.
  }
  return META_EJEMPLO;
}

export default function useMetaDemo() {
  const [meta, setMeta] = useState(leer);

  const guardar = useCallback(nueva => {
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(nueva));
    } catch {
      // Igual que arriba: la meta cambia en pantalla aunque no se guarde.
    }
    setMeta(nueva);
  }, []);

  return { meta, guardar };
}
