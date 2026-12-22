// Contraste WCAG 2.1 AA de los dos modos (#58), calculado con los valores reales
// de src/index.css. El texto normal necesita al menos 4.5:1.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const AA = 4.5;
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const BLOQUES = {
  claro: css.match(/\[data-theme='dark'\] \.inverso \{([^}]*)\}/)[1],
  oscuro: css.match(/\[data-theme='light'\] \.inverso \{([^}]*)\}/)[1],
};

function token(modo, nombre) {
  const valor = BLOQUES[modo].match(new RegExp(`--c-${nombre}:\\s*(\\d+) (\\d+) (\\d+);`));
  if (!valor) throw new Error(`Falta --c-${nombre} en el modo ${modo}`);
  return valor.slice(1).map(Number);
}

function luminancia(rgb) {
  const [r, g, b] = rgb.map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

/** Color `frente` con opacidad `alfa` sobre `fondo`. */
function mezclar(frente, fondo, alfa) {
  return frente.map((v, i) => v * alfa + fondo[i] * (1 - alfa));
}

function fondos(modo) {
  const pagina = token(modo, 'void');
  return {
    página: pagina,
    'menú lateral': token(modo, 'deep'),
    tarjeta: token(modo, 'navy'),
    'fondo medio': token(modo, 'mid'),
    'fila (tinta al 5 %)': mezclar(token(modo, 'ink'), pagina, 0.05),
  };
}

// Tonos que la Pastilla usa como texto sobre su propio color al 10 %.
const TONOS = [
  'exito', 'advertencia', 'peligro', 'info', 'gold-bright',
  'materia-turquesa', 'materia-morado', 'materia-verde', 'materia-cian', 'clinico',
];

// text-white/60: en claro index.css lo sube para llegar a 4.5:1.
const ALFA_TENUE = {
  claro: Number(css.match(/\.text-white\\\/60,[^{]*\{\s*color: rgb\(var\(--c-ink\) \/ ([\d.]+)\)/)[1]),
  oscuro: 0.6,
};

describe.each(['claro', 'oscuro'])('modo %s: contraste AA', modo => {
  test.each(Object.entries(fondos(modo)))('el texto tenue se lee sobre %s', (_, fondo) => {
    expect(contraste(mezclar(token(modo, 'ink'), fondo, ALFA_TENUE[modo]), fondo)).toBeGreaterThanOrEqual(AA);
  });

  test.each(TONOS)('una Pastilla %s se lee en todos los fondos', nombre => {
    const tono = token(modo, nombre);
    for (const fondo of Object.values(fondos(modo))) {
      expect(contraste(tono, mezclar(tono, fondo, 0.1))).toBeGreaterThanOrEqual(AA);
    }
  });
});

// El bloque redefine solo algunos tonos; aquí van los que usa adentro.
describe('.bloque en marfil: contraste AA', () => {
  const bloque = css.match(/\[data-theme='light'\] \.bloque \{([^}]*)\}/)[1];
  const tono = nombre => bloque.match(new RegExp(`--c-${nombre}:\\s*(\\d+) (\\d+) (\\d+);`)).slice(1).map(Number);
  const fondo = tono('navy');

  test('el texto tenue se lee', () => {
    expect(contraste(mezclar([255, 255, 255], fondo, ALFA_TENUE.claro), fondo)).toBeGreaterThanOrEqual(AA);
  });

  test.each(['gold-bright', 'exito', 'peligro', 'advertencia', 'info'])('%s se lee solo y como Pastilla', nombre => {
    expect(contraste(tono(nombre), fondo)).toBeGreaterThanOrEqual(AA);
    expect(contraste(tono(nombre), mezclar(tono(nombre), fondo, 0.1))).toBeGreaterThanOrEqual(AA);
  });
});

test('el texto de los botones dorados se lee', () => {
  expect(contraste(token('oscuro', 'on-gold'), token('oscuro', 'gold-fill'))).toBeGreaterThanOrEqual(AA);
});
