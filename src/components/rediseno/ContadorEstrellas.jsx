import { motion, useReducedMotion } from 'framer-motion';
import Estrella from './Estrella';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function textoRacha(racha, ganadaHoy) {
  if (racha === 0) return 'Termina un quiz hoy para empezar tu racha.';
  if (ganadaHoy) return 'Ya practicaste hoy.';
  return 'Practica hoy para no perderla.';
}

// Estrellas del alumno (#57) en poco espacio: una sola estrella con el total
// acumulado al lado y la racha de días seguidos. `sobreEstrella` dibuja algo
// encima de esa estrella: ahí la nave entrega la nueva (EntregaEstrella).
export default function ContadorEstrellas({ total, racha, ganadaHoy, sobreEstrella = null }) {
  // Mientras la nave entrega, la estrella del contador no salta.
  const quieta = useReducedMotion() || sobreEstrella !== null;

  return (
    <section
      aria-labelledby="contador-estrellas"
      className="bloque self-start inline-flex items-center gap-4 rounded-2xl px-5 py-3.5 max-w-full"
      style={{ background: 'rgb(var(--c-navy))' }}
    >
      <h2 id="contador-estrellas" className="sr-only">Tus estrellas</h2>
      <motion.span
        aria-hidden="true"
        className="shrink-0 relative"
        animate={quieta ? undefined : { y: [0, -6, 0] }}
        transition={quieta ? undefined : { duration: 0.5, repeat: Infinity, repeatDelay: 2.4, ease: 'easeOut' }}
      >
        <Estrella size={34} llena={total > 0} />
        {sobreEstrella}
      </motion.span>
      <p className="m-0 font-display font-extrabold text-3xl leading-none tabular-nums" style={{ color: 'rgb(var(--c-ink))' }}>
        <span aria-hidden="true">×</span>{total}
        <span className="sr-only"> {total === 1 ? 'estrella' : 'estrellas'}</span>
      </p>
      <p className="m-0 pl-4 border-l border-white/10 text-sm leading-snug min-w-0" style={{ color: 'rgb(var(--c-ink) / 0.8)' }}>
        {racha > 0 && <strong className="block font-semibold" style={{ color: 'rgb(var(--c-ink))' }}>Racha de {plural(racha, 'día', 'días')}</strong>}
        <span>{textoRacha(racha, ganadaHoy)}</span>
      </p>
    </section>
  );
}
