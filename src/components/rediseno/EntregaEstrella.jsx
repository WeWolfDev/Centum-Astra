import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import ContadorEstrellas from './ContadorEstrellas';
import Estrella from './Estrella';
import Nave, { ALTO_NAVE, ANCHO_NAVE } from './Nave';

// Al terminar un quiz, una nave llega volando, se detiene sobre el contador de
// estrellas, suelta la estrella con un rayo y se va. Cuando la estrella cae, el
// contador pasa de `antes` a `despues` (total y racha). Con "reducir
// movimiento" se muestra directo el contador nuevo.
const ESCALA = 4;
const NAVE_ANCHO = ANCHO_NAVE * ESCALA;
const NAVE_ALTO = ALTO_NAVE * ESCALA;
const ESTRELLA = 34; // tamaño de la estrella del contador
const ARRIBA = 150; // la nave flota esta distancia sobre el centro de la estrella
const CAIDA = ARRIBA - NAVE_ALTO; // del emisor de la nave a la estrella

// Tiempos en segundos.
const VUELO = { duration: 4.2, times: [0, 0.3, 0.42, 0.62, 0.72, 1], ease: 'easeInOut' };
const SUELTA = 1.55;
const DURACION_CAIDA = 1;

function Llegada({ onEntregada, onSeFue }) {
  const [naveVisible, setNaveVisible] = useState(true);
  const [estrellaVisible, setEstrellaVisible] = useState(true);

  return (
    <>
      {naveVisible && (
        <motion.div
          data-testid="nave-entrega"
          className="pointer-events-none absolute z-20"
          style={{ left: ESTRELLA / 2 - NAVE_ANCHO / 2, top: ESTRELLA / 2 - ARRIBA }}
          initial={{ x: -360, y: -40, opacity: 0 }}
          animate={{
            x: [-360, 0, 0, 0, 0, 380],
            y: [-40, 0, 5, 0, 0, -90],
            opacity: [0, 1, 1, 1, 1, 0],
          }}
          transition={VUELO}
          onAnimationComplete={() => {
            setNaveVisible(false);
            onSeFue();
          }}
        >
          <Nave escala={ESCALA} />
        </motion.div>
      )}
      <motion.div
        className="pointer-events-none absolute z-10"
        style={{
          left: ESTRELLA / 2 - 14,
          top: ESTRELLA / 2 - CAIDA,
          width: 28,
          height: CAIDA,
          clipPath: 'polygon(35% 0, 65% 0, 100% 100%, 0 100%)',
          background: 'linear-gradient(to bottom, rgb(var(--c-gold-fill) / 0.55), rgb(var(--c-gold-fill) / 0))',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ delay: SUELTA - 0.2, duration: DURACION_CAIDA + 0.5, times: [0, 0.15, 0.8, 1] }}
      />
      {estrellaVisible && (
        <motion.div
          className="pointer-events-none absolute z-10"
          style={{ left: 0, top: 0 }}
          initial={{ y: -CAIDA, opacity: 0, scale: 0.4, rotate: 0 }}
          animate={{ y: 0, opacity: 1, scale: [0.4, 1.25, 1], rotate: 360 }}
          transition={{ delay: SUELTA, duration: DURACION_CAIDA, ease: 'easeIn' }}
          onAnimationComplete={() => {
            setEstrellaVisible(false);
            onEntregada();
          }}
        >
          <Estrella size={ESTRELLA} />
        </motion.div>
      )}
    </>
  );
}

export default function EntregaEstrella({ antes, despues }) {
  const reducir = useReducedMotion();
  const [entregada, setEntregada] = useState(Boolean(reducir));
  // Al irse la nave, el espacio donde voló se cierra.
  const [seFue, setSeFue] = useState(Boolean(reducir));
  const datos = entregada ? despues : antes;

  return (
    <motion.div
      className="flex flex-col items-center gap-3 text-center"
      initial={{ paddingTop: reducir ? 0 : ARRIBA - 20 }}
      animate={{ paddingTop: seFue ? 0 : ARRIBA - 20 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <motion.div
        className="relative"
        animate={entregada && !reducir ? { scale: [1, 1.12, 1] } : undefined}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <ContadorEstrellas
          {...datos}
          sobreEstrella={seFue ? null : <Llegada onEntregada={() => setEntregada(true)} onSeFue={() => setSeFue(true)} />}
        />
        {entregada && !reducir && (
          <motion.span
            aria-hidden="true"
            className="font-display tabular-nums absolute -top-3 right-3"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -34, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.3 }}
            style={{ fontWeight: 800, fontSize: 22, color: 'rgb(var(--c-gold-fill))' }}
          >
            +1
          </motion.span>
        )}
      </motion.div>
      <p
        role="status"
        className="m-0 min-h-[2rem] font-display font-extrabold text-2xl"
        style={{ color: 'rgb(var(--c-ink))', opacity: entregada ? 1 : 0, transition: 'opacity 0.3s' }}
      >
        {entregada ? '¡Ganaste una estrella!' : ''}
      </p>
    </motion.div>
  );
}
