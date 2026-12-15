import { beforeEach, describe, expect, test, vi } from 'vitest';

// Simula supabase.rpc(), supabase.from() y Storage; responde en orden.
const fake = vi.hoisted(() => {
  const respuestas = [];
  const consultas = [];
  function from(tabla) {
    const q = { tabla, llamadas: [] };
    consultas.push(q);
    const chain = {
      then: (ok, ko) => Promise.resolve(respuestas.shift() ?? { data: null, error: null }).then(ok, ko),
    };
    ['select', 'eq', 'order'].forEach(metodo => {
      chain[metodo] = (...args) => { q.llamadas.push([metodo, ...args]); return chain; };
    });
    return chain;
  }
  const storage = { subidas: [], borrados: [], errorSubida: null };
  const bucket = {
    upload: vi.fn(async (ruta, archivo, opciones) => { storage.subidas.push([ruta, archivo, opciones]); return { error: storage.errorSubida }; }),
    remove: vi.fn(async rutas => { storage.borrados.push(...rutas); return { error: null }; }),
    createSignedUrl: vi.fn(async () => ({ data: { signedUrl: 'https://x/firmada' }, error: null })),
  };
  const rpc = vi.fn(async () => respuestas.shift() ?? { data: null, error: null });
  return { respuestas, consultas, storage, rpc, supabase: { rpc, from: vi.fn(from), storage: { from: vi.fn(() => bucket) } } };
});

vi.mock('./supabaseClient', () => ({ supabase: fake.supabase }));

const {
  etiquetaPago,
  fechaPago,
  formatoMonto,
  getPaymentOptions,
  listMyReceipts,
  listReceipts,
  receiptUrl,
  reviewReceipt,
  submitReceipt,
  validarComprobante,
} = await import('./pagosService');

const pdf = (size = 1000) => ({ type: 'application/pdf', size });
const FORM = { opcion: 'mensualidad_1000', pago: 2, fecha: '2026-12-01', referencia: '  REF-9 ' };

beforeEach(() => {
  fake.respuestas.length = 0;
  fake.consultas.length = 0;
  fake.storage.subidas.length = 0;
  fake.storage.borrados.length = 0;
  fake.storage.errorSubida = null;
  fake.rpc.mockClear();
});

test('etiquetaPago distingue el pago único y marca la inscripción en el primero', () => {
  expect(etiquetaPago(1, 1)).toBe('Pago único');
  expect(etiquetaPago(1, 3)).toBe('Pago 1 de 3 (incluye inscripción)');
  expect(etiquetaPago(3, 3)).toBe('Pago 3 de 3');
});

test('fechaPago lee el día del calendario sin correrlo por la zona horaria', () => {
  expect(fechaPago('2026-12-01')).toBe('1 de diciembre de 2026');
});

test('formatoMonto usa pesos sin centavos', () => {
  expect(formatoMonto(4500).replace(/\s/g, ' ')).toBe('$4,500');
});

test('getPaymentOptions convierte el monto a número', async () => {
  fake.respuestas.push({ data: [{ id: 'curso_completo', label: 'Curso completo', amount: '4500.00', installments: 1 }], error: null });
  expect(await getPaymentOptions()).toEqual([{ id: 'curso_completo', label: 'Curso completo', monto: 4500, pagos: 1 }]);
});

describe('listados', () => {
  const fila = {
    id: 'r1', option_id: 'mensualidad_1000', installment: 1, amount: '1000.00', paid_on: '2026-12-01',
    reference: null, storage_path: 'a/x.pdf', status: 'rejected', submitted_at: '2026-12-02T10:00:00Z',
    reviewed_at: '2026-12-03T10:00:00Z', review_note: 'No se lee',
    option: { label: 'Mensualidad de $1,000', installments: 3 },
  };

  test('listMyReceipts arma cada comprobante', async () => {
    fake.respuestas.push({ data: [fila], error: null });
    const [c] = await listMyReceipts();
    expect(c).toMatchObject({
      opcion: 'Mensualidad de $1,000', pago: 'Pago 1 de 3 (incluye inscripción)', monto: 1000,
      referencia: '', estado: 'rejected', nota: 'No se lee',
    });
    expect(c.alumno).toBeUndefined();
  });

  test('listReceipts filtra por estado y ordena los pendientes del más antiguo', async () => {
    fake.respuestas.push({ data: [{ ...fila, student: { full_name: ' ', email: 'ana@x.mx' } }], error: null });
    const [c] = await listReceipts('pending');
    expect(c.alumno).toEqual({ nombre: 'ana@x.mx', email: 'ana@x.mx' });
    const llamadas = fake.consultas[0].llamadas;
    expect(llamadas).toContainEqual(['eq', 'status', 'pending']);
    expect(llamadas).toContainEqual(['order', 'submitted_at', { ascending: true }]);
  });

  test('un error de lectura da un mensaje para la pantalla', async () => {
    fake.respuestas.push({ data: null, error: { message: 'x' } });
    await expect(listMyReceipts()).rejects.toThrow('No pudimos cargar los pagos');
  });
});

describe('submitReceipt', () => {
  test('rechaza tipos y tamaños no permitidos antes de subir', () => {
    expect(() => validarComprobante({ type: 'application/zip', size: 10 })).toThrow('PDF, JPG, PNG o WebP');
    expect(() => validarComprobante(pdf(11 * 1024 * 1024))).toThrow('10 MB');
  });

  test('sube a la carpeta del alumno y registra el comprobante', async () => {
    await submitReceipt('alumno-1', FORM, pdf());
    const [ruta] = fake.storage.subidas[0];
    expect(ruta).toMatch(/^alumno-1\/[\w-]+\.pdf$/);
    expect(fake.rpc).toHaveBeenCalledWith('submit_payment_receipt', {
      option: 'mensualidad_1000', installment_number: 2, paid_date: '2026-12-01',
      payment_reference: 'REF-9', object_path: ruta,
    });
    expect(fake.storage.borrados).toEqual([]);
  });

  test('si el registro falla, borra el archivo y explica el motivo', async () => {
    fake.respuestas.push({ data: null, error: { code: 'CA045' } });
    await expect(submitReceipt('alumno-1', FORM, pdf())).rejects.toThrow('Ya enviaste un comprobante');
    expect(fake.storage.borrados).toEqual([fake.storage.subidas[0][0]]);
  });

  test('si la subida falla, no intenta registrar', async () => {
    fake.storage.errorSubida = { message: 'x' };
    await expect(submitReceipt('alumno-1', FORM, pdf())).rejects.toThrow('No se pudo subir');
    expect(fake.rpc).not.toHaveBeenCalled();
  });
});

describe('reviewReceipt', () => {
  test('rechazar sin motivo no llama a la base', async () => {
    await expect(reviewReceipt('r1', false, '  ')).rejects.toThrow('motivo');
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  test('aprobar manda la decisión sin nota', async () => {
    await reviewReceipt('r1', true);
    expect(fake.rpc).toHaveBeenCalledWith('review_payment_receipt', { target_receipt: 'r1', approve: true, note: null });
  });

  test('traduce el error de comprobante ya revisado', async () => {
    fake.respuestas.push({ data: null, error: { code: 'CA049' } });
    await expect(reviewReceipt('r1', false, 'Borroso')).rejects.toThrow('ya fue revisado');
  });
});

test('receiptUrl pide una URL firmada', async () => {
  expect(await receiptUrl('a/x.pdf')).toBe('https://x/firmada');
});
