// Evaluaciones del alumno con Supabase (#36): los simuladores en su sección, y
// los quizzes y cuestionarios en su área (`modulo`, #138). Lista lo publicado, inicia o retoma intentos y muestra los resultados que guarda el servidor.
import { useCallback, useEffect, useId, useState } from 'react';
import { CalendarDays, Clock, ListChecks } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCalendario } from '../../context/CalendarioContext';
import { estaAbierta, fechaHora, textoVentana } from '../../lib/calendario';
import { listMyEvaluations, startAttempt, TIPOS_EVALUACION, tienePuntaje } from '../../lib/evaluacionesService';
import Boton from '../../components/rediseno/Boton';
import DialogoConfirmacion from '../../components/rediseno/DialogoConfirmacion';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import Pastilla from '../../components/rediseno/Pastilla';
import { Aviso } from '../../components/rediseno/Aviso';
import IntentoEvaluacion from './IntentoEvaluacion';
import ResultadoIntento from './ResultadoIntento';
import EstrellasAlumno from '../student/EstrellasAlumno';

const CONTENEDOR = 'scrollbar-hide bg-space-void flex flex-col gap-8 font-body text-white/80';
const ESTILO_CONTENEDOR = {
  padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 48px)',
  maxHeight: 'calc(100vh - 4rem)',
  overflowY: 'auto',
};

// Decisión 1.10: aciertos y porcentaje siempre; puntos solo en simuladores y cuestionarios.
function resumenResultado(intento, kind) {
  const partes = [`${intento.correctCount} de ${intento.totalQuestions} aciertos`];
  if (intento.percent != null) partes.push(`${Math.round(intento.percent)} %`);
  if (tienePuntaje(kind) && intento.score != null) partes.push(`${intento.score.toLocaleString('es-MX')} puntos`);
  return partes.join(' · ');
}

const MINUTO = 60 * 1000;
const idTarjeta = id => `evaluacion-${id}`;

/** Cuánto tiempo hay para un simulador: su límite, o menos si cierra antes. */
function tiempoDisponible({ timeLimitMinutes }, ventana) {
  if (ventana && ventana.fin - new Date() < timeLimitMinutes * MINUTO) {
    return `Tienes hasta que cierre, el ${fechaHora(ventana.fin)}`;
  }
  return `Tienes ${timeLimitMinutes} minutos.`;
}

function TarjetaEvaluacion({ evaluacion, ventana, ocupado, onIniciar, onVerResultado }) {
  const { kind, title, description, questionCount, timeLimitMinutes, enCurso, terminados } = evaluacion;
  const mejor = terminados.find(i => i.isBest) ?? null;
  const ultimo = terminados[0] ?? null;
  const accion = enCurso ? 'Continuar' : terminados.length ? 'Volver a intentar' : 'Iniciar';

  return (
    <li
      id={idTarjeta(evaluacion.id)}
      tabIndex={-1}
      className="flex flex-col gap-3 rounded-2xl bg-white/5 border border-white/10 p-5 focus:outline focus:outline-2 focus:outline-gold-bright"
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[180px]">
          <h3 className="m-0 text-base font-semibold text-white">{title}</h3>
          {description && <p className="m-0 mt-1 text-sm text-white/70">{description}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/70">
            <Pastilla tono={kind === 'simulador' ? 'tipo-simulador' : 'tipo-quiz'}>{TIPOS_EVALUACION[kind]}</Pastilla>
            {/* Antes de que abra, la base oculta las preguntas y el conteo llega en 0. */}
            {questionCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <ListChecks size={14} aria-hidden="true" /> {questionCount} pregunta{questionCount === 1 ? '' : 's'}
              </span>
            )}
            {timeLimitMinutes && (
              <span className="inline-flex items-center gap-1">
                <Clock size={14} aria-hidden="true" /> {timeLimitMinutes} min
              </span>
            )}
            {ventana && (
              <span className="inline-flex items-center gap-1 font-semibold text-white">
                <CalendarDays size={14} aria-hidden="true" /> {textoVentana(ventana, new Date())}
              </span>
            )}
          </div>
        </div>
        <Boton
          variant={enCurso ? 'primario' : 'secundario'}
          disabled={ocupado}
          onClick={() => onIniciar(evaluacion)}
          aria-label={`${accion}: ${title}`}
        >
          {accion}
        </Boton>
      </div>
      {(mejor || ultimo) && (
        <dl className="m-0 grid gap-1 text-sm text-white/80 sm:grid-cols-2">
          {ultimo && (
            <div className="flex flex-wrap items-center gap-2">
              <dt className="text-white/60">Último:</dt>
              <dd className="m-0">{resumenResultado(ultimo, kind)}</dd>
              <button
                type="button"
                onClick={() => onVerResultado(evaluacion, ultimo)}
                aria-label={`Ver respuestas de ${title}`}
                className="min-h-[32px] text-sm font-semibold text-gold-bright underline-offset-2 hover:underline"
              >
                Ver respuestas
              </button>
            </div>
          )}
          {mejor && mejor.id !== ultimo?.id && (
            <div className="flex flex-wrap items-center gap-2">
              <dt className="text-white/60">Mejor:</dt>
              <dd className="m-0">{resumenResultado(mejor, kind)}</dd>
            </div>
          )}
        </dl>
      )}
    </li>
  );
}

