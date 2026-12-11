// Contraste WCAG 2.1 AA del modo claro (#58), calculado con los valores reales
// de src/index.css. El texto normal necesita al menos 4.5:1.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const AA = 4.5;
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const bloqueClaro = css.match(/:root\[data-theme='light'\]\s*\{([^}]*)\}/)[1];

function token(nombre) {
  const valor = bloqueClaro.match(new RegExp(`--c-${nombre}:\\s*(\\d+) (\\d+) (\\d+);`));
  if (!valor) throw new Error(`Falta --c-${nombre} en el modo claro`);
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

const tinta = token('ink');
const FONDOS = {
  marfil: token('void'),
  beige: token('deep'),
  'beige medio': token('mid'),
  blanco: [255, 255, 255],
  'fila (tinta al 5 %)': mezclar(tinta, token('void'), 0.05),
};

// Tonos que la Pastilla usa como texto sobre su propio color al 10 %.
const TONOS = [
  'exito', 'advertencia', 'peligro', 'info', 'gold-bright',
  'materia-turquesa', 'materia-morado', 'materia-verde', 'materia-cian', 'clinico',
];

const ALFA_TENUE = Number(css.match(/\.text-white\\\/60,[^{]*\{\s*color: rgb\(var\(--c-ink\) \/ ([\d.]+)\)/)[1]);

describe('modo claro: contraste AA', () => {
  test.each(Object.entries({ ...FONDOS, 'beige oscuro': token('light') }))('el texto tenue se lee sobre %s', (_, fondo) => {
    expect(contraste(mezclar(tinta, fondo, ALFA_TENUE), fondo)).toBeGreaterThanOrEqual(AA);
  });

  test.each(TONOS)('una Pastilla %s se lee en todos los fondos', nombre => {
    const tono = token(nombre);
    for (const fondo of Object.values(FONDOS)) {
      expect(contraste(tono, mezclar(tono, fondo, 0.1))).toBeGreaterThanOrEqual(AA);
    }
  });

  test('el acento azul se lee sobre marfil', () => {
    expect(contraste(token('gold-bright'), FONDOS.marfil)).toBeGreaterThanOrEqual(AA);
  });
});
