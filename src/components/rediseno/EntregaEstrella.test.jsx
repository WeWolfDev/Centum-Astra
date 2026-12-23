// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const movimiento = vi.hoisted(() => ({ reducir: false }));
vi.mock('framer-motion', async () => {
  const real = await vi.importActual('framer-motion');
  return { ...real, useReducedMotion: () => movimiento.reducir };
});

const { default: EntregaEstrella } = await import('./EntregaEstrella');
const { FIN } = await import('./despegue/tiempos');

const ANTES = { total: 4, racha: 2, ganadaHoy: false, dias: 6 };
const DESPUES = { total: 5, racha: 3, ganadaHoy: true, dias: 7 };
const ESPERA = { timeout: 5000 }; // el cohete deja leer el resultado antes de salir

const contador = () => screen.getByRole('region', { name: 'Tus estrellas' });

beforeEach(() => {
  localStorage.clear();
  // jsdom no dibuja en canvas ni reproduce audio: la escena debe seguir sin ellos.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  movimiento.reducir = false;
});

describe('EntregaEstrella con ovni', () => {
  test('el ovni trae la estrella sin tapar la pantalla y el contador sube al caer', { timeout: 10000 }, async () => {
    render(<EntregaEstrella antes={ANTES} despues={DESPUES} medio="ovni" />);
    expect(screen.getByTestId('ovni-entrega')).toBeInTheDocument();
    expect(contador()).toHaveTextContent('×4');
    expect(contador()).toHaveTextContent('6 de 7 días para tu cohete');

    await userEvent.click(screen.getByRole('button', { name: 'Sonido' }));
    expect(localStorage.getItem('centum-astra:sonido')).toBe('no');

    expect(await screen.findByText('¡Ganaste una estrella!', {}, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(contador()).toHaveTextContent('×5');
    expect(contador()).toHaveTextContent('Racha de 3 días');
  });
});

describe('EntregaEstrella con cohete', () => {
  const montar = () => render(<EntregaEstrella antes={ANTES} despues={DESPUES} medio="cohete" />);

  test('deja leer el resultado, cuenta 3, despega y al terminar sube el contador', { timeout: 30000 }, async () => {
    montar();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tu cohete está por despegar');
    expect(contador()).toHaveTextContent('×4');

    expect(await screen.findByRole('dialog', { name: 'Despegue del cohete' }, ESPERA)).toBeInTheDocument();
    expect(await screen.findByText('3', {}, ESPERA)).toBeInTheDocument();
    expect(await screen.findByText('¡Despegue!', {}, { timeout: 6000 })).toBeInTheDocument();

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: FIN * 1000 + 4000 });
    expect(contador()).toHaveTextContent('×5');
    expect(contador()).toHaveTextContent('¡Completaste 7 días de práctica!');
    expect(screen.getByRole('status')).toHaveTextContent('¡Ganaste una estrella!');
  });

  test.each([
    ['el botón', async () => userEvent.click(screen.getByRole('button', { name: 'Saltar' }))],
    ['Escape', async () => userEvent.keyboard('{Escape}')],
  ])('se puede saltar con %s', { timeout: 10000 }, async (_, saltar) => {
    montar();
    await screen.findByRole('dialog', {}, ESPERA);
    await saltar();
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 });
    expect(contador()).toHaveTextContent('×5');
  });

  test('el sonido se apaga y la elección se recuerda', { timeout: 10000 }, async () => {
    montar();
    const dialogo = await screen.findByRole('dialog', {}, ESPERA);
    const boton = within(dialogo).getByRole('button', { name: 'Sonido' });
    expect(boton).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(boton);
    expect(boton).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('centum-astra:sonido')).toBe('no');
  });
});

test.each(['ovni', 'cohete'])('con "reducir movimiento" no hay %s: el contador nuevo sale directo', medio => {
  movimiento.reducir = true;
  render(<EntregaEstrella antes={ANTES} despues={DESPUES} medio={medio} />);
  expect(screen.queryByTestId('ovni-entrega')).not.toBeInTheDocument();
  expect(contador()).toHaveTextContent('×5');
  expect(screen.getByRole('status')).toHaveTextContent('¡Ganaste una estrella!');
});
