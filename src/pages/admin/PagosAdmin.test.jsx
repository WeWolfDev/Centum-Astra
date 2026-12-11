// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: true }));

const pagos = vi.hoisted(() => ({
  listReceipts: vi.fn(),
  reviewReceipt: vi.fn(),
  receiptUrl: vi.fn(),
}));
vi.mock('../../lib/pagosService', async () => ({ ...(await vi.importActual('../../lib/pagosService')), ...pagos }));

const { default: PagosAdmin } = await import('./PagosAdmin');

const PENDIENTE = {
  id: 'r1', opcion: 'Mensualidad de $1,000', pago: 'Pago 2 de 3', monto: 1000, fechaPago: '2026-12-01',
  referencia: 'REF-9', ruta: 'a/x.pdf', estado: 'pending', enviadoEl: '2026-12-02T10:00:00Z', revisadoEl: null,
  nota: '', alumno: { nombre: 'Ana García', email: 'ana@centum.mx' },
};

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  pagos.listReceipts.mockImplementation(async estado => (estado === 'pending' ? [PENDIENTE] : []));
  pagos.reviewReceipt.mockResolvedValue();
});

describe('PagosAdmin', () => {
  test('lista los comprobantes por revisar con el alumno y el monto', async () => {
    render(<PagosAdmin />);
    const lista = await screen.findByRole('list', { name: 'Comprobantes' });
    expect(within(lista).getByText('Ana García')).toBeInTheDocument();
    expect(within(lista).getByText('$1,000')).toBeInTheDocument();
    expect(within(lista).getByText(/ref\. REF-9/)).toBeInTheDocument();
    expect(pagos.listReceipts).toHaveBeenCalledWith('pending');
  });

  test('aprueba un comprobante y recarga la bandeja', async () => {
    const user = userEvent.setup();
    render(<PagosAdmin />);
    await user.click(await screen.findByRole('button', { name: 'Revisar' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Aprobar' }));

    expect(pagos.reviewReceipt).toHaveBeenCalledWith('r1', true, '');
    expect(await screen.findByText('Aprobaste el pago de Ana García.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(pagos.listReceipts).toHaveBeenCalledTimes(2);
  });

  test('rechaza con el motivo que escribe el administrador', async () => {
    const user = userEvent.setup();
    render(<PagosAdmin />);
    await user.click(await screen.findByRole('button', { name: 'Revisar' }));
    const dialogo = screen.getByRole('dialog');
    await user.type(within(dialogo).getByLabelText(/Nota para el alumno/), 'No se lee el monto');
    await user.click(within(dialogo).getByRole('button', { name: 'Rechazar' }));

    expect(pagos.reviewReceipt).toHaveBeenCalledWith('r1', false, 'No se lee el monto');
    expect(await screen.findByText('Rechazaste el pago de Ana García.')).toBeInTheDocument();
  });

  test('si la base no acepta la revisión, el diálogo sigue abierto con el error', async () => {
    pagos.reviewReceipt.mockRejectedValueOnce(new Error('Escribe el motivo del rechazo.'));
    const user = userEvent.setup();
    render(<PagosAdmin />);
    await user.click(await screen.findByRole('button', { name: 'Revisar' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rechazar' }));

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('motivo');
  });

  test('las otras pestañas cargan su estado y los revisados no se vuelven a revisar', async () => {
    const user = userEvent.setup();
    render(<PagosAdmin />);
    await screen.findByRole('list', { name: 'Comprobantes' });
    await user.click(screen.getByRole('tab', { name: 'Aprobados' }));

    expect(await screen.findByText('Todavía no hay comprobantes aprobados.')).toBeInTheDocument();
    expect(pagos.listReceipts).toHaveBeenLastCalledWith('approved');
    expect(screen.queryByRole('button', { name: 'Revisar' })).not.toBeInTheDocument();
  });
});
