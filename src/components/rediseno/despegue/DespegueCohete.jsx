import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import useSonido from '../../../hooks/useSonido';
import BotonSonido from '../BotonSonido';
import Estrella from '../Estrella';
import Cohete, { ALTO_COHETE, ANCHO_COHETE, PIE_COHETE } from './Cohete';
import { crearHumo } from './humo';
import { programarDespegue } from './sonido';
import { APERTURA, ASCENSO, CIERRE, CUENTA, ESTRELLA, FIN, IGNICION, SEPARACION } from './tiempos';
import { SUELO, escenaEn, limitar } from './vuelo';

// Despegue a pantalla completa al ganar una estrella: 3, 2, 1, el cohete de
// Centum Astra sube, suelta los propulsores, llega al espacio con la Tierra
// abajo y ahí aparece la estrella. El recuadro del resultado (`medirOrigen`)
// crece hasta volverse el cielo y al final se encoge de regreso. Un solo ciclo
// mueve todo con `transform`, sin pasar por React en cada cuadro. Se puede
// saltar con el botón o con Escape. No se monta con "reducir movimiento".
const PUNTOS = Array.from({ length: 110 }, (_, i) => ({
  x: (i * 61.8) % 100,
  y: (i * 37.7) % 100,
  lado: 1 + (i % 3),
}));

// Nubes que el cohete deja atrás: izquierda en %, altura en pantallas y ancho en vw.
const NUBES = [
  { x: 2, y: -0.2, ancho: 44 },
  { x: 60, y: -0.5, ancho: 50 },
  { x: -10, y: -0.85, ancho: 56 },
  { x: 56, y: -1.2, ancho: 52 },
];

// Nubes de la Tierra: manchas chatas que siguen su curva.
const NUBOSIDAD = Array.from({ length: 46 }, (_, i) => {
  const angulo = -Math.PI / 2 + (((i * 0.618) % 1) - 0.5) * 0.95;
  const radio = 1070 - ((i * 0.377) % 1) * 230;
  return {
    x: 500 + radio * Math.cos(angulo),
    y: 1300 + radio * Math.sin(angulo),
    giro: (angulo * 180) / Math.PI + 90,
    ancho: 26 + ((i * 53) % 60),
    alto: 3 + ((i * 7) % 6),
    alfa: 0.16 + ((i * 11) % 5) * 0.06,
  };
});

const PANTALLA = 'inset(0px 0px 0px 0px round 0px)';

/** Recorte de la pantalla que deja ver solo el recuadro de origen. */
function recorte(caja) {
  if (!caja) return 'inset(50% 50% 50% 50% round 16px)';
  const { top, left, right, bottom } = caja;
  return `inset(${top}px ${window.innerWidth - right}px ${window.innerHeight - bottom}px ${left}px round 16px)`;
}

function textoEn(t) {
  if (t < 0) return '';
  if (t < IGNICION) return String(3 - Math.floor(t / CUENTA));
  if (t < ASCENSO + 1.3) return '¡Despegue!';
  return t < ESTRELLA ? '' : 'estrella';
}

// Torre de servicio detrás del cohete, para que se note su tamaño.
function Torre() {
  const pisos = [0, 1, 2, 3, 4, 5, 6];
  return (
    <svg viewBox="0 0 120 420" className="absolute" style={{ left: 'calc(50% + min(13vh, 128px))', bottom: `${(1 - SUELO) * 100}%`, height: 'min(50vh, 485px)' }}>
      <g fill="none" stroke="#5d6b80" strokeWidth="4">
        <path d="M30 420 V10 M90 420 V10 M60 10 V-24" />
        {pisos.map(i => <path key={i} d={`M30 ${20 + i * 57} H90 M30 ${77 + i * 57} L90 ${20 + i * 57} M30 ${20 + i * 57} L90 ${77 + i * 57}`} strokeWidth="2.5" />)}
      </g>
      <path d="M0 62 H34 V74 H0 Z M0 214 H34 V226 H0 Z" fill="#5d6b80" />
    </svg>
  );
}

