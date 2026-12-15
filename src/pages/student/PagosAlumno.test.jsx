// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'alumno-1', name: 'Ana García', role: 'student' } }),
}));
vi.mock('../../lib/supabaseClient', () => ({ supabase: null, isSupabaseConfigured: true }));

const pagos = vi.hoisted(() => ({
  getPaymentOptions: vi.fn(),
  listMyReceipts: vi.fn(),
  submitReceipt: vi.fn(),
  receiptUrl: vi.fn(),
}));
vi.mock('../../lib/pagosService', async () => ({ ...(await vi.importActual('../../lib/pagosService')), ...pagos }));

const { default: PagosAlumno } = await import('./PagosAlumno');

const OPCIONES = [
  { id: 'curso_completo', label: 'Curso completo', monto: 4500, pagos: 1 },
  { id: 'mensualidad_1000', label: 'Mensualidad de $1,000', monto: 1000, pagos: 3 },
];
const RECHAZADO = {
  id: 'r1', opcion: 'Curso completo', pago: 'Pago único', monto: 4500, fechaPago: '2026-12-01', referencia: '',
  ruta: 'alumno-1/x.pdf', estado: 'rejected', enviadoEl: '2026-12-02T10:00:00Z', revisadoEl: '2026-12-03T10:00:00Z',
  nota: 'No se lee el monto',
};

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  pagos.getPaymentOptions.mockResolvedValue(OPCIONES);
  pagos.listMyReceipts.mockResolvedValue([RECHAZADO]);
  pagos.submitReceipt.mockResolvedValue();
});

async function llenarFormulario(user) {
  await user.selectOptions(await screen.findByLabelText('Qué pagaste'), 'mensualidad_1000');
  await user.selectOptions(screen.getByLabelText('Número de pago'), '2');
  // user.type no escribe en un input de fecha de jsdom.
  fireEvent.change(screen.getByLabelText('Fecha en que pagaste'), { target: { value: '2026-12-01' } });
  await user.type(screen.getByLabelText('Referencia o folio (opcional)'), 'REF-9');
  await user.upload(screen.getByLabelText('Comprobante'), new File(['x'], 'ticket.pdf', { type: 'application/pdf' }));
}

describe('PagosAlumno', () => {
  test('muestra sus comprobantes con el estado y el motivo del rechazo', async () => {
    render(<PagosAlumno />);
    const lista = await screen.findByRole('list');
    expect(within(lista).getByText('Rechazado')).toBeInTheDocument();
    expect(within(lista).getByText('No se lee el monto')).toBeInTheDocument();
    expect(within(lista).getByText(/Puedes enviar otro comprobante/)).toBeInTheDocument();
  });

  test('el curso completo no pide número de pago; las mensualidades sí', async () => {
    const user = userEvent.setup();
    render(<PagosAlumno />);
    await screen.findByLabelText('Qué pagaste');
    expect(screen.queryByLabelText('Número de pago')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Qué pagaste'), 'mensualidad_1000');
    expect(screen.getByRole('option', { name: 'Pago 1 de 3 (incluye inscripción)' })).toBeInTheDocument();
  });

  test('envía el comprobante y recarga la lista', async () => {
    const user = userEvent.setup();
    render(<PagosAlumno />);
    await llenarFormulario(user);
    await user.click(screen.getByRole('button', { name: 'Enviar comprobante' }));

    expect(pagos.submitReceipt).toHaveBeenCalledWith(
      'alumno-1',
      { opcion: 'mensualidad_1000', pago: 2, fecha: '2026-12-01', referencia: 'REF-9' },
      expect.objectContaining({ name: 'ticket.pdf' }),
    );
    expect(await screen.findByText(/Enviamos tu comprobante/)).toBeInTheDocument();
    expect(pagos.listMyReceipts).toHaveBeenCalledTimes(2);
  });

  test('muestra el error de la base sin perder lo que llenó', async () => {
    pagos.submitReceipt.mockRejectedValueOnce(new Error('Ya enviaste un comprobante para ese pago.'));
    const user = userEvent.setup();
    render(<PagosAlumno />);
    await llenarFormulario(user);
    await user.click(screen.getByRole('button', { name: 'Enviar comprobante' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya enviaste un comprobante');
    expect(screen.getByLabelText('Referencia o folio (opcional)')).toHaveValue('REF-9');
  });

  test('sin archivo no envía y pide el comprobante', async () => {
    const user = userEvent.setup();
    render(<PagosAlumno />);
    await screen.findByLabelText('Qué pagaste');
    fireEvent.change(screen.getByLabelText('Fecha en que pagaste'), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Enviar comprobante' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Adjunta tu comprobante');
    expect(pagos.submitReceipt).not.toHaveBeenCalled();
  });

  test('rechaza un archivo que no es PDF ni imagen antes de enviarlo', async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<PagosAlumno />);
    await user.upload(await screen.findByLabelText('Comprobante'), new File(['x'], 'virus.zip', { type: 'application/zip' }));
    expect(screen.getByRole('alert')).toHaveTextContent('PDF, JPG, PNG o WebP');
  });
});
