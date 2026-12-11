import { describe, expect, test } from 'vitest';
import { leerCambios, revisarMigraciones } from './reglas.mjs';

const EN_MAIN = ['20261122000000_storage_archivos.sql', '20261127000000_imagen_modulo.sql'];

describe('revisarMigraciones', () => {
  test('acepta una migración nueva posterior a la última de main', () => {
    expect(revisarMigraciones({ enMain: EN_MAIN, cambios: [{ estado: 'A', archivo: '20261211000000_nueva.sql' }] })).toEqual([]);
  });

  test('sin cambios no hay problemas', () => {
    expect(revisarMigraciones({ enMain: EN_MAIN, cambios: [] })).toEqual([]);
    expect(revisarMigraciones({ enMain: [], cambios: [{ estado: 'A', archivo: '20261211000000_primera.sql' }] })).toEqual([]);
  });

  test('rechaza una fecha anterior o igual a la última de main', () => {
    const [problema] = revisarMigraciones({ enMain: EN_MAIN, cambios: [{ estado: 'A', archivo: '20261123000000_tarde.sql' }] });
    expect(problema).toMatch('no es posterior a la última migración de main (20261127000000)');
    expect(revisarMigraciones({ enMain: EN_MAIN, cambios: [{ estado: 'A', archivo: '20261127000000_misma.sql' }] })).toHaveLength(1);
  });

  test('rechaza modificar, borrar o renombrar una migración que ya está en main', () => {
    const problemas = revisarMigraciones({
      enMain: EN_MAIN,
      cambios: [
        { estado: 'M', archivo: '20261122000000_storage_archivos.sql' },
        { estado: 'D', archivo: '20261127000000_imagen_modulo.sql' },
        { estado: 'R', archivo: '20261122000000_storage_archivos.sql', nuevo: '20261211000000_storage.sql' },
      ],
    });
    expect(problemas).toHaveLength(3);
    expect(problemas[0]).toMatch('modifica una migración que ya está en main');
    expect(problemas[1]).toMatch('borra');
    expect(problemas[2]).toMatch('renombra');
  });

  test('permite seguir editando o renombrando una migración propia del PR', () => {
    expect(revisarMigraciones({
      enMain: EN_MAIN,
      cambios: [
        { estado: 'M', archivo: '20261211000000_propia.sql' },
        { estado: 'R', archivo: '20261123000000_vieja.sql', nuevo: '20261211010000_ya_en_orden.sql' },
      ],
    })).toEqual([]);
  });

  test('rechaza nombres sin el formato de la CLI y fechas repetidas en el PR', () => {
    const problemas = revisarMigraciones({
      enMain: EN_MAIN,
      cambios: [
        { estado: 'A', archivo: 'cambio.sql' },
        { estado: 'A', archivo: '20261211000000_Mayusculas.sql' },
        { estado: 'A', archivo: '20261211000000_una.sql' },
        { estado: 'A', archivo: '20261211000000_otra.sql' },
      ],
    });
    expect(problemas).toHaveLength(3);
    expect(problemas[0]).toMatch('AAAAMMDDHHMMSS_descripcion.sql');
    expect(problemas[1]).toMatch('AAAAMMDDHHMMSS_descripcion.sql');
    expect(problemas[2]).toMatch('comparte la fecha 20261211000000 con 20261211000000_una.sql');
  });

  test('ignora estados que no agregan ni cambian archivos fuera de main', () => {
    expect(revisarMigraciones({ enMain: EN_MAIN, cambios: [{ estado: 'D', archivo: '20261211000000_temporal.sql' }] })).toEqual([]);
  });
});

describe('leerCambios', () => {
  test('lee la salida de git diff --name-status, incluidos los renombres', () => {
    const salida = [
      'A\tsupabase/migrations/20261211000000_nueva.sql',
      'M\tsupabase/migrations/20261122000000_storage_archivos.sql',
      'R087\tsupabase/migrations/20261123000000_vieja.sql\tsupabase/migrations/20261211010000_nueva.sql',
      '',
    ].join('\n');
    expect(leerCambios(salida)).toEqual([
      { estado: 'A', archivo: '20261211000000_nueva.sql' },
      { estado: 'M', archivo: '20261122000000_storage_archivos.sql' },
      { estado: 'R', archivo: '20261123000000_vieja.sql', nuevo: '20261211010000_nueva.sql' },
    ]);
  });
});
