// Pasa un evento del calendario a los campos del formulario y de regreso, y
// revisa que esté completo (#136). Los campos usan el formato de los inputs
// nativos: 'aaaa-mm-dd' y 'hh:mm', en la zona horaria de la persona.
import { esEvaluacion, fechaDeDia } from './calendario';
import { fechaLocal } from './estrellas';

export const LARGO_TITULO = 80;
export const LARGO_DESCRIPCION = 300;

const horaDe = fecha => `${String(fecha.getHours()).padStart(2, '0')}:${String(fecha.getMinutes()).padStart(2, '0')}`;

function momento(dia, hora) {
  if (!dia || !hora) return null;
  const [horas, minutos] = hora.split(':').map(Number);
  const fecha = fechaDeDia(dia);
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate(), horas, minutos);
}

/** Campos de un evento nuevo; `grupos` guarda sus ids. Con un solo grupo, ya va elegido. */
export function camposNuevos({ rol, grupos }, dia = '') {
  return {
    tipo: 'aviso', titulo: '', descripcion: '',
    dia, hora: '', diaFin: '', horaFin: '',
    para: rol === 'admin' ? 'todos' : 'grupos',
    grupos: grupos.length === 1 ? [grupos[0].id] : [],
  };
}

/** Campos para asignar un quiz o simulador, siempre por grupos. */
export function camposDeAsignacion({ tipo, titulo }, quien) {
  return { ...camposNuevos(quien), tipo, titulo, para: 'grupos' };
}

export function camposDe({ tipo, titulo, descripcion = '', inicio, fin, audiencia }) {
  const porGrupos = typeof audiencia === 'object';
  return {
    tipo, titulo, descripcion,
    dia: fechaLocal(inicio), hora: horaDe(inicio),
    diaFin: fin ? fechaLocal(fin) : '', horaFin: fin ? horaDe(fin) : '',
    para: porGrupos ? 'grupos' : audiencia,
    grupos: porGrupos ? audiencia.grupos.map(g => g.id) : [],
  };
}

/** Cierre de una evaluación, o fin de un evento el mismo día; un aviso no termina. */
function finDe(campos) {
  if (campos.tipo === 'aviso') return null;
  return momento(esEvaluacion(campos) ? campos.diaFin : campos.dia, campos.horaFin);
}

/**
 * Grupos que se pueden marcar: los de la persona y los que el evento ya tenga.
 * Una evaluación solo se asigna a grupos de su curso.
 */
export function gruposDisponibles({ evento, evaluacion }, todos) {
  const previos = typeof evento?.audiencia === 'object' ? evento.audiencia.grupos : [];
  const deEvaluacion = Boolean(evaluacion) || (Boolean(evento) && esEvaluacion(evento));
  const curso = evaluacion?.cursoId ?? todos.find(g => previos.some(p => p.id === g.id))?.cursoId;
  const propios = deEvaluacion && curso ? todos.filter(g => g.cursoId === curso) : todos;
  return [...propios, ...previos.filter(g => !propios.some(p => p.id === g.id))];
}

export function eventoDe(campos, disponibles) {
  return {
    tipo: campos.tipo,
    titulo: campos.titulo.trim(),
    descripcion: campos.descripcion.trim(),
    inicio: momento(campos.dia, campos.hora),
    fin: finDe(campos) ?? undefined,
    audiencia: campos.para === 'grupos' ? { grupos: disponibles.filter(g => campos.grupos.includes(g.id)) } : campos.para,
  };
}

/** Errores por campo; vacío si se puede guardar. Uno nuevo no puede haber pasado. */
export function errores(campos, { ahora, esNuevo }) {
  const lista = {};
  const evaluacion = esEvaluacion(campos);
  const inicio = momento(campos.dia, campos.hora);
  const fin = finDe(campos);

  if (!campos.titulo.trim()) lista.titulo = 'Escribe un título.';
  if (!campos.dia) lista.dia = 'Elige la fecha.';
  if (!campos.hora) lista.hora = 'Elige la hora.';
  // Una evaluación puede haber abierto ya; lo que no puede es estar cerrada.
  if (esNuevo && !evaluacion && inicio && inicio < ahora) {
    if (campos.dia < fechaLocal(ahora)) lista.dia = 'Esa fecha ya pasó.';
    else lista.hora = 'Esa hora ya pasó.';
  }
  if (evaluacion && !campos.diaFin) lista.diaFin = 'Elige la fecha de cierre.';
  if (evaluacion && !campos.horaFin) lista.horaFin = 'Elige la hora de cierre.';
  if (esNuevo && evaluacion && fin && fin <= ahora) lista.horaFin = 'Ese cierre ya pasó.';
  if (inicio && fin && fin <= inicio) {
    lista.horaFin = evaluacion ? 'El cierre debe ser después de la apertura.' : 'Debe terminar después de empezar.';
  }
  if (campos.para === 'grupos' && campos.grupos.length === 0) lista.grupos = 'Elige al menos un grupo.';
  return lista;
}