const BOTON =
  'inline-flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-4 rounded-[10px] border border-white/40 ' +
  'bg-space-void text-white text-[15px] font-semibold cursor-pointer ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-fill';

export default function DespegueCohete({ medirOrigen, onFin }) {
  const [texto, setTexto] = useState('');
  const [origen, setOrigen] = useState(() => recorte(medirOrigen?.()));
  const [cerrando, setCerrando] = useState(false);
  const { activo: conSonido, alternar: alternarSonido, detener: detenerSonido } = useSonido(programarDespegue, APERTURA);
  const escena = useRef(null);
  const cielo = useRef(null);
  const tierra = useRef(null);
  const planeta = useRef(null);
  const cohete = useRef(null);
  const nubes = useRef(null);
  const lienzo = useRef(null);
  const cerrar = useCallback(() => {
    detenerSonido();
    // La página pudo moverse mientras tanto: se mide otra vez.
    setOrigen(recorte(medirOrigen?.()));
    setCerrando(true);
  }, [medirOrigen, detenerSonido]);

  useEffect(() => {
    const canvas = lienzo.current;
    const parte = nombre => cohete.current.querySelector(`[data-parte="${nombre}"]`);
    const [fuego, izquierdo, derecho, fuegoIzquierdo, fuegoDerecho] =
      ['fuego', 'izquierdo', 'derecho', 'fuego-izquierdo', 'fuego-derecho'].map(parte);
    const humo = crearHumo(canvas);
    const escala = Math.min(window.devicePixelRatio || 1, 1.5);
    const inicio = performance.now() + APERTURA * 1000;
    let previo = performance.now();
    let camaraPrevia = 0;
    let pedido = 0;
    let separado = false;

    function cuadro(ahora) {
      // Al desmontar, React suelta las refs antes de limpiar este efecto: puede
      // colarse un cuadro sin escena.
      if (!escena.current) return;
      const t = (ahora - inicio) / 1000;
      if (t >= FIN) {
        cerrar();
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (ahora - previo) / 1000));
      previo = ahora;

      const ancho = window.innerWidth;
      const alto = window.innerHeight;
      if (canvas.width !== Math.round(ancho * escala) || canvas.height !== Math.round(alto * escala)) {
        canvas.width = Math.round(ancho * escala);
        canvas.height = Math.round(alto * escala);
      }

      const e = escenaEn(Math.max(0, t));
      const altoCohete = Math.min(alto * 0.66, 640) * e.tam;
      const pie = alto * e.pie;
      const sacude = () => (Math.random() - 0.5) * e.temblor * 6;
      const llama = 0.6 + 0.4 * limitar((t - ASCENSO) / 1.5) + Math.random() * 0.14;

      escena.current.style.transform = `translate3d(${sacude()}px, ${sacude()}px, 0) scale(1.02)`;
      // El último 4 % queda para que las estrellas sigan bajando en el espacio.
      cielo.current.style.transform = `translate3d(0, ${-75 + 71 * e.cielo + 4 * limitar((t - SEPARACION) / (FIN - SEPARACION))}%, 0)`;
      tierra.current.style.transform = `translate3d(0, ${e.camara * alto}px, 0)`;
      nubes.current.style.opacity = limitar(1.15 - e.cielo * 1.7);
      planeta.current.style.transform = `translate3d(-50%, ${16 + (1 - e.tierra) * 184}%, 0)`;
      cohete.current.style.transform = `translate3d(-50%, ${pie - (PIE_COHETE / ALTO_COHETE) * altoCohete}px, 0) scale(${e.tam}) rotate(${e.giro}deg)`;

      fuego.style.transform = `scaleY(${e.empuje * llama * (e.propulsor ? 0.75 : 1)})`;
      fuegoIzquierdo.style.transform = `scaleY(${e.propulsor ? 0 : e.empuje * llama})`;
      fuegoDerecho.style.transform = fuegoIzquierdo.style.transform;
      if (e.propulsor) {
        const { x, y, giro, visible } = e.propulsor;
        izquierdo.style.visibility = visible ? 'visible' : 'hidden';
        derecho.style.visibility = izquierdo.style.visibility;
        izquierdo.style.transform = `translate(${-x}px, ${y}px) rotate(${-giro}deg)`;
        derecho.style.transform = `translate(${x}px, ${y}px) rotate(${giro}deg)`;
        if (!separado) {
          separado = true;
          humo.estallar(26, ancho / 2 - altoCohete * 0.11, pie - altoCohete * 0.24, altoCohete);
          humo.estallar(26, ancho / 2 + altoCohete * 0.11, pie - altoCohete * 0.24, altoCohete);
        }
      }

      if (t < IGNICION) {
        if (Math.random() < dt * 14) humo.soltar(1, ancho / 2, pie, altoCohete * 0.5, true);
      } else if (!e.propulsor) {
        const enPlataforma = e.camara < 0.3;
        humo.soltar(Math.ceil(dt * (enPlataforma ? 200 : 80)), ancho / 2, enPlataforma ? alto * (SUELO + e.camara) : pie + altoCohete * 0.16, altoCohete, enPlataforma);
      }
      humo.dibujar(dt, e.propulsor ? 0 : (e.camara - camaraPrevia) * alto * 0.55, ancho, alto, escala);
      camaraPrevia = e.camara;

      setTexto(textoEn(t));
      pedido = requestAnimationFrame(cuadro);
    }

    pedido = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(pedido);
  }, [cerrar]);

  useEffect(() => {
    const alTeclear = e => {
      if (e.key === 'Escape') cerrar();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [cerrar]);

  const enEspacio = texto === 'estrella';

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Despegue del cohete"
      className="fixed inset-0 overflow-hidden"
      style={{ zIndex: 300, background: '#2f4f7c' }}
      initial={{ clipPath: origen }}
      animate={{ clipPath: cerrando ? origen : PANTALLA }}
      transition={cerrando ? { duration: CIERRE, ease: [0.65, 0, 0.35, 1] } : { duration: APERTURA, ease: [0.65, 0, 0.35, 1] }}
      onAnimationComplete={() => {
        if (cerrando) onFin();
      }}
    >
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: cerrando ? 0 : 1 }}
        transition={cerrando ? { duration: CIERRE * 0.6 } : { delay: APERTURA * 0.35, duration: APERTURA * 0.6 }}
      >
        <div ref={escena} aria-hidden="true" className="absolute inset-0" data-testid="despegue">
          <div
            ref={cielo}
            className="absolute inset-x-0 top-0"
            style={{
              height: '400%',
              transform: 'translate3d(0, -75%, 0)',
              willChange: 'transform',
              background: 'linear-gradient(to bottom, #0c1829 0%, #0c1829 38%, #234a86 62%, #8fb0d8 80%, #dfe8f0 92%, #faf8f3 100%)',
            }}
          >
            <div className="absolute inset-x-0 top-0" style={{ height: '34%' }}>
              {PUNTOS.map(p => (
                <span key={`${p.x}-${p.y}`} className="absolute rounded-full" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.lado, height: p.lado, background: '#ffffff', opacity: 0.35 + p.lado * 0.2 }} />
              ))}
            </div>
          </div>

          <div ref={tierra} className="absolute inset-0" style={{ willChange: 'transform' }}>
            <Torre />
            <div ref={nubes} className="absolute inset-0">
              {NUBES.map(n => (
                <div key={n.y} className="absolute" style={{ left: `${n.x}%`, top: `${n.y * 100}%`, width: `${n.ancho}vw`, height: '24vh', background: 'radial-gradient(ellipse 30% 40% at 34% 56%, rgb(255 255 255 / 0.9), rgb(255 255 255 / 0) 100%), radial-gradient(ellipse 34% 34% at 62% 62%, rgb(255 255 255 / 0.85), rgb(255 255 255 / 0) 100%)' }} />
              ))}
            </div>
            <div className="absolute inset-x-0" style={{ top: `${SUELO * 100 + 2}%`, height: '60%', background: '#c9b98f' }} />
            <div className="absolute" style={{ left: '50%', top: `${SUELO * 100}%`, width: 'min(78vw, 520px)', height: '4.5%', transform: 'translateX(-50%)', background: '#0c1829', borderTop: '4px solid #c9a44c', borderRadius: '6px 6px 0 0' }} />
          </div>

          <svg ref={planeta} viewBox="0 0 1000 400" className="absolute bottom-0 left-1/2" style={{ width: 'max(130vw, 900px)', transform: 'translate3d(-50%, 200%, 0)', willChange: 'transform', overflow: 'visible' }}>
            <defs>
              <radialGradient id="despegue-aire" gradientUnits="userSpaceOnUse" cx="500" cy="1300" r="1250">
                <stop offset="0.86" stopColor="#7fb0ea" stopOpacity="0.75" />
                <stop offset="1" stopColor="#7fb0ea" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="despegue-mar" gradientUnits="userSpaceOnUse" cx="440" cy="1200" r="1120">
                <stop offset="0.7" stopColor="#1c3a66" />
                <stop offset="0.93" stopColor="#3f74b5" />
                <stop offset="1" stopColor="#a9cdf0" />
              </radialGradient>
              <clipPath id="despegue-disco"><circle cx="500" cy="1300" r="1080" /></clipPath>
            </defs>
            <circle cx="500" cy="1300" r="1250" fill="url(#despegue-aire)" />
            <circle cx="500" cy="1300" r="1080" fill="url(#despegue-mar)" />
            <g clipPath="url(#despegue-disco)">
              <path d="M120 372 C150 336 196 338 224 318 C262 292 306 306 330 322 C352 316 372 330 366 350 C392 366 372 388 346 392 C330 412 300 420 270 470 L90 470 Z M628 268 C654 246 690 258 712 252 C742 250 758 272 786 280 C818 284 836 306 862 322 C890 338 884 372 902 392 L880 470 L742 470 C732 430 700 420 704 386 C676 372 690 340 662 326 C632 316 612 290 628 268 Z" fill="#7d9a72" fillOpacity="0.6" />
              {NUBOSIDAD.map(n => (
                <ellipse key={`${n.x}-${n.y}`} rx={n.ancho} ry={n.alto} fill="#ffffff" fillOpacity={n.alfa} transform={`translate(${n.x} ${n.y}) rotate(${n.giro})`} />
              ))}
            </g>
          </svg>

          <canvas ref={lienzo} className="absolute inset-0 w-full h-full" />

          <div ref={cohete} className="absolute top-0 left-1/2" style={{ height: 'min(66vh, 640px)', aspectRatio: `${ANCHO_COHETE} / ${ALTO_COHETE}`, transformOrigin: '50% 0', willChange: 'transform' }}>
            <Cohete style={{ display: 'block', width: '100%', height: '100%', overflow: 'visible' }} />
          </div>

          {texto && !enEspacio && (
            <p
              key={texto}
              className={`despegue-texto ${texto.length > 1 ? 'despegue-texto-largo' : ''} m-0 absolute font-display font-extrabold tabular-nums`}
            >
              {texto}
            </p>
          )}

          {enEspacio && (
            <div className="despegue-estrella absolute inset-0 flex flex-col items-center justify-center gap-6 text-center px-6">
              <div className="relative">
                <div className="absolute inset-[-70%] rounded-full" style={{ background: 'radial-gradient(circle, rgb(255 226 150 / 0.4), rgb(255 226 150 / 0) 65%)' }} />
                <Estrella size={170} style={{ position: 'relative' }} />
              </div>
              <p className="m-0 font-display font-extrabold" style={{ fontSize: 'clamp(32px, 6vw, 60px)', lineHeight: 1.05, color: '#ffffff' }}>
                ¡Ganaste una estrella!
              </p>
            </div>
          )}
        </div>

        <div className="absolute top-4 right-4 flex gap-2" data-theme="dark">
          <BotonSonido activo={conSonido} onAlternar={alternarSonido} className={BOTON} />
          <button type="button" autoFocus onClick={cerrar} className={BOTON}>
            Saltar
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
