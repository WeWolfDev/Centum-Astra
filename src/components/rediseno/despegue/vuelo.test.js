import { describe, expect, test } from 'vitest';
import { ASCENSO, ESPACIO, ESTRELLA, FIN, SALIDA, SEPARACION } from './tiempos';
import { SUELO, escenaEn } from './vuelo';

describe('guion del despegue', () => {
  test('dura entre 10 y 15 segundos', () => {
    expect(FIN).toBeGreaterThanOrEqual(10);
    expect(FIN).toBeLessThanOrEqual(15);
  });

  test('antes de despegar el cohete no se mueve', () => {
    const e = escenaEn(1);
    expect(e).toMatchObject({ camara: 0, cielo: 0, empuje: 0, temblor: 0, tam: 1, giro: 0, propulsor: null });
    expect(e.pie).toBeCloseTo(SUELO);
  });

  test('los propulsores se sueltan después de subir y siguen cayendo', () => {
    expect(escenaEn(ASCENSO + 1).propulsor).toBeNull();
    const cerca = escenaEn(SEPARACION + 0.2).propulsor;
    const lejos = escenaEn(SEPARACION + 1).propulsor;
    expect(lejos.y).toBeGreaterThan(cerca.y);
    expect(lejos.x).toBeGreaterThan(cerca.x);
  });

  test('los propulsores salen por abajo y no vuelven cuando el cohete se va', () => {
    // Punta del propulsor en la pantalla: 262 de las 560 unidades del dibujo, cuyo pie es 474.
    const punta = (e, altoCohete) => e.pie + ((262 + e.propulsor.y - 474) / 560) * altoCohete * e.tam;
    let ultimo = SEPARACION + 0.01;
    while (escenaEn(ultimo + 0.01).propulsor.visible) ultimo += 0.01;

    expect(ultimo).toBeLessThan(SALIDA);
    // Al ocultarse ya no se ven, tampoco en una pantalla de 2000 px, donde el
    // cohete topa en 640 px y ocupa menos.
    expect(punta(escenaEn(ultimo), 0.66)).toBeGreaterThan(1);
    expect(punta(escenaEn(ultimo), 0.32)).toBeGreaterThan(1);
    expect(escenaEn(ESTRELLA).propulsor.visible).toBe(false);
  });

  test('en el espacio ya es de noche, el cohete se ve más chico y se ve la Tierra', () => {
    const e = escenaEn(SALIDA);
    expect(e.cielo).toBe(1);
    expect(e.tam).toBeLessThan(0.7);
    expect(e.tierra).toBe(1);
    expect(SALIDA - ESPACIO).toBeGreaterThanOrEqual(2);
  });

  test('cuando aparece la estrella, el cohete ya salió de la pantalla', () => {
    expect(escenaEn(ESTRELLA).pie).toBeLessThan(0);
  });
});
