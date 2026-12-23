import { motion, useReducedMotion } from 'framer-motion';
import Estrella from './Estrella';
import { DIAS_COHETE, tanque } from '../../lib/estrellas';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function textoRacha(racha, ganadaHoy) {
  if (racha === 0) return 'Termina un quiz hoy para empezar tu racha.';
  if (ganadaHoy) return 'Ya practicaste hoy.';
  return 'Practica hoy para no perderla.';
}

// Tanque del cohete: un espacio por cada día de práctica, hasta 7.
function Tanque({ dias, ganadaHoy }) {
  const llenos = tanque({ dias, ganadaHoy });
  const lleno = llenos === DIAS_COHETE;
  return (
    <div className="w-full pt-3 border-t border-white/15">
      <div aria-hidden="true" className="flex gap-1.5">
        {Array.from({ length: DIAS_COHETE }, (_, i) => (
          <span
            key={i}
            className="flex-1 h-2.5 rounded-full transition-colors duration-500"
            style={{ background: i < llenos ? 'rgb(var(--c-gold-bright))' : 'rgb(var(--c-ink) / 0.22)' }}
          />
        ))}
      </div>
      <p className="m-0 mt-2 text-sm leading-snug text-left" style={{ color: 'rgb(var(--c-ink) / 0.85)' }}>
        {lleno ? '¡Completaste 7 días de práctica!' : `${llenos} de ${DIAS_COHETE} días para tu cohete`}
      </p>
    </div>
  );
}

// Estrellas del alumno (#57) en poco espacio: una sola estrella con el total
// acumulado al lado y la racha de días seguidos. Con `dias` agrega el tanque del
// cohete. `sobreEstrella` dibuja algo encima de la estrella: ahí el ovni deja la
// nueva (EntregaEstrella).
export default function ContadorEstrellas({ total, racha, ganadaHoy, dias, sobreEstrella = null }) {
  const quieta = useReducedMotion() || sobreEstrella !== null;

  return (
    <section
      aria-labelledby="contador-estrellas"
      className="bloque self-start inline-flex flex-col gap-3 rounded-2xl px-5 py-3.5 max-w-full"
      // Con el tanque, ancho fijo: el texto de la racha cambia y no debe mover la barra.
      style={{ background: 'rgb(var(--c-navy))', width: dias === undefined ? undefined : 340 }}
    >
      <h2 id="contador-estrellas" className="sr-only">Tus estrellas</h2>
      <div className="flex items-center gap-4 text-left">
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
      </div>
      {dias !== undefined && <Tanque dias={dias} ganadaHoy={ganadaHoy} />}
    </section>
  );
}
