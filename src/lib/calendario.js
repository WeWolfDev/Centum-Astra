// Reglas del calendario (#136), sin React. `puedeVer` y `puedeEditar` son solo
// para los eventos de ejemplo: con cuentas reales decide la base (#135).
//
// Evento: { id, tipo, titulo, descripcion?, inicio, fin?, editable,
// audiencia: 'todos' | 'profesores' | { grupos: [{ id, codigo }] }, evaluacionId?, intentos? }
import { fechaLocal } from './estrellas';

export const TIPOS_EVENTO = { quiz: 'Quiz', simulador: 'Simulador', aviso: 'Aviso', evento: 'Evento' };

/** Un quiz o simulador abre y cierra, y tiene una sección a la que ir. */
export const esEvaluacion = ({ tipo }) => tipo === 'quiz' || tipo === 'simulador';

/** ¿Le toca este evento a la persona? `grupos` son los que tiene o en los que está. */
export function puedeVer(evento, { rol, grupos }) {
  const { audiencia } = evento;
  if (rol === 'admin' || audiencia === 'todos') return true;
  if (audiencia === 'profesores') return rol === 'teacher';
  return audiencia.grupos.some(g => grupos.some(suyo => suyo.id === g.id));
}

/** El administrador cambia todo; el profesor, solo lo que creó; el alumno, nada. */
export function puedeEditar(evento, { rol, email }) {
  return rol === 'admin' || (rol === 'teacher' && evento.creadoPor === email);
}

/** "Todos", "Solo profesores" o "Grupos A1 y A2". */
export function textoAudiencia(audiencia) {
  if (audiencia === 'todos') return 'Todos';
  if (audiencia === 'profesores') return 'Solo profesores';
  const { grupos } = audiencia;
  return `${grupos.length === 1 ? 'Grupo' : 'Grupos'} ${new Intl.ListFormat('es-MX').format(grupos.map(g => g.codigo))}`;
}

/** Aviso antes de tocar una evaluación contestada, o '' si nadie la ha contestado. */
export function textoIntentos({ intentos = 0 }) {
  if (!intentos) return '';
  return intentos === 1 ? '1 alumno ya lo contestó.' : `${intentos} alumnos ya lo contestaron.`;
}

const HORA = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true });

/** Fecha en dd/mm/aaaa, igual en toda la app (RNF-U-13). */
export function fechaCorta(fecha) {
  const [anio, mes, dia] = fechaLocal(fecha).split('-');
  return `${dia}/${mes}/${anio}`;
}

/** "25/12/2026, 8:00 p.m." */
export const fechaHora = fecha => `${fechaCorta(fecha)}, ${HORA.format(fecha)}`;

/** Medianoche local de un día 'aaaa-mm-dd'. */
export function fechaDeDia(dia) {
  const [anio, mes, numero] = dia.split('-').map(Number);
  return new Date(anio, mes - 1, numero);
}

/** "Diciembre 2026" */
export function nombreMes(fecha) {
  const texto = fecha.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return texto[0].toUpperCase() + texto.slice(1);
}

/** Nombre de un día para lector de pantalla: "22 de diciembre, 1 actividad". */
export function nombreDia(fecha, cuantas) {
  const nombre = fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
  return cuantas ? `${nombre}, ${cuantas} ${cuantas === 1 ? 'actividad' : 'actividades'}` : nombre;
}

/**
 * Lo que se marca en el calendario. Una evaluación con apertura y cierre marca
 * el día que abre y el que cierra; si es el mismo, una sola vez. Ordenado por
 * fecha; `hasta` es cuando deja de contar como próxima.
 */
export function marcas(eventos) {
  return eventos
    .flatMap(evento => {
      const { inicio, fin } = evento;
      if (!fin) return [{ evento, momento: 'inicia', fecha: inicio }];
      if (fechaLocal(inicio) === fechaLocal(fin)) return [{ evento, momento: 'ventana', fecha: inicio, hasta: fin }];
      return [{ evento, momento: 'abre', fecha: inicio }, { evento, momento: 'cierra', fecha: fin }];
    })
    .map(m => ({ hasta: m.fecha, ...m, id: `${m.evento.id}-${m.momento}`, dia: fechaLocal(m.fecha) }))
    .sort((a, b) => a.fecha - b.fecha);
}

const VERBOS = { abre: ['Abre', 'Abrió'], cierra: ['Cierra', 'Cerró'], inicia: ['', ''] };

/** "Hoy · Cierra 8:00 p.m." o "26/12/2026 · 8:00 a.m. a 12:00 p.m." */
export function detalleMarca({ momento, fecha, hasta, dia }, ahora) {
  const cuando = dia === fechaLocal(ahora) ? 'Hoy' : fechaCorta(fecha);
  if (momento === 'ventana') return `${cuando} · ${HORA.format(fecha)} a ${HORA.format(hasta)}`;
  const verbo = VERBOS[momento][fecha < ahora ? 1 : 0];
  return `${cuando} · ${verbo ? `${verbo} ` : ''}${HORA.format(fecha)}`;
}

/** ¿Se puede empezar ahora? Fuera de su ventana, solo se informa. */
export function estaAbierta(evento, ahora) {
  return evento.inicio <= ahora && (!evento.fin || ahora < evento.fin);
}

export const SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** Lo que el alumno necesita saber de las fechas: "Abre el 25/12/2026, 8:00 a.m." */
export function textoVentana(evento, ahora) {
  if (ahora < evento.inicio) return `Abre el ${fechaHora(evento.inicio)}`;
  return `${ahora < evento.fin ? 'Cierra' : 'Cerró'} el ${fechaHora(evento.fin)}`;
}

/** Días de un mes en semanas de lunes a domingo; `null` son los huecos. */
export function cuadricula(anio, mes) {
  const hueco = (new Date(anio, mes, 1).getDay() + 6) % 7;
  const total = new Date(anio, mes + 1, 0).getDate();
  return [
    ...Array.from({ length: hueco }, () => null),
    ...Array.from({ length: total }, (_, i) => new Date(anio, mes, i + 1)),
  ];
}
