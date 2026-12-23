// Reglas del calendario (#136), sin React. La base replicará la visibilidad con
// RLS (#135); aquí se usan con los eventos de ejemplo.
//
// Evento: { id, tipo: 'quiz' | 'simulador' | 'aviso', titulo, inicio, fin?,
// audiencia: 'todos' | 'profesores' | { grupos: [] }, evaluacionId? }
import { fechaLocal } from './estrellas';

export const TIPOS_EVENTO = { quiz: 'Quiz', simulador: 'Simulador', aviso: 'Aviso' };

/** ¿Le toca este evento a la persona? `grupos` son los que tiene o en los que está. */
export function puedeVer(evento, { rol, grupos }) {
  const { audiencia } = evento;
  if (rol === 'admin' || audiencia === 'todos') return true;
  if (audiencia === 'profesores') return rol === 'teacher';
  return audiencia.grupos.some(g => grupos.includes(g));
}

const HORA = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit', hour12: true });

/** Fecha en dd/mm/aaaa, igual en toda la app (RNF-U-13). */
export function fechaCorta(fecha) {
  const [anio, mes, dia] = fechaLocal(fecha).split('-');
  return `${dia}/${mes}/${anio}`;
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

/** Días de un mes en semanas de lunes a domingo; `null` son los huecos. */
export function cuadricula(anio, mes) {
  const hueco = (new Date(anio, mes, 1).getDay() + 6) % 7;
  const total = new Date(anio, mes + 1, 0).getDate();
  return [
    ...Array.from({ length: hueco }, () => null),
    ...Array.from({ length: total }, (_, i) => new Date(anio, mes, i + 1)),
  ];
}
