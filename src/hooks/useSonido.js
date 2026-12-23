import { useCallback, useEffect, useRef, useState } from 'react';
import { guardarSonido, reproducir, sonidoActivo } from '../lib/audio';

/**
 * Sonido de una animación: suena al montarse y se libera al desmontarse. Con
 * `programar` en null solo guarda la elección del alumno.
 */
export default function useSonido(programar, espera = 0) {
  const [activo, setActivo] = useState(sonidoActivo);
  const sonido = useRef(null);

  useEffect(() => {
    if (!programar) return undefined;
    const actual = reproducir(programar, espera);
    sonido.current = actual;
    return () => actual.detener();
  }, [programar, espera]);

  const alternar = useCallback(() => {
    const siguiente = !activo;
    setActivo(siguiente);
    guardarSonido(siguiente);
    sonido.current?.activar(siguiente);
  }, [activo]);

  const detener = useCallback(() => sonido.current?.detener(), []);

  return { activo, alternar, detener };
}
