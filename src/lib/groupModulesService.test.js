import { beforeEach, describe, expect, test, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const calls = { rpc: [] };
  const respuestas = { modules: { data: [], error: null }, group_modules: { data: [], error: null }, escritura: { error: null } };
  const lectura = tabla => {
    const chain = {
      eq: () => chain,
      order: () => chain,
      then: (ok, ko) => Promise.resolve(respuestas[tabla]).then(ok, ko),
    };
    return chain;
  };
  const from = vi.fn(tabla => ({ select: () => lectura(tabla) }));
  const rpc = vi.fn((nombre, args) => { calls.rpc.push([nombre, args]); return Promise.resolve(respuestas.escritura); });
  return { calls, respuestas, supabase: { from, rpc } };
});

vi.mock('./supabaseClient', () => ({ supabase: fake.supabase }));

const { loadGroupModules, setGroupModules } = await import('./groupModulesService');

const GRUPO = { id: 'g1', courseId: 'c1' };

beforeEach(() => {
  fake.calls.rpc.length = 0;
  fake.respuestas.modules = { data: [], error: null };
  fake.respuestas.group_modules = { data: [], error: null };
  fake.respuestas.escritura = { error: null };
});

describe('loadGroupModules', () => {
  test('devuelve los módulos y los habilitados', async () => {
    fake.respuestas.modules.data = [{ id: 'm1', title: 'Álgebra' }];
    fake.respuestas.group_modules.data = [{ module_id: 'm1' }];
    await expect(loadGroupModules(GRUPO)).resolves.toEqual({
      modules: [{ id: 'm1', title: 'Álgebra' }],
      enabled: ['m1'],
    });
  });

  test('informa un error de carga', async () => {
    fake.respuestas.group_modules = { data: null, error: { message: 'x' } };
    await expect(loadGroupModules(GRUPO)).rejects.toThrow(/cargar los módulos/);
  });
});

describe('setGroupModules', () => {
  test('cambia los módulos en una sola llamada a la base', async () => {
    await setGroupModules(GRUPO, ['m1', 'm2'], ['m2', 'm3']);
    expect(fake.calls.rpc).toEqual([['set_group_modules', { target_group: 'g1', module_ids: ['m2', 'm3'] }]]);
  });

  test('también para dejar el grupo sin módulos', async () => {
    await setGroupModules(GRUPO, ['m1'], []);
    expect(fake.calls.rpc).toEqual([['set_group_modules', { target_group: 'g1', module_ids: [] }]]);
  });

  test('no escribe si no hay cambios, aunque cambie el orden', async () => {
    await setGroupModules(GRUPO, ['m1', 'm2'], ['m2', 'm1']);
    expect(fake.calls.rpc).toHaveLength(0);
  });

  test('informa un error al guardar', async () => {
    fake.respuestas.escritura = { error: { message: 'x' } };
    await expect(setGroupModules(GRUPO, [], ['m1'])).rejects.toThrow(/guardar los módulos/);
  });
});
