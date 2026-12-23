// @vitest-environment jsdom
// El calendario con cuentas reales: la base decide qué se ve y qué se edita.
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const servicio = vi.hoisted(() => ({ listEvents: vi.fn(), listEventGroups: vi.fn(), saveEvent: vi.fn(), deleteEvent: vi.fn() }));
const sesion = vi.hoisted(() => ({ user: null }));
vi.mock('../../lib/supabaseClient', () => ({ supabase: {}, isSupabaseConfigured: true, mockAuthEnabled: false }));
vi.mock('../../lib/calendarioService', () => servicio);
vi.mock('../../context/AuthContext', () => ({ useAuth: () => sesion }));

const { CalendarioProvider, useCalendario } = await import('../../context/CalendarioContext');
const { AvisoProvider } = await import('../../components/rediseno/Aviso');
const { default: BotonCalendario } = await import('../../components/calendario/BotonCalendario');
const { default: PanelCalendario } = await import('../../components/calendario/PanelCalendario');
const { default: Calendario } = await import('./Calendario');

const grupo = { id: 'g1', codigo: 'A1' };
const repaso = {
  id: 'e1', tipo: 'evento', titulo: 'Repaso', descripcion: '', editable: true,
  inicio: new Date(2026, 11, 24, 17), audiencia: { grupos: [grupo] },
};
const junta = { ...repaso, id: 'e2', tipo: 'aviso', titulo: 'Junta', editable: false, audiencia: 'profesores' };

function Pantalla({ completo }) {
  const calendario = useCalendario();
  return (
    <>
      <BotonCalendario />
      {calendario.abierto && <PanelCalendario calendario={calendario} onOcultar={() => {}} onAbrir={() => {}} onVerCompleto={() => {}} />}
      {completo && calendario.disponible && <Calendario onAbrir={() => {}} />}
    </>
  );
}
const arbol = completo => <AvisoProvider><CalendarioProvider><Pantalla completo={completo} /></CalendarioProvider></AvisoProvider>;
const dialogo = () => screen.getByRole('dialog');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 22, 10, 0) });
  localStorage.setItem('centum-astra:calendario', 'abierto');
  Object.values(servicio).forEach(f => f.mockReset());
  servicio.listEvents.mockResolvedValue([repaso, junta]);
  servicio.listEventGroups.mockResolvedValue([grupo]);
  servicio.saveEvent.mockResolvedValue();
  servicio.deleteEvent.mockResolvedValue();
  sesion.user = { id: 'u1', role: 'teacher', email: 'x' };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('no aparece mientras la base no tenga calendario', async () => {
  servicio.listEvents.mockResolvedValue(null);
  render(arbol(false));
  await vi.waitFor(() => expect(servicio.listEvents).toHaveBeenCalled());
  await Promise.resolve();
  expect(screen.queryByRole('button', { name: /Calendario/ })).not.toBeInTheDocument();
});

test('muestra los eventos reales, sin el aviso de datos de ejemplo', async () => {
  render(arbol(false));
  expect(await screen.findByText('Evento: Repaso')).toBeInTheDocument();
  expect(screen.queryByText(/Datos de ejemplo/)).not.toBeInTheDocument();
});

test('si falla la carga lo dice y se puede reintentar', async () => {
  servicio.listEvents.mockRejectedValueOnce(new Error('No pudimos cargar el calendario.'));
  render(arbol(false));
  expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el calendario.');
  await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Evento: Repaso')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('solo se edita lo que la base permite, y un error deja abierto el formulario', async () => {
  render(arbol(true));
  await userEvent.click(await screen.findByRole('button', { name: 'Editar evento Repaso' }));
  expect(screen.queryByRole('button', { name: 'Editar aviso Junta' })).not.toBeInTheDocument();

  fireEvent.change(within(dialogo()).getByLabelText('Título'), { target: { value: 'Repaso final' } });
  servicio.saveEvent.mockRejectedValueOnce(new Error('No se pudo guardar.'));
  await userEvent.click(within(dialogo()).getByRole('button', { name: 'Guardar cambios' }));
  expect(await within(dialogo()).findByRole('alert')).toHaveTextContent('No se pudo guardar.');

  servicio.listEvents.mockResolvedValue([{ ...repaso, titulo: 'Repaso final' }]);
  await userEvent.click(within(dialogo()).getByRole('button', { name: 'Guardar cambios' }));
  expect(await screen.findByText('Evento: Repaso final')).toBeInTheDocument();
  expect(servicio.saveEvent).toHaveBeenLastCalledWith(expect.objectContaining({ titulo: 'Repaso final', audiencia: { grupos: [grupo] } }), 'e1');
});

test('si no se puede eliminar, lo avisa y el evento sigue', async () => {
  servicio.deleteEvent.mockRejectedValueOnce(new Error('No se pudo eliminar.'));
  render(arbol(true));
  await userEvent.click(await screen.findByRole('button', { name: 'Eliminar evento Repaso' }));
  await userEvent.click(within(dialogo()).getByRole('button', { name: 'Eliminar' }));
  expect(await screen.findByText('No se pudo eliminar.')).toBeInTheDocument();
  expect(screen.getByText('Evento: Repaso')).toBeInTheDocument();
});

test('un mes fuera de lo cargado se pide a la base', async () => {
  render(arbol(true));
  await screen.findByText('Evento: Repaso');
  for (let i = 0; i < 4; i += 1) await userEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
  await vi.waitFor(() => expect(servicio.listEvents).toHaveBeenCalledTimes(2));
  expect(servicio.listEvents.mock.lastCall[1]).toEqual(new Date(2027, 5, 1));
});

test('al cambiar de cuenta no se ve lo de la anterior', async () => {
  const { rerender } = render(arbol(false));
  await screen.findByText('Evento: Repaso');
  servicio.listEvents.mockReturnValue(new Promise(() => {}));
  sesion.user = { id: 'u2', role: 'student', email: 'y' };
  rerender(arbol(false));
  expect(screen.queryByText('Evento: Repaso')).not.toBeInTheDocument();
});
