import { beforeEach, describe, expect, test, vi } from 'vitest';

const fake = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('./supabaseClient', () => ({ supabase: { rpc: fake.rpc } }));

const { SIN_ESTRELLAS, getMyStars } = await import('./estrellasService');

beforeEach(() => fake.rpc.mockReset());

describe('getMyStars', () => {
  test('traduce lo que calcula la base', async () => {
    fake.rpc.mockResolvedValue({ data: [{ total: 7, streak: 3, earned_today: true }], error: null });
    expect(await getMyStars()).toEqual({ total: 7, racha: 3, ganadaHoy: true });
    expect(fake.rpc).toHaveBeenCalledWith('my_stars');
  });

  test('sin fila (no es alumno) no hay estrellas', async () => {
    fake.rpc.mockResolvedValue({ data: [], error: null });
    expect(await getMyStars()).toBe(SIN_ESTRELLAS);
  });

  test('si falla, da un mensaje para la persona', async () => {
    fake.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(getMyStars()).rejects.toThrow('No pudimos cargar tus estrellas.');
  });
});
