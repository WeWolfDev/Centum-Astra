// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fake = vi.hoisted(() => ({
  configurado: true,
  getMyAccess: vi.fn(),
  acceptTerms: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../../lib/supabaseClient', () => ({
  get isSupabaseConfigured() { return fake.configurado; },
}));
vi.mock('../../lib/terminosService', () => ({
  getMyAccess: fake.getMyAccess,
  acceptTerms: fake.acceptTerms,
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ logout: fake.logout }) }));

const { default: PuertaAcceso } = await import('./PuertaAcceso');

const V1 = { id: 'v1', version: 1, texto: 'Reglas de la versión 1' };
const V2 = { id: 'v2', version: 2, texto: 'Reglas de la versión 2' };
const LIBRE = { terminos: null, firmaPendiente: false };

function renderPuerta() {
  return render(<PuertaAcceso><p>Plataforma</p></PuertaAcceso>);
}

beforeEach(() => {
  fake.configurado = true;
  Object.values(fake).forEach(v => typeof v === 'function' && v.mockReset());
  fake.acceptTerms.mockResolvedValue();
  fake.logout.mockResolvedValue();
});

afterEach(cleanup);

describe('PuertaAcceso', () => {
  test('sin pendientes deja pasar', async () => {
    fake.getMyAccess.mockResolvedValue(LIBRE);
    renderPuerta();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando');
    expect(await screen.findByText('Plataforma')).toBeInTheDocument();
  });

  test('en el modo demo no consulta nada', () => {
    fake.configurado = false;
    renderPuerta();
    expect(screen.getByText('Plataforma')).toBeInTheDocument();
    expect(fake.getMyAccess).not.toHaveBeenCalled();
  });

  test('pide aceptar los términos antes de entrar', async () => {
    fake.getMyAccess.mockResolvedValueOnce({ terminos: V1, firmaPendiente: false }).mockResolvedValueOnce(LIBRE);
    renderPuerta();
    expect(await screen.findByText('Reglas de la versión 1')).toBeInTheDocument();
    expect(screen.queryByText('Plataforma')).not.toBeInTheDocument();
    const aceptar = screen.getByRole('button', { name: 'Aceptar y entrar' });
    expect(aceptar).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Leí y acepto los términos de uso.'));
    await userEvent.click(aceptar);
    expect(fake.acceptTerms).toHaveBeenCalledWith('v1');
    expect(await screen.findByText('Plataforma')).toBeInTheDocument();
  });

  test('si cambió la versión, muestra la nueva con el aviso y sin marcar', async () => {
    fake.getMyAccess
      .mockResolvedValueOnce({ terminos: V1, firmaPendiente: false })
      .mockResolvedValueOnce({ terminos: V2, firmaPendiente: false });
    fake.acceptTerms.mockRejectedValue(new Error('Los términos cambiaron mientras los leías.'));
    renderPuerta();
    await userEvent.click(await screen.findByLabelText('Leí y acepto los términos de uso.'));
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar y entrar' }));
    expect(await screen.findByText('Reglas de la versión 2')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Los términos cambiaron');
    expect(screen.getByLabelText('Leí y acepto los términos de uso.')).not.toBeChecked();
  });

  test('un menor sin firma espera y puede revisar de nuevo', async () => {
    fake.getMyAccess.mockResolvedValueOnce({ terminos: null, firmaPendiente: true }).mockResolvedValueOnce(LIBRE);
    renderPuerta();
    expect(await screen.findByRole('heading', { name: 'Falta la firma de tu tutor' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Revisar de nuevo' }));
    expect(await screen.findByText('Plataforma')).toBeInTheDocument();
  });

  test('si falla la consulta, permite reintentar o salir', async () => {
    fake.getMyAccess.mockRejectedValueOnce(new Error('No pudimos cargar la información.')).mockResolvedValueOnce(LIBRE);
    renderPuerta();
    expect(await screen.findByText('No pudimos cargar la información.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Cerrar sesión/ }));
    expect(fake.logout).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(screen.getByText('Plataforma')).toBeInTheDocument());
  });
});
