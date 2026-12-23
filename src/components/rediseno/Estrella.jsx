import { useId } from 'react';

// La estrella significa una sola cosa: un quiz o simulador terminado (#57).
// No se usa como adorno en ningún otro lugar. Es dorada, con contorno y
// facetas, del mismo estilo que el ovni y el cohete que la traen. `llena={false}` la dibuja apagada.
const PUNTAS = 5;
const CENTRO = 50;

function vertice(i) {
  const radio = i % 2 === 0 ? 41 : 20;
  const angulo = -Math.PI / 2 + (i * Math.PI) / PUNTAS;
  return `${(CENTRO + radio * Math.cos(angulo)).toFixed(2)} ${(53 + radio * Math.sin(angulo)).toFixed(2)}`;
}

const VERTICES = Array.from({ length: PUNTAS * 2 }, (_, i) => vertice(i));
const CONTORNO = `M${VERTICES.join(' L')} Z`;
// Media punta de cada lado en sombra: así se lee el volumen aun en chico.
const SOMBRAS = Array.from({ length: PUNTAS }, (_, i) => {
  const punta = i * 2;
  return `M${CENTRO} 53 L${VERTICES[punta]} L${VERTICES[punta + 1]} Z`;
}).join(' ');

export default function Estrella({ size = 20, llena = true, style }) {
  const metal = useId();
  const relleno = llena ? `url(#${metal})` : 'rgb(var(--c-ink) / 0.18)';

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ display: 'block', flexShrink: 0, ...style }}>
      <defs>
        <linearGradient id={metal} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="rgb(255 240 194)" />
          <stop offset="0.4" stopColor="rgb(228 193 104)" />
          <stop offset="1" stopColor="rgb(var(--c-gold-fill))" />
        </linearGradient>
      </defs>
      {llena && <path d={CONTORNO} fill="rgb(122 86 10)" stroke="rgb(122 86 10)" strokeWidth="17" strokeLinejoin="round" />}
      <path d={CONTORNO} fill={relleno} stroke={relleno} strokeWidth="9" strokeLinejoin="round" />
      {llena && (
        <>
          <path d={SOMBRAS} fill="rgb(122 86 10)" fillOpacity="0.34" />
          <path d="M31 40 L43 38 L48 27" fill="none" stroke="rgb(255 255 255)" strokeOpacity="0.75" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}
