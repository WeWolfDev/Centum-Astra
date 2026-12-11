// Términos de uso y firma del adulto responsable (#62). El bloqueo lo hace la
// base: con algo pendiente, RLS le niega todo a la cuenta. Aquí solo se lee qué
// falta para mostrar la pantalla correcta.
import { supabase } from './supabaseClient';

const LOAD_ERROR = 'No pudimos cargar la información. Intenta de nuevo.';
const ACTION_ERROR = 'No se pudo completar la acción. Intenta de nuevo.';
const BUCKET = 'terminos';
// AvisoEnlaceArchivo avisa que el enlace vence en 5 minutos.
const SIGNED_URL_SECONDS = 300;

export const TIPOS_FIRMA = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_FIRMA_BYTES = 50 * 1024 * 1024;

const MENSAJES = {
  CA041: 'Los términos cambiaron mientras los leías. Revisa la versión nueva.',
  CA042: 'Escribe el texto de los términos.',
  CA043: 'Solo un alumno puede ser menor de edad.',
  CA044: 'No encontramos el documento firmado. Súbelo de nuevo.',
};

function mensajeDeError(error) {
  return MENSAJES[error?.code] ?? ACTION_ERROR;
}

export const SIN_PENDIENTES = { terminos: null, firmaPendiente: false };

/**
 * Lo que le falta a la cuenta con sesión: `terminos` es la versión vigente si
 * no la ha aceptado, y `firmaPendiente` si es menor sin firma registrada.
 */
export async function getMyAccess() {
  const { data, error } = await supabase.rpc('my_access_status');
  if (error) throw new Error(LOAD_ERROR);
  const fila = data?.[0];
  if (!fila) return SIN_PENDIENTES;
  return {
    terminos: fila.terms_pending
      ? { id: fila.terms_version_id, version: fila.terms_version, texto: fila.terms_body }
      : null,
    firmaPendiente: Boolean(fila.signature_pending),
  };
}

export async function acceptTerms(versionId) {
  const { error } = await supabase.rpc('accept_terms', { target_version: versionId });
  if (error) throw new Error(mensajeDeError(error));
}

/** Versión vigente, o null si el administrador no ha publicado ninguna. */
export async function getCurrentTerms() {
  const { data, error } = await supabase
    .from('terms_versions')
    .select('id, version, body, published_at')
    .order('version', { ascending: false })
    .limit(1);
  if (error) throw new Error(LOAD_ERROR);
  const v = data?.[0];
  return v ? { id: v.id, version: v.version, texto: v.body, publicadaEl: v.published_at } : null;
}

export async function publishTerms(texto) {
  if (!texto.trim()) throw new Error(MENSAJES.CA042);
  const { error } = await supabase.rpc('publish_terms', { new_body: texto });
  if (error) throw new Error(mensajeDeError(error));
}

export async function listAccessPending() {
  const { data, error } = await supabase.rpc('list_access_pending');
  if (error) throw new Error(LOAD_ERROR);
  return (data ?? []).map(p => ({
    id: p.id,
    name: p.full_name?.trim() || p.email,
    email: p.email,
    role: p.role,
    esMenor: p.is_minor,
    terminosPendientes: p.terms_pending,
    firmaPendiente: p.signature_pending,
  }));
}

/** Si el alumno es menor y, en ese caso, dónde está su escaneo firmado. */
export async function getStudentConsent(studentId) {
  const [perfil, firma] = await Promise.all([
    supabase.from('profiles').select('is_minor').eq('id', studentId).maybeSingle(),
    supabase.from('guardian_signatures').select('storage_path, registered_at').eq('student_id', studentId).maybeSingle(),
  ]);
  if (perfil.error || firma.error) throw new Error(LOAD_ERROR);
  return {
    esMenor: Boolean(perfil.data?.is_minor),
    firma: firma.data ? { ruta: firma.data.storage_path, registradaEl: firma.data.registered_at } : null,
  };
}

export async function setStudentMinor(studentId, esMenor) {
  const { error } = await supabase.rpc('set_student_minor', { target_student: studentId, minor: esMenor });
  if (error) throw new Error(mensajeDeError(error));
}

export function validarFirma(archivo) {
  if (!TIPOS_FIRMA.includes(archivo.type)) throw new Error('El documento debe ser PDF, JPG, PNG o WebP.');
  if (archivo.size > MAX_FIRMA_BYTES) throw new Error('El documento pesa más de 50 MB.');
}

/**
 * Sube el escaneo con un nombre nuevo y lo registra. Si el registro falla se
 * borra lo subido; si sale bien se borra el escaneo anterior.
 */
export async function uploadGuardianSignature(studentId, archivo, anterior = null) {
  validarFirma(archivo);
  const extension = archivo.type === 'application/pdf' ? 'pdf' : archivo.type.split('/')[1].replace('jpeg', 'jpg');
  const ruta = `${studentId}/${Date.now()}.${extension}`;
  const { error: subida } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, archivo, { contentType: archivo.type, upsert: false });
  if (subida) throw new Error('No se pudo subir el documento. Intenta de nuevo.');

  const { error } = await supabase.rpc('register_guardian_signature', { target_student: studentId, object_path: ruta });
  if (error) {
    await supabase.storage.from(BUCKET).remove([ruta]);
    throw new Error(mensajeDeError(error));
  }
  if (anterior && anterior !== ruta) await supabase.storage.from(BUCKET).remove([anterior]);
}

export async function signatureUrl(ruta) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) throw new Error('No se pudo abrir el documento.');
  return data.signedUrl;
}

/**
 * Guarda lo que el administrador cambió en el diálogo del alumno. La firma se
 * registra antes de marcarlo como menor, para no dejarlo fuera entre un paso y otro.
 */
export async function saveStudentConsent(studentId, { antes, esMenor, archivo }) {
  if (archivo) await uploadGuardianSignature(studentId, archivo, antes.firma?.ruta ?? null);
  if (esMenor !== antes.esMenor) await setStudentMinor(studentId, esMenor);
}
