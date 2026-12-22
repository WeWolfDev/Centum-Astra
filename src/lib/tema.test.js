// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { TEMA_STORAGE_KEY, aplicarTema, guardarTema, temaInicial } from './tema';

beforeEach(() => localStorage.clear());

describe('temaInicial', () => {
  test('sin elección guardada es claro', () => {
    expect(temaInicial()).toBe('light');
  });

  test('respeta la elección guardada', () => {
    localStorage.setItem(TEMA_STORAGE_KEY, 'dark');
    expect(temaInicial()).toBe('dark');
  });

  test('ignora valores guardados inválidos', () => {
    localStorage.setItem(TEMA_STORAGE_KEY, 'sepia');
    expect(temaInicial()).toBe('light');
  });

  test('si el almacenamiento falla, usa el claro', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    expect(temaInicial()).toBe('light');
    vi.restoreAllMocks();
  });
});

describe('aplicarTema y guardarTema', () => {
  test('marca el tema en <html> y lo guarda', () => {
    aplicarTema('light');
    guardarTema('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(TEMA_STORAGE_KEY)).toBe('light');
  });

  test('guardar sin almacenamiento no lanza error', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('lleno'); });
    expect(() => guardarTema('dark')).not.toThrow();
    vi.restoreAllMocks();
  });
});