function Seccion({ titulo, evaluaciones, ventanaDe, ...props }) {
  const id = useId();
  if (!evaluaciones.length) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="m-0 font-display text-xl font-bold text-white">{titulo}</h2>
      <ul className="m-0 p-0 list-none flex flex-col gap-3">
        {evaluaciones.map(e => <TarjetaEvaluacion key={e.id} evaluacion={e} ventana={ventanaDe(e.id)} {...props} />)}
      </ul>
    </section>
  );
}

function ListaEvaluaciones({ modulo, senalada, onAbrirIntento, onVerResultado }) {
  const { user } = useAuth();
  // Apertura y cierre de cada evaluación asignada al grupo del alumno.
  const marcas = useCalendario()?.marcas ?? [];
  const ventanaDe = id => marcas.find(m => m.evento.evaluacionId === id)?.evento;
  const [estado, setEstado] = useState({ cargando: true, error: '', evaluaciones: [] });
  const [confirmar, setConfirmar] = useState(null);
  const [iniciando, setIniciando] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setEstado(e => ({ ...e, cargando: true, error: '' }));
    try {
      setEstado({ cargando: false, error: '', evaluaciones: await listMyEvaluations(user.id) });
    } catch (e) {
      setEstado({ cargando: false, error: e.message, evaluaciones: [] });
    }
  }, [user.id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const listas = !estado.cargando && !estado.error;
  useEffect(() => {
    if (listas && senalada) document.getElementById(idTarjeta(senalada))?.focus();
  }, [listas, senalada]);

  async function iniciar(evaluacion) {
    setConfirmar(null);
    setError('');
    setIniciando(true);
    try {
      onAbrirIntento(evaluacion, await startAttempt(evaluacion.id));
    } catch (e) {
      setError(e.message);
      setIniciando(false);
    }
  }

  // Un simulador nuevo avisa que el reloj no se detiene; retomar no pregunta.
  function pedirInicio(evaluacion) {
    const ventana = ventanaDe(evaluacion.id);
    const ahora = new Date();
    if (!evaluacion.enCurso && ventana && !estaAbierta(ventana, ahora)) {
      setError(`${evaluacion.title}: ${textoVentana(ventana, ahora).toLowerCase()}`);
      return;
    }
    if (evaluacion.enCurso || !evaluacion.timeLimitMinutes) void iniciar(evaluacion);
    else setConfirmar(evaluacion);
  }

  const { cargando } = estado;
  const evaluaciones = estado.evaluaciones.filter(e => (
    modulo ? e.kind !== 'simulador' && e.moduleId === modulo.id : e.kind === 'simulador'
  ));
  const propsTarjeta = { ventanaDe, ocupado: iniciando, onIniciar: pedirInicio, onVerResultado };

  return (
    <>
      {error && <Aviso tipo="error" mensaje={error} onCerrar={() => setError('')} />}
      {cargando && <p role="status" className="m-0 text-sm text-white/60">Cargando…</p>}
      {estado.error && (
        <EstadoVacio
          titulo="No se pudo cargar"
          descripcion={estado.error}
          accion={<Boton variant="secundario" onClick={cargar}>Reintentar</Boton>}
        />
      )}
      {!cargando && !estado.error && evaluaciones.length === 0 && (
        <EstadoVacio
          titulo={modulo ? 'Sin quizzes' : 'Sin simuladores por ahora'}
          descripcion={modulo ? `${modulo.title} aún no tiene quizzes ni cuestionarios publicados.` : 'Cuando publiquen uno, aparecerá aquí.'}
        />
      )}
      <Seccion titulo={modulo ? 'Cuestionarios y quizzes' : 'Simulador EXANI-II'} evaluaciones={evaluaciones} {...propsTarjeta} />
      <DialogoConfirmacion
        abierto={Boolean(confirmar)}
        titulo={`Iniciar ${confirmar?.title ?? ''}`}
        mensaje={confirmar && `${tiempoDisponible(confirmar, ventanaDe(confirmar.id))} El reloj no se detiene aunque cierres la página o pierdas la conexión; si vuelves a tiempo, continúas donde ibas.`}
        textoConfirmar="Iniciar ahora"
        onConfirmar={() => iniciar(confirmar)}
        onCancelar={() => setConfirmar(null)}
      />
    </>
  );
}

