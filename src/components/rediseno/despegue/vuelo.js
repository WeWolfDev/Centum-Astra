import { ASCENSO, ESPACIO, IGNICION, SALIDA, SEPARACION } from './tiempos';

// Movimiento de la escena para un instante `t`. Solo cálculo, sin DOM: las
// alturas van en pantallas y los propulsores en unidades del dibujo.
export const SUELO = 0.86; // altura de la plataforma, como fracción de la pantalla

export const limitar = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
// Segundos que tardan los propulsores en salir por abajo de la pantalla.
const CAIDA = 2.6;

const suave = v => v * v * (3 - 2 * v);
const tramo = (t, desde, dura) => suave(limitar((t - desde) / dura));

export function escenaEn(t) {
  const s = Math.max(0, t - ASCENSO);
  const suelto = Math.max(0, t - SEPARACION);
  const fuera = Math.max(0, t - SALIDA);
  const lejos = tramo(t, SEPARACION + 0.7, 1.7);

  return {
    camara: 0.3 * s * s,
    cielo: tramo(t, ASCENSO + 0.6, SEPARACION - ASCENSO + 0.4),
    empuje: limitar((t - IGNICION) / 0.6),
    temblor: limitar((t - IGNICION) / 0.6) * limitar(1 - (t - ASCENSO - 1.2) / 1.6),
    // El cohete sube poco a poco, se encoge al alejarse la cámara y sale por arriba.
    pie: SUELO - 0.09 * tramo(t, ASCENSO, 2.6) - 0.02 * lejos - 1.7 * fuera * fuera,
    tam: 1 - 0.42 * lejos,
    giro: 9 * tramo(t, ESPACIO, 2.2) * limitar(1 - fuera / 0.6),
    tierra: tramo(t, SEPARACION + 0.2, 2),
    propulsor: suelto === 0 ? null : {
      x: 26 * suelto + 26 * suelto * suelto,
      y: 24 * suelto + 150 * suelto * suelto,
      giro: 7 * suelto + 13 * suelto * suelto,
      // Se dibujan dentro del cohete: sin ocultarlos, los arrastraría al salir.
      visible: suelto < CAIDA,
    },
  };
}
