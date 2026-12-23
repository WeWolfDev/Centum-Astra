// Humo del despegue en un <canvas>. Cada bocanada usa una de dos manchas
// suaves (luz y sombra) dibujadas una sola vez, con un máximo de partículas para que el
// costo por cuadro sea fijo.
const MAXIMO = 380;
const LADO = 128;

const LUZ = ['255, 254, 250', '240, 240, 240'];
const SOMBRA = ['196, 204, 216', '176, 186, 202'];

function crearMancha([centro, orilla]) {
  const mancha = document.createElement('canvas');
  mancha.width = LADO;
  mancha.height = LADO;
  const ctx = mancha.getContext('2d');
  const degradado = ctx.createRadialGradient(LADO / 2, LADO / 2, 0, LADO / 2, LADO / 2, LADO / 2);
  degradado.addColorStop(0, `rgba(${centro}, 0.95)`);
  degradado.addColorStop(0.62, `rgba(${orilla}, 0.72)`);
  degradado.addColorStop(1, `rgba(${orilla}, 0)`);
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, LADO, LADO);
  return mancha;
}

const azar = (min, max) => min + Math.random() * (max - min);

export function crearHumo(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { soltar() {}, estallar() {}, dibujar() {} };
  const manchas = [crearMancha(LUZ), crearMancha(SOMBRA)];
  let particulas = [];

  return {
    /** Agrega bocanadas en (x, y). `suelo`: se abren hacia los lados. */
    soltar(cuantas, x, y, tam, suelo) {
      const nuevas = Array.from({ length: Math.min(cuantas, MAXIMO - particulas.length) }, () => {
        const lado = Math.random() < 0.5 ? -1 : 1;
        return {
          x: x + azar(-0.12, 0.12) * tam,
          y: y + azar(-0.04, 0.04) * tam,
          vx: suelo ? lado * azar(0.25, 1.5) * tam : azar(-0.14, 0.14) * tam,
          vy: suelo ? azar(-0.28, 0.04) * tam : azar(0.35, 0.8) * tam,
          mancha: Math.random() < 0.4 ? 1 : 0,
          radio: azar(0.07, 0.14) * tam,
          crece: azar(0.16, 0.34) * tam,
          edad: 0,
          vida: suelo ? azar(1.6, 2.8) : azar(0.4, 0.8),
        };
      });
      particulas = particulas.concat(nuevas);
    },
    /** Una sola nube que se abre en todas direcciones, sin caer. */
    estallar(cuantas, x, y, tam) {
      particulas = particulas.concat(Array.from({ length: cuantas }, () => {
        const angulo = azar(0, Math.PI * 2);
        const fuerza = azar(0.1, 0.5) * tam;
        return {
          x, y,
          vx: Math.cos(angulo) * fuerza,
          vy: Math.sin(angulo) * fuerza,
          mancha: 0,
          radio: azar(0.02, 0.05) * tam,
          crece: azar(0.08, 0.16) * tam,
          edad: 0,
          vida: azar(0.5, 1),
        };
      }));
    },
    /** Avanza `dt` segundos; `caida` es lo que bajó la cámara en ese cuadro. */
    dibujar(dt, caida, ancho, alto, escala) {
      const freno = Math.exp(-1.5 * dt);
      particulas = particulas
        .map(p => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt + caida,
          vx: p.vx * freno,
          vy: p.vy * freno,
          radio: p.radio + p.crece * dt,
          edad: p.edad + dt,
        }))
        .filter(p => p.edad < p.vida && p.y - p.radio < alto);
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      ctx.clearRect(0, 0, ancho, alto);
      for (const p of particulas) {
        const avance = p.edad / p.vida;
        ctx.globalAlpha = Math.min(1, avance * 8) * (1 - avance) * 0.9;
        ctx.drawImage(manchas[p.mancha], p.x - p.radio, p.y - p.radio, p.radio * 2, p.radio * 2);
      }
    },
  };
}
