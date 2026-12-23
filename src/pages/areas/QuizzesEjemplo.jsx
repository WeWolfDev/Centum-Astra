// Quizzes de un área en el modo demo (con cuentas reales, SimuladoresAlumno).
// Los de práctica se contestan y dan estrella; los demás son de muestra.
import { useState } from 'react';
import ContadorEstrellas from '../../components/rediseno/ContadorEstrellas';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import Pastilla from '../../components/rediseno/Pastilla';
import QuizBlock from '../../components/rediseno/QuizBlock';
import { useMaterial } from '../../context/MaterialContext';
import { quizzesEjemplo } from '../../data/quizzesEjemplo';
import useEstrellasDemo from '../../hooks/useEstrellasDemo';
import { resumen } from '../../lib/estrellas';
import QuizDemo from '../exam/QuizDemo';

const RECIENTES = [
  { tema: 'Coherencia y cohesión', moduloId: 3, aciertos: 27, total: 30 },
  { tema: 'Biología celular', moduloId: 4, aciertos: 26, total: 30 },
  { tema: 'Geometría analítica', moduloId: 1, aciertos: 25, total: 30 },
];

function Grupo({ titulo, children }) {
  if (children.length === 0) return null;
  return (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h2 className="m-0 mb-1 font-display text-lg font-bold text-white">{titulo}</h2>
      {children}
    </section>
  );
}

const Detalle = ({ children }) => (
  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-white/70">
    <Pastilla tono="tipo-quiz">Quiz</Pastilla>
    <span>{children}</span>
  </div>
);

export default function QuizzesEjemplo({ modulo, evaluacionInicial = null, onContestando }) {
  const { quizzes } = useMaterial();
  const estrellas = useEstrellasDemo();
  const practicas = quizzesEjemplo.filter(q => q.moduloId === modulo.id);
  const [activa, setActiva] = useState(null);
  // Al llegar desde el calendario se abre una vez; salir regresa a la lista.
  const [porAbrir, setPorAbrir] = useState(evaluacionInicial);
  const recientes = RECIENTES.filter(r => r.moduloId === modulo.id);
  const delProfesor = quizzes.filter(q => q.moduleId === modulo.id);

  function cambiar(quiz) {
    setPorAbrir(null);
    setActiva(quiz);
    onContestando?.(Boolean(quiz));
  }

  const enCurso = activa ?? practicas.find(q => q.id === porAbrir);
  if (enCurso) return <QuizDemo evaluacion={enCurso} onTerminar={estrellas.terminar} onSalir={() => cambiar(null)} />;

  return (
    <div className="flex flex-col gap-7">
      <ContadorEstrellas {...resumen(estrellas.registros, new Date())} />
      {practicas.length + recientes.length + delProfesor.length === 0 && (
        <EstadoVacio titulo="Sin quizzes" descripcion={`${modulo.title} aún no tiene quizzes publicados.`} />
      )}
      <Grupo titulo="Practica ahora">
        {practicas.map(q => (
          <QuizBlock key={q.id} tema={q.titulo} onEntrar={() => cambiar(q)}>
            <Detalle>{q.preguntas.length} preguntas · gana una estrella</Detalle>
          </QuizBlock>
        ))}
      </Grupo>
      <Grupo titulo="Últimos resultados">
        {recientes.map(r => <QuizBlock key={r.tema} tema={r.tema} aciertos={r.aciertos} total={r.total} />)}
      </Grupo>
      <Grupo titulo="De tus profesores">
        {delProfesor.map(q => (
          <QuizBlock key={q.id} tema={q.tema} aciertos={null} total={q.preguntas.length}>
            <Detalle>{q.preguntas.length} pregunta{q.preguntas.length === 1 ? '' : 's'}</Detalle>
          </QuizBlock>
        ))}
      </Grupo>
    </div>
  );
}
