// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const movimiento = vi.hoisted(() => ({ reducir: false }));
vi.mock('framer-motion', async () => {
  const real = await vi.importActual('framer-motion');
  return { ...real, useReducedMotion: () => movimiento.reducir };
});

const { default: EntregaEstrella } = await import('./EntregaEstrella');

const ANTES = { total: 4, racha: 2, ganadaHoy: false };
const DESPUES = { total: 5, racha: 3, ganadaHoy: true };

afterEach(() => {
  cleanup();
  movimiento.reducir = false;
});

describe('EntregaEstrella', () => {
  test('la nave llega con la estrella y el contador sube al caer', { timeout: 8000 }, async () => {
    render(<EntregaEstrella antes={ANTES} despues={DESPUES} />);
    const contador = screen.getByRole('region', { name: 'Tus estrellas' });
    expect(contador).toHaveTextContent('×4');
    expect(contador).toHaveTextContent('Racha de 2 días');
    expect(screen.getByTestId('nave-entrega')).toBeInTheDocument();
    expect(screen.queryByText('¡Ganaste una estrella!')).not.toBeInTheDocument();

    expect(await screen.findByText('¡Ganaste una estrella!', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(contador).toHaveTextContent('×5');
    expect(contador).toHaveTextContent('Racha de 3 días');
    expect(contador).toHaveTextContent('Ya practicaste hoy.');
  });

  test('con "reducir movimiento" no hay nave: el contador nuevo sale directo', () => {
    movimiento.reducir = true;
    render(<EntregaEstrella antes={ANTES} despues={DESPUES} />);
    expect(screen.queryByTestId('nave-entrega')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Tus estrellas' })).toHaveTextContent('×5');
    expect(screen.getByRole('status')).toHaveTextContent('¡Ganaste una estrella!');
  });
});
