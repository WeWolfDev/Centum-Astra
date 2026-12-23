// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false, mockAuthEnabled: true }));

const { default: App } = await import('../../App');
const { ThemeProvider } = await import('../../context/ThemeContext');
const { AvisoProvider } = await import('../rediseno/Aviso');

function ancho(px) {
  Object.defineProperty(window, 'innerWidth', { value: px, configurable: true, writable: true });
}

async function entrarComo(rol) {
  render(<ThemeProvider><AvisoProvider><App /></AvisoProvider></ThemeProvider>);
  await userEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Iniciar sesión' }));
  await userEvent.click(await screen.findByRole('button', { name: rol }));
  await screen.findByRole('button', { name: 'Cerrar sesión' });
}

const boton = () => screen.getByRole('button', { name: /^Calendario/ });
const panel = () => screen.queryByRole('complementary', { name: 'Calendario' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 10, 0) });
  localStorage.clear();
  sessionStorage.clear();
  ancho(1440);
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('panel del calendario', { timeout: 15000 }, () => {
  test('se oculta y se abre, y recuerda la elección', async () => {
    await entrarComo('Alumno');
    expect(panel()).toBeInTheDocument();
    expect(boton()).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(within(panel()).getByRole('button', { name: /Ocultar/ }));
    expect(panel()).not.toBeInTheDocument();
    expect(localStorage.getItem('centum-astra:calendario')).toBe('oculto');
    expect(boton()).toHaveAccessibleName('Calendario, 1 para hoy');

    await userEvent.click(boton());
    expect(panel()).toBeInTheDocument();
    expect(localStorage.getItem('centum-astra:calendario')).toBe('abierto');
  });

  test('en una pantalla mediana empieza oculto', async () => {
    ancho(1280);
    await entrarComo('Alumno');
    expect(panel()).not.toBeInTheDocument();
  });

  test('un día con punto muestra sus actividades; al tocarlo de nuevo vuelve lo que sigue', async () => {
    await entrarComo('Alumno');
    expect(within(panel()).getByRole('heading', { name: 'Lo que sigue' })).toBeInTheDocument();

    const hoy = within(panel()).getByRole('button', { name: '22 de diciembre, 1 actividad' });
    expect(hoy).toHaveAttribute('aria-current', 'date');
    await userEvent.click(hoy);
    expect(within(panel()).getByRole('heading', { name: '22/12/2026' })).toBeInTheDocument();
    expect(within(panel()).getAllByRole('listitem')).toHaveLength(1);

    await userEvent.click(hoy);
    expect(within(panel()).getByRole('heading', { name: 'Lo que sigue' })).toBeInTheDocument();
    await userEvent.click(within(panel()).getByRole('button', { name: '23 de diciembre' }));
    expect(within(panel()).getByText('No hay actividades este día.')).toBeInTheDocument();
  });

  test('un quiz abierto lleva a contestarlo, y mientras tanto el calendario se quita', async () => {
    await entrarComo('Alumno');
    await userEvent.click(within(panel()).getByRole('button', { name: /Quiz: Biología celular/ }));

    expect(await screen.findByRole('heading', { name: 'Biología celular', level: 1 })).toBeInTheDocument();
    await vi.waitFor(() => expect(panel()).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /^Calendario/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Salir/ }));
    expect(panel()).toBeInTheDocument();
  });

  test('uno que todavía no abre lleva a los quizzes de su área sin empezarlo', async () => {
    await entrarComo('Alumno');
    await userEvent.click(within(panel()).getAllByRole('button', { name: /Quiz: Geometría analítica/ })[0]);
    expect(await screen.findByRole('heading', { name: 'Pensamiento Matemático', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Quizzes' })).toHaveAttribute('aria-selected', 'true');
    expect(panel()).toBeInTheDocument();
  });

  test('cada rol ve lo suyo', async () => {
    await entrarComo('Alumno');
    expect(within(panel()).queryByText(/Reunión de profesores/)).not.toBeInTheDocument();
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
    await entrarComo('Profesor');
    expect(panel()).not.toBeInTheDocument(); // sus tablas necesitan el ancho
    await userEvent.click(boton());
    expect(within(panel()).getByText(/Reunión de profesores/)).toBeInTheDocument();
  });

  test('en celular abre a pantalla completa y se cierra con Escape', async () => {
    ancho(390);
    await entrarComo('Alumno').catch(() => {});
    expect(screen.queryByRole('dialog', { name: 'Calendario' })).not.toBeInTheDocument();
    await userEvent.click(boton());
    const dialogo = screen.getByRole('dialog', { name: 'Calendario' });
    expect(within(dialogo).getByRole('button', { name: /Cerrar/ })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Calendario' })).not.toBeInTheDocument();
  });
});
