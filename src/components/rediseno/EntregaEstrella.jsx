import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import useSonido from '../../hooks/useSonido';
import BotonSonido from './BotonSonido';
import ContadorEstrellas from './ContadorEstrellas';
import Estrella from './Estrella';
import Ovni, { ALTO_OVNI, ANCHO_OVNI } from './Ovni';
import { CAE, DURACION, LLEGA, SE_VA, SUELTA, programarOvni } from './guionOvni';

// Primero se lee el resultado; la estrella llega unos segundos después.
const ESPERA_OVNI = 1.2;
const ESPERA_COHETE = 3;

// El ovni vuela en un espacio que se abre sobre el contador.
const OVNI_ANCHO = 116;
const OVNI_ALTO = (OVNI_ANCHO * ALTO_OVNI) / ANCHO_OVNI;
const ESTRELLA = 34; // tamaño de la estrella del contador
const ARRIBA = 158; // del techo del ovni al centro de la estrella
const CAIDA = ARRIBA - OVNI_ALTO;

const VUELO = {
  delay: ESPERA_OVNI,
  duration: DURACION,
  times: [0, LLEGA / DURACION, 0.42, 0.62, SE_VA / DURACION, 1],
  ease: 'easeInOut',
};
const INICIO_CAIDA = ESPERA_OVNI + SUELTA;
const DURACION_CAIDA = CAE - SUELTA;

// Si el despegue no se puede descargar, se omite y la estrella se entrega igual.
function SinDespegue({ onFin }) {
  useEffect(() => {
    onFin();
  }, [onFin]);
  return null;
}

// Aparte del paquete principal: solo se descarga cuando toca cohete.
const descargarDespegue = () => import('./despegue/DespegueCohete').catch(() => ({ default: SinDespegue }));
const DespegueCohete = lazy(descargarDespegue);

function LlegadaOvni({ onEntregada, onSeFue }) {
  const [cayo, setCayo] = useState(false);

  return (
    <>
      <motion.span
        data-testid="ovni-entrega"
        className="pointer-events-none absolute z-20 block"
        style={{ left: ESTRELLA / 2 - OVNI_ANCHO / 2, top: ESTRELLA / 2 - ARRIBA, width: OVNI_ANCHO }}
        initial={{ x: -260, y: -30, rotate: 12, opacity: 0 }}
        animate={{
          x: [-260, 0, 0, 0, 0, 300],
          y: [-30, 0, 6, 0, 0, -70],
          rotate: [12, -4, 2, -2, 0, 14],
          opacity: [0, 1, 1, 1, 1, 0],
        }}
        transition={VUELO}
        onAnimationComplete={onSeFue}
      >
        <Ovni style={{ display: 'block', width: '100%' }} />
      </motion.span>
      <motion.span
        className="pointer-events-none absolute z-10 block"
        style={{
          left: ESTRELLA / 2 - 24,
          top: ESTRELLA / 2 - CAIDA - 6,
          width: 48,
          height: CAIDA + 10,
          clipPath: 'polygon(32% 0, 68% 0, 100% 100%, 0 100%)',
          background: 'rgb(255 211 107 / 0.45)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ delay: INICIO_CAIDA - 0.2, duration: DURACION_CAIDA + 0.5, times: [0, 0.15, 0.8, 1] }}
      />
      {!cayo && (
        <motion.span
          className="pointer-events-none absolute z-10 block"
          style={{ left: 0, top: 0 }}
          initial={{ y: -CAIDA, opacity: 0, scale: 0.4, rotate: 0 }}
          animate={{ y: 0, opacity: 1, scale: [0.4, 1.25, 1], rotate: 360 }}
          transition={{ delay: INICIO_CAIDA, duration: DURACION_CAIDA, ease: 'easeIn' }}
          onAnimationComplete={() => {
            setCayo(true);
            onEntregada();
          }}
        >
          <Estrella size={ESTRELLA} />
        </motion.span>
      )}
    </>
  );
}

// Al terminar, el contador pasa de `antes` a `despues` cuando llega la estrella.
// La trae el ovni, sin tapar el resultado, o el cohete a pantalla completa: el
// recuadro marcado con `data-origen-despegue` crece hasta volverse el cielo. Con
// "reducir movimiento" se muestra directo el contador nuevo.
export default function EntregaEstrella({ antes, despues, medio = 'ovni' }) {
  const reducir = useReducedMotion();
  const conCohete = medio === 'cohete';
  const [entregada, setEntregada] = useState(Boolean(reducir));
  const [enVuelo, setEnVuelo] = useState(false);
  const [seFue, setSeFue] = useState(Boolean(reducir) || conCohete);
  const raiz = useRef(null);
  // El cohete trae su propio sonido; aquí solo se puede silenciar desde antes.
  const sonido = useSonido(conCohete || reducir ? null : programarOvni, ESPERA_OVNI);
  const llegando = conCohete ? !entregada : !seFue;

  useEffect(() => {
    if (!conCohete || reducir) return undefined;
    // Se adelanta la descarga; descargarDespegue ya resuelve sus propios errores.
    void descargarDespegue();
    const espera = setTimeout(() => setEnVuelo(true), ESPERA_COHETE * 1000);
    return () => clearTimeout(espera);
  }, [conCohete, reducir]);

  const medirOrigen = useCallback(
    () => raiz.current?.closest('[data-origen-despegue]')?.getBoundingClientRect() ?? null,
    [],
  );
  const terminarVuelo = useCallback(() => {
    setEnVuelo(false);
    setEntregada(true);
  }, []);

  return (
    <motion.div
      ref={raiz}
      className="flex flex-col items-center gap-3 text-center min-w-0 max-w-full"
      initial={false}
      animate={{ paddingTop: seFue ? 0 : ARRIBA - 30 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      {enVuelo && (
        <Suspense fallback={null}>
          <DespegueCohete medirOrigen={medirOrigen} onFin={terminarVuelo} />
        </Suspense>
      )}
      <motion.div
        className="relative max-w-full"
        animate={entregada && !reducir ? { scale: [1, 1.08, 1] } : undefined}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <ContadorEstrellas
          {...(entregada ? despues : antes)}
          sobreEstrella={seFue ? null : <LlegadaOvni onEntregada={() => setEntregada(true)} onSeFue={() => {
            setSeFue(true);
            sonido.detener();
          }} />}
        />
        {entregada && !reducir && (
          <motion.span
            aria-hidden="true"
            className="font-display tabular-nums absolute -top-3 right-3"
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -34, opacity: [0, 1, 1, 0] }}
            transition={{ duration: 1.3 }}
            style={{ fontWeight: 800, fontSize: 22, color: 'rgb(var(--c-gold-bright))' }}
          >
            +1
          </motion.span>
        )}
      </motion.div>
      <div className="flex items-center justify-center gap-3 min-h-[44px]">
        <p role="status" className="m-0 font-display font-extrabold text-2xl" style={{ color: 'rgb(var(--c-ink))' }}>
          {entregada && '¡Ganaste una estrella!'}
          {!entregada && conCohete && 'Tu cohete está por despegar…'}
        </p>
        {llegando && !reducir && (
          <BotonSonido
            activo={sonido.activo}
            onAlternar={sonido.alternar}
            className="shrink-0 grid place-items-center w-11 h-11 rounded-[10px] border border-white/40 bg-transparent text-white cursor-pointer hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
          />
        )}
      </div>
    </motion.div>
  );
}
