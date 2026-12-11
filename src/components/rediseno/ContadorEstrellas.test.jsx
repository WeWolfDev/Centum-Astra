// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ContadorEstrellas from './ContadorEstrellas';

afterEach(cleanup);

function renderContador(props) {
  render(<ContadorEstrellas {...props} />);
  return screen.getByRole('region', { name: 'Tus estrellas' });
}

describe('ContadorEstrellas', () => {
  test('muestra una sola estrella con el total al lado, no una fila', () => {
    const contador = renderContador({ total: 23, racha: 5, ganadaHoy: true });
    expect(contador.querySelectorAll('svg')).toHaveLength(1);
    expect(contador).toHaveTextContent('×23');
    expect(screen.getByText(/^\s*estrellas$/)).toHaveClass('sr-only');
    expect(contador).toHaveTextContent('Racha de 5 días');
    expect(contador).toHaveTextContent('Ya practicaste hoy.');
  });

  test('si hoy no ha practicado, avisa que puede perder la racha', () => {
    const contador = renderContador({ total: 1, racha: 1, ganadaHoy: false });
    expect(contador).toHaveTextContent('Racha de 1 día');
    expect(contador).toHaveTextContent('Practica hoy para no perderla.');
  });

  test('sin racha invita a empezarla', () => {
    const contador = renderContador({ total: 0, racha: 0, ganadaHoy: false });
    expect(contador).toHaveTextContent('×0');
    expect(contador).not.toHaveTextContent('Racha de');
    expect(contador).toHaveTextContent('Termina un quiz hoy para empezar tu racha.');
  });
});
