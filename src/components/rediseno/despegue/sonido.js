import { nota } from '../../../lib/audio';
import { ASCENSO, CUENTA, ESPACIO, ESTRELLA, IGNICION, SALIDA, SEPARACION } from './tiempos';

// Sonido del despegue: tres avisos de la cuenta, el rugido del motor (que se
// apaga en el espacio), el golpe de la separación y tres notas con la estrella.
function ruido(ctx, segundos) {
  const bufer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * segundos), ctx.sampleRate);
  const datos = bufer.getChannelData(0);
  // Ruido café: más grave que el blanco, como un motor lejano.
  let ultimo = 0;
  for (let i = 0; i < datos.length; i += 1) {
    ultimo = (ultimo + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    datos[i] = ultimo * 3.5;
  }
  return bufer;
}

/** Programa todo el guion a partir de `inicio` en cualquier AudioContext. */
export function programarDespegue(ctx, destino, inicio) {
  for (let i = 0; i < 3; i += 1) {
    nota(ctx, destino, { cuando: inicio + i * CUENTA, frecuencia: 523, dura: 0.22, volumen: 0.22 });
  }
  nota(ctx, destino, { cuando: inicio + IGNICION, frecuencia: 1046, dura: 0.5, volumen: 0.2 });

  const motor = ctx.createBufferSource();
  motor.buffer = ruido(ctx, 4);
  motor.loop = true;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.setValueAtTime(160, inicio + IGNICION);
  filtro.frequency.linearRampToValueAtTime(1300, inicio + ASCENSO + 1.2);
  filtro.frequency.linearRampToValueAtTime(700, inicio + SEPARACION);
  filtro.frequency.linearRampToValueAtTime(240, inicio + ESPACIO);
  filtro.frequency.setValueAtTime(240, inicio + SALIDA);
  filtro.frequency.linearRampToValueAtTime(600, inicio + SALIDA + 0.4);
  const volumen = ctx.createGain();
  volumen.gain.setValueAtTime(0, inicio + IGNICION);
  volumen.gain.linearRampToValueAtTime(0.95, inicio + ASCENSO);
  volumen.gain.setValueAtTime(0.95, inicio + ASCENSO + 1.6);
  volumen.gain.linearRampToValueAtTime(0.6, inicio + SEPARACION);
  volumen.gain.linearRampToValueAtTime(0.3, inicio + ESPACIO);
  volumen.gain.setValueAtTime(0.3, inicio + SALIDA);
  volumen.gain.linearRampToValueAtTime(0.55, inicio + SALIDA + 0.3);
  volumen.gain.linearRampToValueAtTime(0, inicio + ESTRELLA + 0.3);
  motor.connect(filtro).connect(volumen).connect(destino);
  motor.start(inicio + IGNICION);
  motor.stop(inicio + ESTRELLA + 0.4);

  // Separación: un golpe seco y grave.
  nota(ctx, destino, { cuando: inicio + SEPARACION, frecuencia: 82, dura: 0.5, volumen: 0.5, tipo: 'triangle' });
  nota(ctx, destino, { cuando: inicio + SEPARACION + 0.02, frecuencia: 190, dura: 0.12, volumen: 0.22, tipo: 'square' });

  [784, 1047, 1568].forEach((frecuencia, i) => {
    nota(ctx, destino, { cuando: inicio + ESTRELLA + i * 0.15, frecuencia, dura: 1.2, volumen: 0.16, tipo: 'triangle' });
  });
}
