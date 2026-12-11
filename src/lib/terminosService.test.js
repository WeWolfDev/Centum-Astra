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
    ['select', 'eq', 'order', 'limit', 'maybeSingle'].forEach(metodo => {
      chain[metodo] = (...args) => { q.llamadas.push([metodo, ...args]); return chain; };
    });
    return chain;
  }
  const storage = { subidas: [], borrados: [], errorSubida: null, firmada: { data: { signedUrl: 'https://x/firmada' }, error: null } };
  const bucket = {
    upload: vi.fn(async (ruta, archivo, opciones) => { storage.subidas.push([ruta, archivo, opciones]); return { error: storage.errorSubida }; }),
    remove: vi.fn(async rutas => { storage.borrados.push(...rutas); return { error: null }; }),
    createSignedUrl: vi.fn(async () => storage.firmada),
  };
  const rpc = vi.fn(async () => respuestas.shift() ?? { data: null, error: null });
  return {
    respuestas,
    consultas,
    storage,
    rpc,
    supabase: { rpc, from: vi.fn(from), storage: { from: vi.fn(() => bucket) } },
  };
});

vi.mock('./supabaseClient', () => ({ supabase: fake.supabase }));

const {
  SIN_PENDIENTES,
  acceptTerms,
  getCurrentTerms,
  getMyAccess,
  getStudentConsent,
  listAccessPending,
  publishTerms,
  saveStudentConsent,
  signatureUrl,
  uploadGuardianSignature,
  validarFirma,
} = await import('./terminosService');

const PDF = new File(['%PDF'], 'firma.pdf', { type: 'application/pdf' });

beforeEach(() => {
  fake.respuestas.length = 0;
  fake.consultas.length = 0;
  fake.storage.subidas.length = 0;
  fake.storage.borrados.length = 0;
  fake.storage.errorSubida = null;
  fake.rpc.mockClear();
  vi.spyOn(Date, 'now').mockReturnValue(1700);
});

describe('getMyAccess', () => {
  test('devuelve los términos vigentes cuando faltan por aceptar', async () => {
    fake.respuestas.push({
      data: [{ terms_pending: true, signature_pending: false, terms_version_id: 'v2', terms_version: 2, terms_body: 'Reglas' }],
      error: null,
    });
    expect(await getMyAccess()).toEqual({
      terminos: { id: 'v2', version: 2, texto: 'Reglas' },
      firmaPendiente: false,
    });
    expect(fake.rpc).toHaveBeenCalledWith('my_access_status');
  });

  test('con los términos aceptados solo informa la firma pendiente', async () => {
    fake.respuestas.push({
      data: [{ terms_pending: false, signature_pending: true, terms_version_id: 'v2', terms_version: 2, terms_body: 'Reglas' }],
      error: null,
    });
    expect(await getMyAccess()).toEqual({ terminos: null, firmaPendiente: true });
  });

  test('sin fila no hay nada pendiente', async () => {
    fake.respuestas.push({ data: [], error: null });
    expect(await getMyAccess()).toBe(SIN_PENDIENTES);
  });

  test('si falla, da un mensaje para la persona', async () => {
    fake.respuestas.push({ data: null, error: { message: 'boom' } });
    await expect(getMyAccess()).rejects.toThrow('No pudimos cargar la información.');
  });
});

