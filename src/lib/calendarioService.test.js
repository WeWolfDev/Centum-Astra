import { beforeEach, expect, test, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const respuestas = [];
  const siguiente = async () => respuestas.shift() ?? { data: null, error: null };
  const chain = { select: () => chain, eq: vi.fn(() => chain), order: () => siguiente() };
  return { respuestas, chain, supabase: { rpc: vi.fn(siguiente), from: vi.fn(() => chain) } };
});
vi.mock('./supabaseClient', () => ({ supabase: fake.supabase }));

const { deleteEvent, listEventGroups, listEvents, saveEvent } = await import('./calendarioService');

const desde = new Date('2026-12-01T06:00:00Z');
const hasta = new Date('2027-01-01T06:00:00Z');
const fila = {
  id: 'e1', kind: 'evento', title: 'Repaso', description: null, audience: 'grupos', can_edit: true,
  starts_at: '2026-12-24T23:00:00+00:00', ends_at: '2026-12-25T00:00:00+00:00', groups: [{ id: 'g1', code: 'A1' }],
  evaluation_id: null, attempt_count: null,
};
const responder = (data, code) => fake.respuestas.push({ data, error: code ? { code } : null });

beforeEach(() => {
  fake.respuestas.length = 0;
  fake.supabase.rpc.mockClear();
});

test('listEvents pide el rango y traduce las filas', async () => {
  responder([fila, { ...fila, id: 'e2', kind: 'aviso', audience: 'todos', groups: [], ends_at: null, can_edit: false }]);
  const [evento, aviso] = await listEvents(desde, hasta);
  expect(fake.supabase.rpc).toHaveBeenCalledWith('calendar_events_between', { p_from: desde.toISOString(), p_to: hasta.toISOString() });
  expect(evento).toEqual({
    id: 'e1', tipo: 'evento', titulo: 'Repaso', descripcion: '', editable: true, evaluacionId: undefined, intentos: 0,
    inicio: new Date('2026-12-24T23:00:00Z'), fin: new Date('2026-12-25T00:00:00Z'),
    audiencia: { grupos: [{ id: 'g1', codigo: 'A1' }] },
  });
  expect(aviso).toMatchObject({ audiencia: 'todos', fin: undefined, editable: false });
});

test('listEvents devuelve null si la base aún no tiene calendario, y falla con otros errores', async () => {
  responder(null, 'PGRST202');
  expect(await listEvents(desde, hasta)).toBeNull();
  responder(null, '500');
  await expect(listEvents(desde, hasta)).rejects.toThrow('No pudimos cargar el calendario');
});

test('listEventGroups solo pide activos y dice el curso si el código se repite', async () => {
  responder([
    { id: '1', code: 'A1', courses: { name: 'Medicina' } },
    { id: '2', code: 'A1', courses: { name: 'Ingeniería' } },
    { id: '3', code: 'B1', courses: { name: 'Medicina' } },
  ]);
  expect((await listEventGroups()).map(g => g.codigo)).toEqual(['A1 (Medicina)', 'A1 (Ingeniería)', 'B1']);
  expect(fake.chain.eq).toHaveBeenCalledWith('status', 'active');
  responder(null, '500');
  await expect(listEventGroups()).rejects.toThrow('No pudimos cargar');
});

test('saveEvent manda los grupos solo si la audiencia es por grupos', async () => {
  const datos = { tipo: 'evento', titulo: 'Repaso', descripcion: '', inicio: desde, fin: hasta, audiencia: { grupos: [{ id: 'g1', codigo: 'A1' }] } };
  await saveEvent(datos, 'e1');
  expect(fake.supabase.rpc).toHaveBeenLastCalledWith('save_calendar_event', {
    p_kind: 'evento', p_title: 'Repaso', p_description: null, p_audience: 'grupos', p_group_ids: ['g1'],
    p_starts_at: desde.toISOString(), p_ends_at: hasta.toISOString(), p_event_id: 'e1',
  });
  await saveEvent({ ...datos, fin: undefined, audiencia: 'todos' });
  expect(fake.supabase.rpc.mock.lastCall[1]).toMatchObject({ p_audience: 'todos', p_group_ids: [], p_ends_at: null, p_event_id: null });
});

test('un quiz o simulador se asigna, con su evaluación y sus grupos', async () => {
  const datos = { tipo: 'quiz', titulo: 'Biología', descripcion: '', evaluacionId: 'ev1', inicio: desde, fin: hasta, audiencia: { grupos: [{ id: 'g1', codigo: 'A1' }] } };
  await saveEvent(datos, 'e1');
  expect(fake.supabase.rpc).toHaveBeenLastCalledWith('assign_evaluation', {
    p_evaluation_id: 'ev1', p_group_ids: ['g1'], p_opens_at: desde.toISOString(), p_closes_at: hasta.toISOString(), p_event_id: 'e1',
  });
  responder(null, 'CA057');
  await expect(saveEvent(datos)).rejects.toThrow('ya tiene esta evaluación');
  responder(null, 'CA058');
  await expect(saveEvent(datos)).rejects.toThrow('no puede abrir esta evaluación');

  responder([{ ...fila, kind: 'quiz', evaluation_id: 'ev1', attempt_count: 3 }]);
  expect((await listEvents(desde, hasta))[0]).toMatchObject({ tipo: 'quiz', evaluacionId: 'ev1', intentos: 3 });
});

test('los errores de la base se explican', async () => {
  const datos = { tipo: 'aviso', titulo: 'x', descripcion: '', inicio: desde, audiencia: 'todos' };
  responder(null, 'CA053');
  await expect(saveEvent(datos)).rejects.toThrow('Elige al menos un grupo.');
  responder(null, 'otro');
  await expect(saveEvent(datos)).rejects.toThrow('No se pudo guardar');
  responder(null, '42501');
  await expect(deleteEvent('e1')).rejects.toThrow('No tienes permiso');
  responder(null, 'otro');
  await expect(deleteEvent('e1')).rejects.toThrow('No se pudo eliminar');
});
