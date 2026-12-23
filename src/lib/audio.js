// Sonidos hechos con Web Audio: no descargan archivos ni usan grabaciones de
// nadie. Aquí vive lo que comparten el ovni y el cohete.
const CLAVE = 'centum-astra:sonido';
const VOLUMEN = 0.7;

export function sonidoActivo() {
  try {
    return localStorage.getItem(CLAVE) !== 'no';
  } catch {
    // Sin almacenamiento, el sonido queda como viene: activo.
    return true;
  }
}

export function guardarSonido(activo) {
  try {
    localStorage.setItem(CLAVE, activo ? 'si' : 'no');
  } catch {
    // La elección dura solo esta animación; no es un error para el alumno.
  }
}

// Los navegadores, sobre todo Safari, solo dejan sonar un audio si se prepara
// dentro de un clic. La estrella llega unos segundos después de "Terminar", así
// que el clic prepara el audio y la animación lo toma de aquí.
let preparado = null;

export function prepararAudio() {
  const Contexto = window.AudioContext ?? window.webkitAudioContext;
  if (!Contexto || preparado) return;
  preparado = new Contexto();
  preparado.resume?.()?.catch(() => {
    // Sin permiso para sonar, la animación sigue en silencio.
  });
}

function tomarAudio() {
  prepararAudio();
  const ctx = preparado;
  preparado = null;
  return ctx;
}

/** Una nota corta que se apaga sola. */
export function nota(ctx, destino, { cuando, frecuencia, dura, volumen, tipo = 'sine' }) {
  const tono = ctx.createOscillator();
  const gana = ctx.createGain();
  tono.type = tipo;
  tono.frequency.value = frecuencia;
  gana.gain.setValueAtTime(0, cuando);
  gana.gain.linearRampToValueAtTime(volumen, cuando + 0.015);
  gana.gain.exponentialRampToValueAtTime(0.001, cuando + dura);
  tono.connect(gana).connect(destino);
  tono.start(cuando);
  tono.stop(cuando + dura + 0.05);
}

/**
 * Reproduce lo que `programar(ctx, destino, inicio)` deja agendado, después de
 * `espera` segundos. Sin Web Audio, la animación sigue en silencio.
 */
export function reproducir(programar, espera = 0) {
  const ctx = tomarAudio();
  if (!ctx) return { activar() {}, detener() {} };
  const maestro = ctx.createGain();
  maestro.gain.value = sonidoActivo() ? VOLUMEN : 0;
  maestro.connect(ctx.destination);
  programar(ctx, maestro, ctx.currentTime + espera + 0.02);
  return {
    activar(si) {
      maestro.gain.setTargetAtTime(si ? VOLUMEN : 0, ctx.currentTime, 0.03);
    },
    detener() {
      if (ctx.state !== 'closed') ctx.close();
    },
  };
}
