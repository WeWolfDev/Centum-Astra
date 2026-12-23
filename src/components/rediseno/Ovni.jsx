// Ovni que trae la estrella al terminar un quiz. Mismo estilo que el cohete:
// contorno marcado, casco claro y los colores del logo. El rayo sale de y=72.
export const ANCHO_OVNI = 160;
export const ALTO_OVNI = 80;

const TRAZO = '#0c1829';
const LUCES = [[30, 47], [54, 53], [80, 55], [106, 53], [130, 47]];

export default function Ovni(props) {
  return (
    <svg viewBox={`0 0 ${ANCHO_OVNI} ${ALTO_OVNI}`} aria-hidden="true" {...props}>
      <g stroke={TRAZO} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
        <path d="M62 60 H98 L92 73 H68 Z" fill="#6f7f97" />
        <path d="M46 36 C46 14 60 4 80 4 C100 4 114 14 114 36 Z" fill="#9cc3ee" />
        <path d="M4 44 C4 34 38 28 80 28 C122 28 156 34 156 44 C156 56 122 66 80 66 C38 66 4 56 4 44 Z" fill="#fbfaf5" />
      </g>
      <path d="M6 47 C10 57 42 64.5 80 64.5 C118 64.5 150 57 154 47 C142 53 114 57 80 57 C46 57 18 53 6 47 Z" fill="#c3cfde" />
      <path d="M10 39 C24 33 50 30 80 30 C110 30 136 33 150 39 C136 44 110 46 80 46 C50 46 24 44 10 39 Z" fill="#2f5c9e" />
      <path d="M58 22 C61 15 67 11 74 10" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" />
      {LUCES.map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.2" fill="#ffd36b" stroke={TRAZO} strokeWidth="2.2" />)}
    </svg>
  );
}
