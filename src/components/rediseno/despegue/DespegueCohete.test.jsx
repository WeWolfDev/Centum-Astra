// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import DespegueCohete from './DespegueCohete';

let cuadros;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  cuadros = [];
  vi.stubGlobal('requestAnimationFrame', fn => cuadros.push(fn));
  // Simula el cuadro que ya estaba en camino: cancelarlo no lo detiene.
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('un cuadro que llega después de quitar la escena no falla', () => {
  const { unmount } = render(<DespegueCohete onFin={() => {}} />);
  const pendientes = [...cuadros];
  expect(pendientes.length).toBeGreaterThan(0);

  act(() => pendientes.forEach(fn => fn(performance.now())));
  const siguientes = cuadros.slice(pendientes.length);
  unmount();
  expect(() => siguientes.forEach(fn => fn(performance.now()))).not.toThrow();
});
