import cerebro from '../../../assets/marca/cerebro.png';

// Cohete de Centum Astra: cápsula blanca de punta redonda con los colores del
// logo. Es un dibujo propio, de estilo caricatura: contorno grueso y sombra en
// dos tonos. El pie de las toberas queda en y=474 (ver PIE_COHETE).
export const ALTO_COHETE = 560;
export const ANCHO_COHETE = 240;
export const PIE_COHETE = 474;

const TRAZO = '#0c1829';
const CASCO = '#fbfaf5';
const SOMBRA = '#c3cfde';
const METAL = '#5c6b82';
const AZUL = '#2f5c9e'; // franjas y aletas: se distingue del cielo y del espacio
const DORADO = '#d9b457';
const VIDRIO = '#3f74b5';
const SILUETA = 'M120 18 C107 18 99 26 93 42 C78 82 70 126 70 168 V432 L82 452 H158 L170 432 V168 C170 126 162 82 147 42 C141 26 133 18 120 18 Z';
const BORDE = { stroke: TRAZO, strokeWidth: 4, strokeLinejoin: 'round', strokeLinecap: 'round' };

// Propulsor lateral con su aleta y su fuego: se desprende entero.
function Propulsor({ lado }) {
  return (
    <g data-parte={lado} style={{ transformBox: 'view-box', transformOrigin: `${lado === 'derecho' ? ANCHO_COHETE - 60 : 60}px 360px` }}>
      <g transform={lado === 'derecho' ? `translate(${ANCHO_COHETE} 0) scale(-1 1)` : undefined}>
        <g data-parte={`fuego-${lado}`} style={{ transformOrigin: '60px 458px', transform: 'scaleY(0)' }}>
          <path d="M44 456 C42 520 52 570 60 640 C68 570 78 520 76 456 Z" fill="#f0913a" />
          <path d="M51 456 C50 505 55 540 60 585 C65 540 70 505 69 456 Z" fill="#ffd36b" />
        </g>
        <path d="M46 386 C30 402 16 426 14 462 C24 456 34 452 46 450 Z" fill={AZUL} {...BORDE} />
        <path d="M50 438 H70 L76 462 H44 Z" fill={METAL} {...BORDE} />
        <path d="M43 442 V296 C43 272 51 258 60 258 C69 258 77 272 77 296 V442 Z" fill={CASCO} />
        <path d="M66 262 C73 268 77 280 77 296 V442 H66 Z" fill={SOMBRA} />
        <path d="M43 306 H77 V322 H43 Z" fill={AZUL} />
        <path d="M43 442 V296 C43 272 51 258 60 258 C69 258 77 272 77 296 V442 Z" fill="none" {...BORDE} />
      </g>
    </g>
  );
}

/** Las piezas con `data-parte` son las que DespegueCohete mueve en cada cuadro. */
export default function Cohete(props) {
  return (
    <svg viewBox={`0 0 ${ANCHO_COHETE} ${ALTO_COHETE}`} aria-hidden="true" {...props}>
      <defs>
        <clipPath id="cohete-silueta">
          <path d={SILUETA} />
        </clipPath>
      </defs>

      <g data-parte="fuego" style={{ transformOrigin: `120px ${PIE_COHETE - 12}px`, transform: 'scaleY(0)' }}>
        <path d="M80 466 C72 560 102 650 120 764 C138 650 168 560 160 466 Z" fill="#f0913a" />
        <path d="M92 466 C88 540 108 600 120 680 C132 600 152 540 148 466 Z" fill="#ffd36b" />
        <path d="M104 466 C103 510 113 545 120 592 C127 545 137 510 136 466 Z" fill="#fffaf0" />
      </g>
      <Propulsor lado="izquierdo" />
      <Propulsor lado="derecho" />

      <path d="M88 446 H152 L164 474 H76 Z" fill={METAL} {...BORDE} />
      <g clipPath="url(#cohete-silueta)">
        <rect x="66" y="10" width="108" height="446" fill={CASCO} />
        <path d="M134 10 C150 70 148 130 148 200 V456 H176 V10 Z" fill={SOMBRA} />
        <path d="M66 46 C100 55 140 55 174 46" fill="none" stroke={TRAZO} strokeWidth="3" />
        <path d="M66 160 H174 V174 H66 Z" fill={AZUL} />
        <path d="M66 174 H174 V180 H66 Z" fill={DORADO} />
        <path d="M66 318 H174 V326 H66 Z" fill={DORADO} />
        <path d="M66 326 H174 V366 H66 Z" fill={AZUL} />
      </g>
      <path d={SILUETA} fill="none" {...BORDE} />

      <g fill={VIDRIO} {...BORDE} strokeWidth="3.5">
        <rect x="104" y="80" width="32" height="44" rx="15" />
        <path d="M85 92 C88 85 94 86 94 94 L92 118 C91 125 81 125 81 117 Z" />
        <path d="M155 92 C152 85 146 86 146 94 L148 118 C149 125 159 125 159 117 Z" />
      </g>
      <path d="M112 101 C112 93 115 89 121 88.5" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />

      <image href={cerebro} x="88" y="190" width="64" height="54" />
      <g fill={TRAZO} fontFamily='"EB Garamond", serif' fontWeight="500" textAnchor="middle" letterSpacing="1.2" stroke={TRAZO} strokeWidth="0.5">
        <text x="120.6" y="267" fontSize="18">CENTUM</text>
        <text x="120.6" y="287" fontSize="18">ASTRA</text>
      </g>
    </svg>
  );
}
