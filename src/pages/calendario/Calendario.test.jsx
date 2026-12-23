// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: false, mockAuthEnabled: true }));

const { default: App } = await import('../../App');
const { ThemeProvider } = await import('../../context/ThemeContext');
const { AvisoProvider } = await import('../../components/rediseno/Aviso');

const abrirLogin = () => userEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Iniciar sesión' }));

async function entrarAlCalendario(rol) {
  await userEvent.click(await screen.findByRole('button', { name: rol }));
  await screen.findByRole('button', { name: 'Cerrar sesión' });
  await userEvent.click(await screen.findByRole('button', { name: 'Ver calendario completo' }));
  await screen.findByRole('heading', { name: 'Calendario', level: 1 });
  await vi.waitFor(() => expect(screen.queryByRole('complementary', { name: 'Calendario' })).not.toBeInTheDocument());
}

const boton = nombre => screen.getByRole('button', { name: nombre });
const dialogo = () => screen.getByRole('dialog');
const escribir = (campo, valor) => fireEvent.change(within(dialogo()).getByLabelText(campo), { target: { value: valor } });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 10, 0) });
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('centum-astra:calendario', 'abierto');
  Object.defineProperty(window, 'innerWidth', { value: 1440, configurable: true, writable: true });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.scrollTo = () => {};
  render(<ThemeProvider><AvisoProvider><App /></AvisoProvider></ThemeProvider>);
  await abrirLogin();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('calendario completo', { timeout: 20000 }, () => {
  test('el alumno lo ve sin crear ni editar, y el panel se quita', async () => {
    await entrarAlCalendario('Alumno');
    expect(screen.getByRole('button', { name: /Quiz: Biología celular/ })).toBeInTheDocument();
    expect(screen.queryByText(/Reunión de profesores|Coherencia y cohesión/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Crear evento|^Editar|^Eliminar/ })).not.toBeInTheDocument();
  });

  test('el profesor crea un evento para su grupo y el alumno lo ve', async () => {
    await entrarAlCalendario('Profesor');
    await userEvent.click(boton('23 de diciembre'));
    await userEvent.click(boton('Crear evento'));
    expect(within(dialogo()).queryByLabelText('Todos')).not.toBeInTheDocument();
    expect(within(dialogo()).queryByLabelText('Grupo A3')).not.toBeInTheDocument();
    expect(within(dialogo()).queryByLabelText('Todos los grupos')).not.toBeInTheDocument();
    expect(within(dialogo()).getByLabelText('Fecha')).toHaveValue('2026-12-23');

    await userEvent.click(within(dialogo()).getByRole('button', { name: 'Crear evento' }));
    expect(within(dialogo()).getByText('Escribe un título.')).toBeInTheDocument();
    expect(within(dialogo()).getByText('Elige al menos un grupo.')).toBeInTheDocument();

    await userEvent.click(within(dialogo()).getByLabelText('Evento'));
    escribir('Título', 'Repaso de células');
    escribir('Hora', '17:00');
    escribir('Termina (opcional)', '18:00');
    await userEvent.click(within(dialogo()).getByLabelText('Grupo A1'));
    await userEvent.click(within(dialogo()).getByRole('button', { name: 'Crear evento' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '23/12/2026' })).toBeInTheDocument();
    expect(screen.getByText('Evento: Repaso de células')).toBeInTheDocument();

    await userEvent.click(boton('Cerrar sesión'));
    await entrarAlCalendario('Alumno');
    expect(screen.getByText('Evento: Repaso de células')).toBeInTheDocument();
  });

  test('el profesor edita lo suyo en dos clics, con el aviso de intentos, y no lo de otros', async () => {
    await entrarAlCalendario('Profesor');
    expect(screen.queryByRole('button', { name: 'Editar simulador EXANI-II completo' })).not.toBeInTheDocument();

    await userEvent.click(boton('Editar quiz Biología celular'));
    expect(within(dialogo()).getByText('3 alumnos ya lo contestaron.')).toBeInTheDocument();
    expect(within(dialogo()).queryByLabelText('Título')).not.toBeInTheDocument();
    expect(within(dialogo()).getByLabelText('Cierra el día')).toHaveValue('2026-12-22');

    escribir('Cierra el día', '2026-12-30');
    await userEvent.click(within(dialogo()).getByRole('button', { name: 'Guardar cambios' }));
    await userEvent.click(boton('30 de diciembre, 1 actividad'));
    expect(screen.getByText(/30\/12\/2026 · Cierra 11:59/)).toBeInTheDocument();
  });

  test('eliminar pide confirmación y dice qué se borra', async () => {
    await entrarAlCalendario('Administrador');
    await userEvent.click(boton('Eliminar aviso Reunión de profesores'));
    expect(within(dialogo()).getByText(/“Reunión de profesores” .*Solo profesores/)).toBeInTheDocument();
    await userEvent.click(within(dialogo()).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByText('Aviso: Reunión de profesores')).toBeInTheDocument();

    await userEvent.click(boton('Eliminar aviso Reunión de profesores'));
    await userEvent.click(within(dialogo()).getByRole('button', { name: 'Eliminar' }));
    expect(screen.queryByText('Aviso: Reunión de profesores')).not.toBeInTheDocument();
  });

  test('el administrador elige a todos, a profesores o por grupo', async () => {
    await entrarAlCalendario('Administrador');
    await userEvent.click(boton('Crear evento'));
    expect(within(dialogo()).getByLabelText('Todos')).toBeChecked();
    expect(within(dialogo()).getByLabelText('Solo profesores')).toBeInTheDocument();
    expect(within(dialogo()).queryByLabelText('Grupo A3')).not.toBeInTheDocument();
    await userEvent.click(within(dialogo()).getByLabelText('Por grupo'));
    const todos = within(dialogo()).getByLabelText('Todos los grupos');
    const a3 = within(dialogo()).getByLabelText('Grupo A3');
    await userEvent.click(todos);
    expect(a3).toBeChecked();
    await userEvent.click(a3);
    expect(todos).not.toBeChecked();
    expect(within(dialogo()).getByLabelText('Grupo A1')).toBeChecked();
    await userEvent.click(todos);
    await userEvent.click(todos);
    expect(a3).not.toBeChecked();
  });

  test('cambiar de mes muestra ese mes, y Hoy regresa', async () => {
    await entrarAlCalendario('Alumno');
    await userEvent.click(boton('Mes siguiente'));
    expect(screen.getByRole('heading', { name: 'Enero 2027' })).toBeInTheDocument();
    expect(screen.getByText('No hay actividades este mes.')).toBeInTheDocument();
    await userEvent.click(boton('Hoy'));
    expect(screen.getByRole('heading', { name: 'Lo que sigue este mes' })).toBeInTheDocument();
  });
});
