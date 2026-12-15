import { beforeEach, describe, expect, test, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const respuestas = [];
  const chain = {
    select: () => chain,
    maybeSingle: () => Promise.resolve(respuestas.shift() ?? { data: null, error: null }),
  };
  const rpc = vi.fn(async () => respuestas.shift() ?? { data: null, error: null });
  return { respuestas, rpc, supabase: { rpc, from: vi.fn(() => chain) } };
});

vi.mock('./supabaseClient', () => ({ supabase: fake.supabase }));

const { clearMyGoal, getMyGoal, saveMyGoal, validarMeta } = await import('./metaService');

beforeEach(() => {
  fake.respuestas.length = 0;
  fake.rpc.mockClear();
});

describe('validarMeta', () => {
  test('limpia la facultad y acepta la escala de 700 a 1300', () => {
    expect(validarMeta({ facultad: '  Medicina ', puntaje: 700 })).toEqual({ facultad: 'Medicina', puntaje: 700 });
    expect(validarMeta({ facultad: 'Medicina', puntaje: 1300 }).puntaje).toBe(1300);
  });

  test('pide la facultad y una meta entera dentro de la escala', () => {
    expect(() => validarMeta({ facultad: '   ', puntaje: 1000 })).toThrow('facultad');
    expect(() => validarMeta({ facultad: 'x'.repeat(121), puntaje: 1000 })).toThrow('facultad');
    expect(() => validarMeta({ facultad: 'Medicina', puntaje: 699 })).toThrow('entre 700 y 1300');
    expect(() => validarMeta({ facultad: 'Medicina', puntaje: 1100.5 })).toThrow('entre 700 y 1300');
    expect(() => validarMeta({ facultad: 'Medicina', puntaje: Number.NaN })).toThrow('entre 700 y 1300');
  });
});

test('getMyGoal devuelve null si el alumno no tiene meta', async () => {
  expect(await getMyGoal()).toBeNull();
  fake.respuestas.push({ data: { faculty: 'Derecho', target_score: 1000 }, error: null });
  expect(await getMyGoal()).toEqual({ facultad: 'Derecho', puntaje: 1000 });
  fake.respuestas.push({ data: null, error: { message: 'x' } });
  await expect(getMyGoal()).rejects.toThrow('No pudimos cargar tu meta');
});

test('saveMyGoal manda la meta limpia y traduce los errores de la base', async () => {
  fake.respuestas.push({ data: { faculty: 'Medicina', target_score: 1180 }, error: null });
  expect(await saveMyGoal({ facultad: ' Medicina ', puntaje: 1180 })).toEqual({ facultad: 'Medicina', puntaje: 1180 });
  expect(fake.rpc).toHaveBeenCalledWith('set_my_goal', { faculty_name: 'Medicina', target: 1180 });

  fake.respuestas.push({ data: null, error: { code: '42501' } });
  await expect(saveMyGoal({ facultad: 'Medicina', puntaje: 1180 })).rejects.toThrow('No se pudo guardar');
  fake.respuestas.push({ data: null, error: { code: 'CA052' } });
  await expect(saveMyGoal({ facultad: 'Medicina', puntaje: 1180 })).rejects.toThrow('entre 700 y 1300');
});

test('clearMyGoal quita la meta', async () => {
  await clearMyGoal();
  expect(fake.rpc).toHaveBeenCalledWith('clear_my_goal');
  fake.respuestas.push({ data: null, error: { message: 'x' } });
  await expect(clearMyGoal()).rejects.toThrow('No se pudo guardar');
});
