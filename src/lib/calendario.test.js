import { describe, expect, test } from 'vitest';
import { cuadricula, detalleMarca, estaAbierta, fechaCorta, marcas, puedeEditar, puedeVer, textoAudiencia, textoIntentos, textoVentana } from './calendario';

const de = (...codigos) => codigos.map(codigo => ({ id: codigo, codigo }));
const ahora = new Date(2026, 11, 22, 10, 0); // martes 22 de diciembre
const quiz = { id: 'q', tipo: 'quiz', titulo: 'Quiz', inicio: new Date(2026, 11, 20, 8), fin: new Date(2026, 11, 22, 20), audiencia: { grupos: de('A1') } };
const aviso = { id: 'a', tipo: 'aviso', titulo: 'Aviso', inicio: new Date(2026, 11, 21, 19), audiencia: 'todos' };

describe('puedeVer', () => {
  const alumno = { rol: 'student', grupos: de('A1') };
  const profesor = { rol: 'teacher', grupos: de('A2') };
  const admin = { rol: 'admin', grupos: [] };
  const paraProfesores = { ...aviso, audiencia: 'profesores' };

  test('el alumno ve lo de su grupo y lo de todos, no lo de profesores', () => {
    expect(puedeVer(quiz, alumno)).toBe(true);
    expect(puedeVer(aviso, alumno)).toBe(true);
    expect(puedeVer(paraProfesores, alumno)).toBe(false);
    expect(puedeVer(quiz, { rol: 'student', grupos: de('A3') })).toBe(false);
  });

  test('el profesor ve lo de sus grupos, lo de profesores y lo de todos', () => {
    expect(puedeVer(quiz, profesor)).toBe(false);
    expect(puedeVer(paraProfesores, profesor)).toBe(true);
    expect(puedeVer(aviso, profesor)).toBe(true);
  });

  test('el administrador ve todo', () => {
    expect([quiz, aviso, paraProfesores].every(e => puedeVer(e, admin))).toBe(true);
  });
});

test('marcas: una evaluación marca cuando abre y cuando cierra, en orden', () => {
  expect(marcas([quiz, aviso]).map(m => [m.id, m.dia])).toEqual([
    ['q-abre', '2026-12-20'],
    ['a-inicia', '2026-12-21'],
    ['q-cierra', '2026-12-22'],
  ]);
});

test('marcas: si abre y cierra el mismo día, sale una sola vez con su horario', () => {
  const simulador = { ...quiz, id: 's', inicio: new Date(2026, 11, 26, 8), fin: new Date(2026, 11, 26, 12) };
  const lista = marcas([simulador]);
  expect(lista).toHaveLength(1);
  expect(lista[0].hasta).toEqual(simulador.fin);
  expect(detalleMarca(lista[0], ahora)).toMatch(/^26\/12\/2026 · 8:00.* a 12:00/);
});

test('detalleMarca dice si ya pasó, si es hoy y la hora', () => {
  const [abre, inicia, cierra] = marcas([quiz, aviso]).map(m => detalleMarca(m, ahora));
  expect(abre).toMatch(/^20\/12\/2026 · Abrió 8:00/);
  expect(inicia).toMatch(/^21\/12\/2026 · 7:00/);
  expect(cierra).toMatch(/^Hoy · Cierra 8:00/);
});

test('estaAbierta respeta la apertura y el cierre', () => {
  expect(estaAbierta(quiz, ahora)).toBe(true);
  expect(estaAbierta(quiz, new Date(2026, 11, 19))).toBe(false);
  expect(estaAbierta(quiz, quiz.fin)).toBe(false);
});

test('fechaCorta usa dd/mm/aaaa', () => {
  expect(fechaCorta(new Date(2027, 0, 5))).toBe('05/01/2027');
});

test('cuadricula empieza en lunes', () => {
  const diciembre = cuadricula(2026, 11);
  expect(diciembre[0]).toBeNull(); // el 1 de diciembre de 2026 es martes
  expect(diciembre[1].getDate()).toBe(1);
  expect(diciembre.filter(Boolean)).toHaveLength(31);
  expect(cuadricula(2027, 1)[0].getDate()).toBe(1); // febrero de 2027 empieza en lunes
});

test('puedeEditar: el administrador todo, el profesor lo suyo y el alumno nada', () => {
  const suyo = { ...quiz, creadoPor: 'sofia' };
  expect(puedeEditar(suyo, { rol: 'admin', email: 'x' })).toBe(true);
  expect(puedeEditar(suyo, { rol: 'teacher', email: 'sofia' })).toBe(true);
  expect(puedeEditar(suyo, { rol: 'teacher', email: 'carlos' })).toBe(false);
  expect(puedeEditar(suyo, { rol: 'student', email: 'sofia' })).toBe(false);
});

test('textos de audiencia e intentos', () => {
  expect(textoAudiencia('todos')).toBe('Todos');
  expect(textoAudiencia('profesores')).toBe('Solo profesores');
  expect(textoAudiencia({ grupos: de('A1') })).toBe('Grupo A1');
  expect(textoAudiencia({ grupos: de('A1', 'A2') })).toBe('Grupos A1 y A2');
  expect(textoIntentos({})).toBe('');
  expect(textoIntentos({ intentos: 1 })).toBe('1 alumno ya lo contestó.');
  expect(textoIntentos({ intentos: 3 })).toBe('3 alumnos ya lo contestaron.');
});

test('textoVentana dice cuándo abre, cierra o cerró', () => {
  expect(textoVentana(quiz, new Date(2026, 11, 19))).toMatch(/^Abre el 20\/12\/2026, 8:00/);
  expect(textoVentana(quiz, ahora)).toMatch(/^Cierra el 22\/12\/2026, 8:00/);
  expect(textoVentana(quiz, new Date(2026, 11, 23))).toMatch(/^Cerró el 22\/12\/2026/);
});