describe('aceptar y publicar', () => {
  test('acepta la versión indicada', async () => {
    await acceptTerms('v2');
    expect(fake.rpc).toHaveBeenCalledWith('accept_terms', { target_version: 'v2' });
  });

  test('explica que los términos cambiaron mientras se leían', async () => {
    fake.respuestas.push({ error: { code: 'CA041' } });
    await expect(acceptTerms('v1')).rejects.toThrow('Los términos cambiaron mientras los leías.');
  });

  test('no publica un texto vacío', async () => {
    await expect(publishTerms('  ')).rejects.toThrow('Escribe el texto de los términos.');
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  test('publica el texto', async () => {
    await publishTerms('Reglas');
    expect(fake.rpc).toHaveBeenCalledWith('publish_terms', { new_body: 'Reglas' });
  });

  test('un error desconocido da el mensaje genérico', async () => {
    fake.respuestas.push({ error: { code: '42501' } });
    await expect(publishTerms('Reglas')).rejects.toThrow('No se pudo completar la acción.');
  });

  test('lee la versión vigente o null', async () => {
    fake.respuestas.push({ data: [{ id: 'v3', version: 3, body: 'Reglas', published_at: '2026-12-01' }], error: null });
    expect(await getCurrentTerms()).toEqual({ id: 'v3', version: 3, texto: 'Reglas', publicadaEl: '2026-12-01' });
    expect(fake.consultas[0].llamadas).toContainEqual(['order', 'version', { ascending: false }]);
    fake.respuestas.push({ data: [], error: null });
    expect(await getCurrentTerms()).toBeNull();
  });
});

describe('pendientes y consentimiento', () => {
  test('lista las cuentas pendientes con su nombre o correo', async () => {
    fake.respuestas.push({
      data: [{ id: 'a1', full_name: ' ', email: 'ana@x.mx', role: 'student', is_minor: true, terms_pending: false, signature_pending: true }],
      error: null,
    });
    expect(await listAccessPending()).toEqual([
      { id: 'a1', name: 'ana@x.mx', email: 'ana@x.mx', role: 'student', esMenor: true, terminosPendientes: false, firmaPendiente: true },
    ]);
  });

  test('lee si el alumno es menor y su firma', async () => {
    fake.respuestas.push(
      { data: { is_minor: true }, error: null },
      { data: { storage_path: 'a1/1.pdf', registered_at: '2026-12-01' }, error: null },
    );
    expect(await getStudentConsent('a1')).toEqual({
      esMenor: true,
      firma: { ruta: 'a1/1.pdf', registradaEl: '2026-12-01' },
    });
  });

  test('valida tipo y tamaño del escaneo', () => {
    expect(() => validarFirma(PDF)).not.toThrow();
    expect(() => validarFirma(new File(['x'], 'a.txt', { type: 'text/plain' }))).toThrow('PDF, JPG, PNG o WebP');
    const grande = { type: 'image/png', size: 51 * 1024 * 1024 };
    expect(() => validarFirma(grande)).toThrow('más de 50 MB');
  });
});

describe('uploadGuardianSignature', () => {
  test('sube con nombre nuevo, registra y borra el anterior', async () => {
    await uploadGuardianSignature('a1', PDF, 'a1/1.pdf');
    expect(fake.storage.subidas[0][0]).toBe('a1/1700.pdf');
    expect(fake.rpc).toHaveBeenCalledWith('register_guardian_signature', { target_student: 'a1', object_path: 'a1/1700.pdf' });
    expect(fake.storage.borrados).toEqual(['a1/1.pdf']);
  });

  test('una foto JPEG se guarda como .jpg', async () => {
    await uploadGuardianSignature('a1', new File(['x'], 'f.jpeg', { type: 'image/jpeg' }));
    expect(fake.storage.subidas[0][0]).toBe('a1/1700.jpg');
    expect(fake.storage.borrados).toEqual([]);
  });

  test('si el registro falla, borra lo subido y conserva el anterior', async () => {
    fake.respuestas.push({ error: { code: 'CA044' } });
    await expect(uploadGuardianSignature('a1', PDF, 'a1/1.pdf')).rejects.toThrow('No encontramos el documento firmado.');
    expect(fake.storage.borrados).toEqual(['a1/1700.pdf']);
  });

  test('si la subida falla, no registra nada', async () => {
    fake.storage.errorSubida = { message: 'red' };
    await expect(uploadGuardianSignature('a1', PDF)).rejects.toThrow('No se pudo subir el documento.');
    expect(fake.rpc).not.toHaveBeenCalled();
  });

  test('abre el documento con una URL firmada', async () => {
    expect(await signatureUrl('a1/1.pdf')).toBe('https://x/firmada');
  });
});

describe('saveStudentConsent', () => {
  test('registra la firma antes de marcar al alumno como menor', async () => {
    await saveStudentConsent('a1', { antes: { esMenor: false, firma: null }, esMenor: true, archivo: PDF });
    expect(fake.rpc.mock.calls.map(c => c[0])).toEqual(['register_guardian_signature', 'set_student_minor']);
    expect(fake.rpc).toHaveBeenLastCalledWith('set_student_minor', { target_student: 'a1', minor: true });
  });

  test('sin archivo ni cambio no llama a la base', async () => {
    await saveStudentConsent('a1', { antes: { esMenor: true, firma: null }, esMenor: true, archivo: null });
    expect(fake.rpc).not.toHaveBeenCalled();
  });
});
