// Eventos del modo demo (sin Supabase), siempre alrededor de hoy para que el
// calendario no se vea vacío. Con #135 vendrán de la base.
import { quizzesEjemplo, simuladorMuestra } from './quizzesEjemplo';

// Grupos de cada cuenta de ejemplo: los que da el profesor o en el que está el alumno.
export const GRUPOS_EJEMPLO = {
  'sofia@centum.mx': ['A1', 'A2'],
  'carlos@centum.mx': ['A3'],
  'ana@centum.mx': ['A1'],
  'luis@centum.mx': ['A3'],
};

const [biologia, geometria] = quizzesEjemplo;

export function eventosEjemplo(hoy) {
  const en = (dias, hora, minuto = 0) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias, hora, minuto);
  const sabado = ((6 - hoy.getDay() + 7) % 7) || 7;

  return [
    { id: 'quiz-lectura', tipo: 'quiz', titulo: 'Inferencia en textos', inicio: en(-9, 8), fin: en(-5, 20), audiencia: { grupos: ['A1', 'A3'] } },
    { id: 'quiz-biologia', tipo: 'quiz', titulo: biologia.titulo, inicio: en(-3, 8), fin: en(0, 23, 59), audiencia: { grupos: ['A1'] }, evaluacionId: biologia.id },
    { id: 'aviso-profesores', tipo: 'aviso', titulo: 'Reunión de profesores', inicio: en(2, 17), audiencia: 'profesores' },
    { id: 'quiz-geometria', tipo: 'quiz', titulo: geometria.titulo, inicio: en(3, 8), fin: en(6, 20), audiencia: { grupos: ['A1', 'A2'] }, evaluacionId: geometria.id },
    { id: 'simulador', tipo: 'simulador', titulo: 'EXANI-II completo', inicio: en(sabado, 8), fin: en(sabado, 12), audiencia: 'todos', evaluacionId: simuladorMuestra.id },
    { id: 'aviso-dudas', tipo: 'aviso', titulo: 'Sesión de dudas', inicio: en(sabado + 2, 19), audiencia: 'todos' },
    { id: 'quiz-redaccion', tipo: 'quiz', titulo: 'Coherencia y cohesión', inicio: en(5, 8), fin: en(9, 20), audiencia: { grupos: ['A3'] } },
  ];
}
