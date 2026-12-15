// Comprobantes de pago (#53). La plataforma no cobra en línea: el alumno sube
// su comprobante y un administrador lo aprueba o lo rechaza. El monto y quién
// puede revisar los decide la base; aquí solo se arma y se lee.
import { supabase } from './supabaseClient';

const LOAD_ERROR = 'No pudimos cargar los pagos. Intenta de nuevo.';
const ACTION_ERROR = 'No se pudo completar la acción. Intenta de nuevo.';
const BUCKET = 'comprobantes';
// AvisoEnlaceArchivo avisa que el enlace vence en 5 minutos.
const SIGNED_URL_SECONDS = 300;

export const TIPOS_COMPROBANTE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_COMPROBANTE_BYTES = 10 * 1024 * 1024;

const MENSAJES = {
  CA045: 'Ya enviaste un comprobante para ese pago. Espera a que lo revisen.',
  CA046: 'La fecha de pago no puede ser futura.',
  CA047: 'Elige una opción y un número de pago válidos.',
  CA048: 'No encontramos el comprobante. Súbelo de nuevo.',
  CA049: 'Ese comprobante ya fue revisado.',
  CA050: 'Escribe el motivo del rechazo.',
};

function mensajeDeError(error) {
  return MENSAJES[error?.code] ?? ACTION_ERROR;
}

const COLUMNAS =
  'id, option_id, installment, amount, paid_on, reference, storage_path, status, ' +
  'submitted_at, reviewed_at, review_note, option:payment_options(label, installments)';

function aComprobante(fila) {
  return {
    id: fila.id,
    opcion: fila.option?.label ?? fila.option_id,
    pago: etiquetaPago(fila.installment, fila.option?.installments ?? 1),
    monto: Number(fila.amount),
    fechaPago: fila.paid_on,
    referencia: fila.reference ?? '',
    ruta: fila.storage_path,
    estado: fila.status,
    enviadoEl: fila.submitted_at,
    revisadoEl: fila.reviewed_at,
    nota: fila.review_note ?? '',
    ...(fila.student && {
      alumno: { nombre: fila.student.full_name?.trim() || fila.student.email, email: fila.student.email },
    }),
  };
}

/** "Pago único" o "Pago 2 de 3"; el primero de las mensualidades incluye la inscripción. */
export function etiquetaPago(numero, total) {
  if (total === 1) return 'Pago único';
  return `Pago ${numero} de ${total}${numero === 1 ? ' (incluye inscripción)' : ''}`;
}

// paid_on llega como 'AAAA-MM-DD': se lee como fecha de calendario, sin zona horaria.
export function fechaPago(dia) {
  const [anio, mes, d] = dia.split('-').map(Number);
  return new Date(anio, mes - 1, d).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function fechaHora(iso) {
  return new Date(iso).toLocaleDateString('es-MX', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Merida',
  });
}

export function formatoMonto(monto) {
  return monto.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
}

export async function getPaymentOptions() {
  const { data, error } = await supabase
    .from('payment_options')
    .select('id, label, amount, installments')
    .order('position');
  if (error) throw new Error(LOAD_ERROR);
  return (data ?? []).map(o => ({ id: o.id, label: o.label, monto: Number(o.amount), pagos: o.installments }));
}

/** Comprobantes de quien tiene la sesión; la RLS solo le deja ver los suyos. */
export async function listMyReceipts() {
  const { data, error } = await supabase
    .from('payment_receipts')
    .select(COLUMNAS)
    .order('submitted_at', { ascending: false });
  if (error) throw new Error(LOAD_ERROR);
  return (data ?? []).map(aComprobante);
}

/** Bandeja del administrador: los pendientes, del más antiguo al más nuevo. */
export async function listReceipts(estado) {
  const { data, error } = await supabase
    .from('payment_receipts')
    .select(`${COLUMNAS}, student:profiles!payment_receipts_student_id_fkey(full_name, email)`)
    .eq('status', estado)
    .order('submitted_at', { ascending: estado === 'pending' });
  if (error) throw new Error(LOAD_ERROR);
  return (data ?? []).map(aComprobante);
}

export function validarComprobante(archivo) {
  if (!TIPOS_COMPROBANTE.includes(archivo.type)) throw new Error('El comprobante debe ser PDF, JPG, PNG o WebP.');
  if (archivo.size > MAX_COMPROBANTE_BYTES) throw new Error('El comprobante pesa más de 10 MB.');
}

/**
 * Sube el archivo a la carpeta del alumno y registra el comprobante. Si el
 * registro falla, borra lo subido para no dejar archivos sueltos.
 */
export async function submitReceipt(studentId, { opcion, pago, fecha, referencia }, archivo) {
  validarComprobante(archivo);
  const extension = archivo.type === 'application/pdf' ? 'pdf' : archivo.type.split('/')[1].replace('jpeg', 'jpg');
  const ruta = `${studentId}/${crypto.randomUUID()}.${extension}`;
  const { error: subida } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, archivo, { contentType: archivo.type, upsert: false });
  if (subida) throw new Error('No se pudo subir el comprobante. Intenta de nuevo.');

  const { error } = await supabase.rpc('submit_payment_receipt', {
    option: opcion,
    installment_number: pago,
    paid_date: fecha,
    payment_reference: referencia?.trim() || null,
    object_path: ruta,
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove([ruta]);
    throw new Error(mensajeDeError(error));
  }
}

export async function reviewReceipt(id, aprobar, nota = '') {
  if (!aprobar && !nota.trim()) throw new Error(MENSAJES.CA050);
  const { error } = await supabase.rpc('review_payment_receipt', {
    target_receipt: id,
    approve: aprobar,
    note: nota.trim() || null,
  });
  if (error) throw new Error(mensajeDeError(error));
}

export async function receiptUrl(ruta) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) throw new Error('No se pudo abrir el comprobante.');
  return data.signedUrl;
}
