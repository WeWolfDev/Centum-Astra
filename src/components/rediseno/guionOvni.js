import { nota } from '../../lib/audio';

// Guion del ovni, en segundos desde que aparece. Lo comparten la animación y el
// sonido.
export const LLEGA = 1.08;
export const SUELTA = 1.35;
export const CAE = 2.25; // la estrella toca el contador
export const SE_VA = 2.66;
export const DURACION = 3.6;

/** Un tono que tiembla, como los de las películas de ovnis. */
function zumbido(ctx, destino, inicio, fin, { ritmo, hondo, tipo = 'sine' }, frecuencias, volumenes) {
  const tono = ctx.createOscillator();
  const vibra = ctx.createOscillator();
  const cuanto = ctx.createGain();
  const volumen = ctx.createGain();
  tono.type = tipo;
  vibra.frequency.value = ritmo;
  cuanto.gain.value = hondo;
  const trazar = (parametro, puntos) => puntos.forEach(([t, valor], i) => {
    if (i === 0) parametro.setValueAtTime(valor, inicio + t);
    else parametro.linearRampToValueAtTime(valor, inicio + t);
  });
  trazar(tono.frequency, frecuencias);
  trazar(volumen.gain, volumenes);
  vibra.connect(cuanto).connect(tono.frequency);
  tono.connect(volumen).connect(destino);
  [tono, vibra].forEach(o => {
    o.start(inicio + frecuencias[0][0]);
    o.stop(inicio + fin);
  });
}

export function programarOvni(ctx, destino, inicio) {
  // Nave: sube al llegar, flota y se va con un barrido agudo.
  zumbido(ctx, destino, inicio, DURACION, { ritmo: 7, hondo: 26 },
    [[0, 260], [LLEGA, 560], [LLEGA + 0.3, 480], [SE_VA, 480], [DURACION, 1350]],
    [[0, 0], [0.5, 0.2], [LLEGA, 0.24], [SE_VA, 0.18], [SE_VA + 0.3, 0.24], [DURACION - 0.05, 0]]);
  zumbido(ctx, destino, inicio, DURACION, { ritmo: 7, hondo: 12, tipo: 'triangle' },
    [[0, 130], [LLEGA, 280], [LLEGA + 0.3, 240], [SE_VA, 240], [DURACION, 675]],
    [[0, 0], [0.5, 0.12], [SE_VA, 0.12], [DURACION - 0.05, 0]]);
  // Rayo: un brillo que baja con la estrella.
  zumbido(ctx, destino, inicio, CAE + 0.05, { ritmo: 22, hondo: 60 },
    [[SUELTA - 0.15, 1700], [CAE, 850]],
    [[SUELTA - 0.15, 0], [SUELTA + 0.1, 0.1], [CAE - 0.1, 0.1], [CAE, 0]]);
  // Las mismas notas con las que llega la estrella del cohete.
  [1047, 1568].forEach((frecuencia, i) => {
    nota(ctx, destino, { cuando: inicio + CAE + i * 0.12, frecuencia, dura: 0.9, volumen: 0.22, tipo: 'triangle' });
  });
}
