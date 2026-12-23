// Eventos del modo demo (sin Supabase), siempre alrededor de hoy para que el
// calendario no se vea vacío. Con cuentas reales vienen de la base (calendarioService).
import { quizzesEjemplo, simuladorMuestra } from './quizzesEjemplo';

const de = (...codigos) => codigos.map(codigo => ({ id: codigo, codigo }));

export const TODOS_LOS_GRUPOS = de('A1', 'A2', 'A3');

// Grupos de cada cuenta de ejemplo: los que da el profesor o en el que está el alumno.
export const GRUPOS_EJEMPLO = {
  'sofia@centum.mx': de('A1', 'A2'),
  'carlos@centum.mx': de('A3'),
  'ana@centum.mx': de('A1'),
  'luis@centum.mx': de('A3'),
};

const ADMIN = 'admin@centum.mx';
const SOFIA = 'sofia@centum.mx';
const CARLOS = 'carlos@centum.mx';

const [biologia, geometria] = quizzesEjemplo;

export function eventosEjemplo(hoy) {
  const en = (dias, hora, minuto = 0) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias, hora, minuto);
  const sabado = ((6 - hoy.getDay() + 7) % 7) || 7;

  return [
    { id: 'quiz-lectura', tipo: 'quiz', moduloId: 2, titulo: 'Inferencia en textos', inicio: en(-9, 8), fin: en(-5, 20), audiencia: { grupos: de('A3') }, creadoPor: CARLOS, intentos: 5 },
    { id: 'quiz-biologia', tipo: 'quiz', titulo: biologia.titulo, inicio: en(-3, 8), fin: en(0, 23, 59), audiencia: { grupos: de('A1') }, evaluacionId: biologia.id, moduloId: biologia.moduloId, creadoPor: SOFIA, intentos: 3 },
    { id: 'aviso-profesores', tipo: 'aviso', titulo: 'Reunión de profesores', inicio: en(2, 17), audiencia: 'profesores', creadoPor: ADMIN },
    { id: 'quiz-geometria', tipo: 'quiz', titulo: geometria.titulo, inicio: en(3, 8), fin: en(6, 20), audiencia: { grupos: de('A1', 'A2') }, evaluacionId: geometria.id, moduloId: geometria.moduloId, creadoPor: SOFIA },
    { id: 'simulador', tipo: 'simulador', titulo: 'EXANI-II completo', inicio: en(sabado, 8), fin: en(sabado, 12), audiencia: { grupos: TODOS_LOS_GRUPOS }, evaluacionId: simuladorMuestra.id, creadoPor: ADMIN },
    { id: 'evento-dudas', tipo: 'evento', titulo: 'Sesión de dudas', inicio: en(sabado + 2, 19), fin: en(sabado + 2, 20), audiencia: 'todos', creadoPor: ADMIN, descripcion: 'Trae tus preguntas del simulador.' },
    { id: 'quiz-redaccion', tipo: 'quiz', moduloId: 3, titulo: 'Coherencia y cohesión', inicio: en(5, 8), fin: en(9, 20), audiencia: { grupos: de('A3') }, creadoPor: CARLOS },
  ];
}
