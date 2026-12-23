import { describe, expect, test } from 'vitest';
import { camposDe, camposDeAsignacion, camposNuevos, errores, eventoDe, gruposDisponibles } from './formularioEvento';

const ahora = new Date(2026, 11, 22, 10, 0);
const de = (...codigos) => codigos.map(codigo => ({ id: `id-${codigo}`, codigo }));
const profesor = { rol: 'teacher', grupos: de('A1', 'A2') };
const completo = { ...camposNuevos(profesor, '2026-12-24'), titulo: ' Repaso ', hora: '17:00', grupos: ['id-A1'] };
const revisar = (campos, esNuevo = true) => errores(campos, { ahora, esNuevo });

const quiz = {
  tipo: 'quiz', titulo: 'Biología', descripcion: '',
  inicio: new Date(2026, 11, 20, 8), fin: new Date(2026, 11, 22, 23, 59), audiencia: { grupos: de('A1') },
};

test('camposNuevos: el administrador empieza en todos y un solo grupo ya va elegido', () => {
  expect(camposNuevos({ rol: 'admin', grupos: de('A1', 'A2') })).toMatchObject({ para: 'todos', grupos: [] });
  expect(camposNuevos({ rol: 'teacher', grupos: de('A3') })).toMatchObject({ para: 'grupos', grupos: ['id-A3'] });
});

test('un evento pasa al formulario y regresa igual', () => {
  expect(camposDe(quiz)).toMatchObject({ dia: '2026-12-20', hora: '08:00', diaFin: '2026-12-22', horaFin: '23:59' });
  expect(eventoDe(camposDe(quiz), profesor.grupos)).toEqual(quiz);
});

test('eventoDe: un evento termina el mismo día y un aviso no termina', () => {
  expect(eventoDe({ ...completo, tipo: 'evento', horaFin: '18:00' }, profesor.grupos)).toMatchObject({ titulo: 'Repaso', fin: new Date(2026, 11, 24, 18) });
  expect(eventoDe({ ...completo, horaFin: '18:00' }, profesor.grupos).fin).toBeUndefined();
});

test('gruposDisponibles conserva un grupo del evento que ya no está activo', () => {
  const evento = { ...quiz, audiencia: { grupos: de('A1', 'Viejo') } };
  expect(gruposDisponibles({ evento }, profesor.grupos).map(g => g.codigo)).toEqual(['A1', 'A2', 'Viejo']);
  expect(gruposDisponibles({}, profesor.grupos)).toEqual(profesor.grupos);
});

test('una evaluación solo se asigna a grupos de su curso', () => {
  const grupos = [{ id: '1', codigo: 'A1', cursoId: 'c1' }, { id: '2', codigo: 'B1', cursoId: 'c2' }, { id: '3', codigo: 'A2', cursoId: 'c1' }];
  const codigos = lista => lista.map(g => g.codigo);
  expect(codigos(gruposDisponibles({ evaluacion: { cursoId: 'c1' } }, grupos))).toEqual(['A1', 'A2']);
  const evento = { ...quiz, audiencia: { grupos: [{ id: '3', codigo: 'A2' }] } };
  expect(codigos(gruposDisponibles({ evento }, grupos))).toEqual(['A1', 'A2']);
  expect(codigos(gruposDisponibles({ evento: { ...evento, tipo: 'aviso' } }, grupos))).toEqual(['A1', 'B1', 'A2']);
});

describe('errores', () => {
  test('uno completo no tiene', () => {
    expect(revisar(completo)).toEqual({});
  });

  test('pide lo que falta', () => {
    expect(Object.keys(revisar(camposNuevos(profesor)))).toEqual(['titulo', 'dia', 'hora', 'grupos']);
    expect(Object.keys(revisar({ ...camposDe(quiz), diaFin: '', horaFin: '' }, false))).toEqual(['diaFin', 'horaFin']);
  });

  test('uno nuevo no puede ser en el pasado; editar uno pasado sí', () => {
    expect(revisar({ ...completo, dia: '2026-12-21' })).toHaveProperty('dia', 'Esa fecha ya pasó.');
    expect(revisar({ ...completo, dia: '2026-12-22', hora: '09:00' })).toHaveProperty('hora', 'Esa hora ya pasó.');
    expect(revisar({ ...completo, dia: '2026-12-21' }, false)).toEqual({});
  });

  test('una asignación puede haber abierto ya, pero no estar cerrada', () => {
    const asignacion = {
      ...camposDeAsignacion({ tipo: 'quiz', titulo: 'Biología' }, { rol: 'admin', grupos: profesor.grupos }),
      dia: '2026-12-21', hora: '08:00', diaFin: '2026-12-22', horaFin: '20:00', grupos: ['id-A1'],
    };
    expect(asignacion.para).toBe('grupos');
    expect(revisar(asignacion)).toEqual({});
    expect(revisar({ ...asignacion, horaFin: '09:00' })).toEqual({ horaFin: 'Ese cierre ya pasó.' });
  });

  test('no puede terminar antes de empezar', () => {
    expect(revisar({ ...completo, tipo: 'evento', horaFin: '16:00' })).toHaveProperty('horaFin');
    expect(revisar({ ...camposDe(quiz), diaFin: '2026-12-19' }, false).horaFin).toMatch(/después de la apertura/);
  });
});
