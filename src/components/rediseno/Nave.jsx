import { motion, useReducedMotion } from 'framer-motion';

// Nave espacial pixel art (platillo), en el mismo estilo que la `Estrella`.
// Entrega la estrella que el alumno gana al terminar un quiz (EntregaEstrella).
// "o" es el contorno, "W" la cúpula, "+" su brillo, "H" el casco, "L" las
// luces, "R" la panza y "G" el emisor del rayo.
const DIBUJO = [
  '..........oooo..........',
  '........ooWWWWoo........',
  '.......oW+WWWWWWo.......',
  '.......oWWWWWWWWo.......',
  '....ooooHHHHHHHHoooo....',
  '..ooHHHHHHHHHHHHHHHHoo..',
  '.oHHLHHHLHHHHHHLHHHLHHo.',
  'oHHHHHHHHHHHHHHHHHHHHHHo',
  '.ooRRRRRRRRRRRRRRRRRRoo.',
  '...oooRRRRRRRRRRRRooo...',
  '.......ooooGGoooo.......',
];

const COLORES = {
  o: 'rgb(30 41 59)',
  W: 'rgb(125 211 252)',
  '+': 'rgb(240 249 255)',
  H: 'rgb(203 213 225)',
  L: 'rgb(var(--c-gold-fill))',
  R: 'rgb(100 116 139)',
  G: 'rgb(var(--c-gold-fill))',
};

export const ANCHO_NAVE = DIBUJO[0].length;
export const ALTO_NAVE = DIBUJO.length;

const pixeles = filtro => DIBUJO.flatMap((fila, y) =>
  [...fila].map((celda, x) => ({ x, y, celda })).filter(p => p.celda !== '.' && filtro(p.celda)),
);
const CUERPO = pixeles(c => c !== 'L' && c !== 'G');
const LUCES = pixeles(c => c === 'L');
const EMISOR = pixeles(c => c === 'G');

const pintar = ({ x, y, celda }) => (
  <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={COLORES[celda]} />
);

export default function Nave({ escala = 4, style }) {
  const reducir = useReducedMotion();
  const parpadeo = reducir ? undefined : { opacity: [1, 0.35, 1] };
  return (
    <svg
      width={ANCHO_NAVE * escala}
      height={ALTO_NAVE * escala}
      viewBox={`0 0 ${ANCHO_NAVE} ${ALTO_NAVE}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible', ...style }}
    >
      {CUERPO.map(pintar)}
      <motion.g animate={parpadeo} transition={{ duration: 0.9, repeat: Infinity }}>
        {LUCES.map(pintar)}
      </motion.g>
      <motion.g animate={parpadeo} transition={{ duration: 0.4, repeat: Infinity }}>
        {EMISOR.map(pintar)}
      </motion.g>
    </svg>
  );
}