export default function SimuladoresAlumno({ modulo = null, evaluacionInicial = null, onContestando }) {
  const [vista, setVista] = useState({ tipo: 'lista' });
  function ver(siguiente) {
    setVista(siguiente);
    onContestando?.(siguiente.tipo !== 'lista');
  }
  const volver = () => ver({ tipo: 'lista' });

  let contenido;
  if (vista.tipo === 'intento') {
    contenido = (
      <IntentoEvaluacion
        evaluacion={vista.evaluacion}
        intento={vista.intento}
        onTerminado={(intento, motivo) => ver({ tipo: 'resultado', evaluacion: vista.evaluacion, intento, motivo })}
        onSalir={volver}
      />
    );
  } else if (vista.tipo === 'resultado') {
    contenido = (
      <ResultadoIntento evaluacion={vista.evaluacion} intento={vista.intento} motivo={vista.motivo} onVolver={volver} />
    );
  } else {
    contenido = (
      <ListaEvaluaciones
        modulo={modulo}
        senalada={evaluacionInicial}
        onAbrirIntento={(evaluacion, intento) => ver({ tipo: 'intento', evaluacion, intento })}
        onVerResultado={(evaluacion, intento) => ver({ tipo: 'resultado', evaluacion, intento, motivo: null })}
      />
    );
  }

  const lista = vista.tipo === 'lista';
  if (modulo) {
    return (
      <div className="flex flex-col gap-7">
        {lista && <EstrellasAlumno />}
        {contenido}
      </div>
    );
  }
  return (
    <div className={CONTENEDOR} style={ESTILO_CONTENEDOR}>
      {lista && (
        <header>
          <h1 className="m-0 font-display font-bold text-white" style={{ fontSize: 'clamp(28px, 5vw, 36px)', letterSpacing: '-0.03em' }}>
            Simuladores
          </h1>
          <p className="m-0 mt-1.5 text-sm text-white/70">Los quizzes y cuestionarios están en cada área.</p>
        </header>
      )}
      {lista && <EstrellasAlumno />}
      {contenido}
    </div>
  );
}
