import { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Flag } from 'lucide-react';

import SimuladorBlock from '../../components/rediseno/SimuladorBlock';
import QuizBlock from '../../components/rediseno/QuizBlock';
import Pastilla from '../../components/rediseno/Pastilla';
import { useMaterial } from '../../context/MaterialContext';
import { useAuth } from '../../context/AuthContext';
import BotonPrimario from '../../components/rediseno/BotonPrimario';
import IconSubject from '../../components/rediseno/IconSubject';
import { META_OCULTA_POR_DEFECTO, ESCALA_PUNTAJE } from '../../config/rediseno';
import useMetaDemo from '../../hooks/useMetaDemo';
import EditorMeta from '../../components/rediseno/EditorMeta';
import Boton from '../../components/rediseno/Boton';
import { resultadosParaGrafica } from '../../lib/examScoring';
import { mockSimuladorPreguntas, mockModules } from '../../data/mockData';
import { historialSimuladorEjemplo } from '../../data/simuladorEjemplo';
import AvisoDatosEjemplo from '../../components/rediseno/AvisoDatosEjemplo';
import { AREA_POR_ID } from '../../config/areas';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import SimuladoresAlumno from './SimuladoresAlumno';
import QuizDemo from './QuizDemo';
import ContadorEstrellas from '../../components/rediseno/ContadorEstrellas';
import { resumen } from '../../lib/estrellas';
import useEstrellasDemo from '../../hooks/useEstrellasDemo';
import { quizzesEjemplo, simuladorMuestra } from '../../data/quizzesEjemplo';

// Nota de la decisión 1.10: no es un resultado oficial del EXANI-II.
const NOTA_ESTIMACION = 'Estimación. No es resultado oficial del EXANI-II.';

// Historial de ejemplo: el mismo que muestra Inicio (A3). Marcamos
// `tipo: 'simulador'` para pasar por resultadosParaGrafica, que con resultados
// reales ignorará quizzes y simuladores sin puntaje.
function buildSimuladoresHistoricos(email) {
  const serie = historialSimuladorEjemplo(email);
  const items = serie.map((s, i) => {
    const delta = i > 0 ? s.puntaje - serie[i - 1].puntaje : null;
    return { tipo: 'simulador', ...s, delta };
  });
  return resultadosParaGrafica(items);
}

// TODO(rediseno): tabla real de StudentQuizResult. Mientras tanto, derivamos
// quizzes recientes a partir de los subtopics de los módulos del alumno.
function buildQuizzesRecientes() {
  // Tomar un subtopic representativo de los primeros módulos.
  const temas = [
    { tema: 'Coherencia y cohesión',  moduloId: 3, aciertos: 27, total: 30 },
    { tema: 'Biología celular',       moduloId: 4, aciertos: 26, total: 30 },
    { tema: 'Geometría analítica',    moduloId: 1, aciertos: 25, total: 30 },
  ];
  return temas.map(t => ({
    ...t,
    modulo: mockModules.find(m => m.id === t.moduloId)?.title ?? '',
  }));
}

// TODO(rediseno): tabla real de StudentQuizProgress por materia.
// Mientras tanto, derivamos "quizzes hechos / totales" por módulo con el campo
// progress del módulo (progress → hechos sobre un total pequeño).
function buildMateriasConProgreso() {
  return mockModules.map(m => {
    const total = 4;
    const hechos = Math.min(total, Math.round((m.progress / 100) * total));
    return {
      id: m.id,
      titulo: m.title,
      iconName: AREA_POR_ID[m.id]?.icono ?? 'math',
      hechos,
      total,
    };
  });
}

// Con Supabase, el alumno resuelve las evaluaciones publicadas y ve sus
// resultados reales (#36); sin él (modo demo), la pantalla de ejemplo.
// Al llegar desde el calendario, `evaluacionInicial` abre la del demo; con
// cuentas reales solo la señala, porque iniciarla echa a andar el reloj.
export default function SimuladoresQuizzes({ evaluacionInicial = null }) {
  if (isSupabaseConfigured) return <SimuladoresAlumno evaluacionInicial={evaluacionInicial} />;
  return <SimuladoresDemo evaluacionInicial={evaluacionInicial} />;
}

function SimuladoresDemo({ evaluacionInicial }) {
  const { simuladores: simuladoresMaestro, quizzes: quizzesMaestro } = useMaterial();
  const [metaVisible, setMetaVisible] = useState(!META_OCULTA_POR_DEFECTO);
  // Meta que propone el propio alumno (#56).
  const { meta, guardar: guardarMeta } = useMetaDemo();
  const [editandoMeta, setEditandoMeta] = useState(false);
  const metaCeneval = meta.puntaje;

  const { user } = useAuth();
  const simuladores = useMemo(() => buildSimuladoresHistoricos(user?.email), [user?.email]);
  const quizzesRecientes = useMemo(() => buildQuizzesRecientes(), []);
  const materias = useMemo(() => buildMateriasConProgreso(), []);

  // Quiz o simulador que el alumno está contestando en el demo, y sus estrellas (#57).
  const [evaluacionActiva, setEvaluacionActiva] = useState(
    () => [...quizzesEjemplo, simuladorMuestra].find(e => e.id === evaluacionInicial) ?? null,
  );
  const estrellas = useEstrellasDemo();

  const primero = simuladores[0];
  const ultimo = simuladores[simuladores.length - 1];
  const subida = ultimo && primero ? ultimo.puntaje - primero.puntaje : 0;
  const subidaPositiva = subida > 0;

  // ----- Gráfica (SVG) -----
  const chartW = 560;
  const chartH = 196;
  const puntajes = simuladores.map(s => s.puntaje);
  const xs = simuladores.map((_, i) => 40 + i * ((chartW - 80) / (simuladores.length - 1)));
  const ref = metaVisible ? [...puntajes, metaCeneval] : puntajes;
  const lo = Math.min(...ref) - 25;
  const hi = Math.max(...ref) + 25;
  const Y = v => Math.round((158 - ((v - lo) / (hi - lo)) * 118) * 10) / 10;

  const linePoints = puntajes.map((v, i) => `${xs[i]} ${Y(v)}`);
  const lineD = `M${linePoints.join(' L')}`;
  const areaD = `${lineD} L${xs[xs.length - 1]} 170 L${xs[0]} 170 Z`;
  const my = Y(metaCeneval);
  const myLabel = my < 22 ? my + 16 : my - 7;

  if (evaluacionActiva) {
    return (
      <QuizDemo
        evaluacion={evaluacionActiva}
        onTerminar={estrellas.terminar}
        onSalir={() => setEvaluacionActiva(null)}
      />
    );
  }

  return (
    <div
      className="scrollbar-hide bg-space-void"
      style={{
        padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 48px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 32,
        color: 'rgb(var(--c-ink) / 0.8)',
        maxHeight: 'calc(100vh - 4rem)',
        overflowY: 'auto',
      }}
    >
      <h1
        style={{
          margin: 0,
          fontFamily: '"Bricolage Grotesque", sans-serif',
          fontWeight: 700,
          fontSize: 36,
          lineHeight: 1.1,
          letterSpacing: '-0.03em',
          color: 'rgb(var(--c-ink))',
        }}
      >
        Simuladores y quizzes
      </h1>

      <AvisoDatosEjemplo>
        Tus resultados e historial de esta sección son de muestra hasta que los simuladores guarden tus intentos.
      </AvisoDatosEjemplo>

      <ContadorEstrellas {...resumen(estrellas.registros, new Date())} />

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 24 }}>
        {/* ----- SIMULADOR EXANI-II (bloque azul sólido via SimuladorBlock) ----- */}
        <div style={{ flex: '1.55 1 460px', minWidth: 0 }}>
        <SimuladorBlock
          titulo="Simulador EXANI-II"
          subtitulo={`${mockSimuladorPreguntas} preguntas · da puntaje estimado`}
        >
          {/* CTA en el borde superior del cuerpo, como el mockup */}
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <BotonPrimario onClick={() => setEvaluacionActiva(simuladorMuestra)}>
              Probar simulador de muestra
            </BotonPrimario>
          </div>

          {/* Gráfica de evolución */}
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            role="img"
            aria-label={`Puntaje de tus ${simuladores.length} simuladores`}
            style={{ display: 'block', width: '100%', height: 'auto', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          >
            <path d={areaD} fill="rgb(var(--c-gold-bright))" fillOpacity="0.12" />
            {metaVisible && (
              <g>
                <line x1="12" x2={chartW - 12} y1={my} y2={my} stroke="rgb(var(--c-info))" strokeWidth="2" strokeDasharray="6 5" />
                <text x="12" y={myLabel} fontSize="13" fontWeight="600" fill="rgb(var(--c-info))">
                  Meta · {metaCeneval.toLocaleString('es-MX')}
                </text>
              </g>
            )}
            <path d={lineD} fill="none" stroke="rgb(var(--c-gold-bright))" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {simuladores.map((s, i) => {
              const isLast = i === simuladores.length - 1;
              const y = Y(s.puntaje);
              return (
                <g key={s.n}>
                  <circle
                    cx={xs[i]}
                    cy={y}
                    r={isLast ? 7 : 5}
                    fill={isLast ? 'rgb(var(--c-gold-bright))' : 'rgb(var(--c-navy))'}
                    stroke="rgb(var(--c-gold-bright))"
                    strokeWidth="2.5"
                  />
                  <text
                    x={xs[i]}
                    y={y - 13}
                    textAnchor="middle"
                    fontSize={isLast ? 15 : 13}
                    fontWeight={isLast ? 700 : 600}
                    fill={isLast ? 'rgb(var(--c-ink))' : 'rgb(var(--c-ink) / 0.9)'}
                    // Contorno del color del bloque: separa la cifra de la línea de la meta.
                    stroke="rgb(var(--c-navy))"
                    strokeWidth="6"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {s.puntaje.toLocaleString('es-MX')}
                  </text>
                  <text x={xs[i]} y={190} textAnchor="middle" fontSize="13" fill="rgb(var(--c-ink) / 0.8)">
                    {s.n}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* "Has subido N puntos" + Ver mi meta */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px 16px',
            }}
          >
            <div style={{ fontSize: 16, color: 'rgb(var(--c-ink) / 0.9)' }}>
              Has subido{' '}
              <strong
                style={{
                  fontFamily: '"Bricolage Grotesque", sans-serif',
                  fontWeight: 700,
                  fontSize: 24,
                  letterSpacing: '-0.02em',
                  color: subidaPositiva ? 'rgb(var(--c-exito))' : 'rgb(var(--c-ink) / 0.8)',
                }}
              >
                {Math.abs(subida)} puntos
              </strong>{' '}
              desde el primero
            </div>
            <button
              type="button"
              onClick={() => setMetaVisible(v => !v)}
              aria-pressed={metaVisible}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 44,
                padding: '8px 16px',
                border: '1px solid rgb(var(--c-info) / 0.5)',
                borderRadius: 999,
                background: metaVisible ? 'rgb(var(--c-info) / 0.14)' : 'transparent',
                color: 'rgb(var(--c-info))',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Flag size={16} strokeWidth={1.8} aria-hidden="true" />
              {metaVisible ? 'Ocultar mi meta' : 'Ver mi meta'}
            </button>
          </div>
          {metaVisible && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px' }}>
              <span style={{ fontSize: 14, color: 'rgb(var(--c-info))', fontWeight: 600 }}>
                Meta {metaCeneval.toLocaleString('es-MX')} · {meta.facultad}
              </span>
              <Boton size="sm" variant="ghost" onClick={() => setEditandoMeta(true)}>Editar mi meta</Boton>
            </div>
          )}
          {editandoMeta && (
            <EditorMeta
              meta={meta}
              onGuardar={nueva => { guardarMeta(nueva); setEditandoMeta(false); }}
              onCerrar={() => setEditandoMeta(false)}
            />
          )}

          {/* Nota de estimación */}
          <p
            style={{
              margin: 0,
              fontSize: 12,
              color: 'rgb(var(--c-ink) / 0.75)',
            }}
          >
            {NOTA_ESTIMACION} Puntaje en escala {ESCALA_PUNTAJE.min}–{ESCALA_PUNTAJE.max}.
          </p>

          {/* Historial de simuladores */}
          <div>
            <h3
              style={{
                margin: '0 0 10px',
                fontSize: 14,
                fontWeight: 600,
                color: 'rgb(var(--c-ink) / 0.9)',
              }}
            >
              Tus simuladores
            </h3>
            <div role="list">
              {[...simuladores].reverse().map((s, idx, arr) => {
                const esInicio = idx === arr.length - 1;
                const hasDelta = typeof s.delta === 'number' && !esInicio;
                const sube = hasDelta && s.delta > 0;
                return (
                  <a
                    key={s.n}
                    href="#"
                    role="listitem"
                    onClick={e => e.preventDefault()}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      minHeight: 52,
                      borderTop: '1px solid rgb(var(--c-ink) / calc(0.1 * var(--borde-k)))',
                      color: 'rgb(var(--c-ink) / 0.9)',
                      textDecoration: 'none',
                    }}
                  >
                    <span
                      style={{
                        flex: '0 0 34px',
                        height: 34,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 999,
                        background: 'rgb(var(--c-gold-bright) / 0.14)',
                        fontFamily: '"Bricolage Grotesque", sans-serif',
                        fontWeight: 700,
                        fontSize: 15,
                        color: 'rgb(var(--c-gold-bright))',
                      }}
                    >
                      {s.n}
                    </span>
                    <span style={{ flex: '1 1 auto', minWidth: 0, whiteSpace: 'nowrap', fontSize: 14, color: 'rgb(var(--c-ink) / 0.8)' }}>
                      {s.fecha}
                    </span>
                    <span style={{ flex: '0 0 auto', fontSize: 14, whiteSpace: 'nowrap' }}>
                      {s.aciertos} / {s.total}
                    </span>
                    <span
                      style={{
                        flex: '0 0 52px',
                        textAlign: 'right',
                        fontFamily: '"Bricolage Grotesque", sans-serif',
                        fontWeight: 700,
                        fontSize: 20,
                        color: 'rgb(var(--c-ink))',
                      }}
                    >
                      {s.puntaje.toLocaleString('es-MX')}
                    </span>
                    {esInicio ? (
                      <span style={{ flex: '0 0 52px', textAlign: 'right', fontSize: 13, color: 'rgb(var(--c-ink) / 0.8)' }}>
                        Inicio
                      </span>
                    ) : hasDelta ? (
                      <span
                        style={{
                          flex: '0 0 52px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          gap: 4,
                          fontSize: 14,
                          fontWeight: 600,
                          // Baja en gris, no en rojo (HANDOFF).
                          color: sube ? 'rgb(var(--c-exito))' : 'rgb(var(--c-ink) / 0.8)',
                        }}
                      >
                        {sube ? (
                          <ArrowUp size={13} strokeWidth={2.8} />
                        ) : (
                          <ArrowDown size={13} strokeWidth={2.8} />
                        )}
                        {Math.abs(s.delta)}
                      </span>
                    ) : (
                      <span style={{ flex: '0 0 52px' }} />
                    )}
                  </a>
                );
              })}
            </div>
          </div>

          {/* Simuladores creados por los profesores. Hoy no se pueden contestar
              (CTA deshabilitado "Próximamente"); cuando se habiliten, sus
              resultados también entrarán a la gráfica vía resultadosParaGrafica. */}
          {simuladoresMaestro.length > 0 && (
            <div>
              <h3
                style={{
                  margin: '0 0 10px',
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'rgb(var(--c-ink) / 0.9)',
                }}
              >
                Simuladores de tus profesores
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {simuladoresMaestro.map(s => {
                  const materia = mockModules.find(m => m.id === s.moduleId);
                  return (
                    <article
                      key={s.id}
                      aria-label={`Simulador ${s.tema}, próximamente`}
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        border: '1px solid rgb(var(--c-gold-bright) / 0.3)',
                        background: 'rgb(var(--c-gold-bright) / 0.06)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: '8px 14px',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h4 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'rgb(var(--c-ink))' }}>
                          {s.tema}
                        </h4>
                        <div style={{ marginTop: 4, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', fontSize: 13, color: 'rgb(var(--c-ink) / 0.65)' }}>
                          <Pastilla tono="tipo-simulador">Simulador</Pastilla>
                          <span>{materia?.title ?? 'Materia'}</span>
                          <span>· {s.preguntas.length} pregunta{s.preguntas.length === 1 ? '' : 's'}</span>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'rgb(var(--c-ink) / 0.75)',
                          padding: '4px 10px',
                          borderRadius: 999,
                          border: '1px solid rgb(var(--c-ink) / calc(0.15 * var(--borde-k)))',
                        }}
                      >
                        Próximamente
                      </span>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </SimuladorBlock>
        </div>

        {/* ----- QUIZZES (bloque de contorno) ----- */}
        <section
          aria-label="Quizzes por tema"
          style={{
            flex: '1 1 320px',
            minWidth: 0,
            boxSizing: 'border-box',
            padding: 28,
            borderRadius: 18,
            border: '1px solid rgb(var(--c-ink) / calc(0.13 * var(--borde-k)))',
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 48,
                height: 48,
                borderRadius: 12,
                background: 'rgb(var(--c-info) / 0.14)',
                flexShrink: 0,
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--c-info))" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 7l2 2 3-4M4 16l2 2 3-4M13 7h7M13 16h7" />
              </svg>
            </span>
            <div>
              <h2
                style={{
                  margin: 0,
                  fontFamily: '"Bricolage Grotesque", sans-serif',
                  fontWeight: 700,
                  fontSize: 22,
                  lineHeight: 1.2,
                  letterSpacing: '-0.02em',
                  color: 'rgb(var(--c-ink))',
                }}
              >
                Quizzes por tema
              </h2>
              <div style={{ fontSize: 14, color: 'rgb(var(--c-ink) / 0.8)' }}>Solo cuentan aciertos</div>
            </div>
          </div>

          {/* Materias */}
          <div>
            <h3
              style={{
                margin: '0 0 10px',
                fontSize: 14,
                fontWeight: 600,
                color: 'rgb(var(--c-ink) / 0.9)',
              }}
            >
              Elige una materia
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {materias.map(m => (
                <a
                  key={m.id}
                  href="#"
                  onClick={e => e.preventDefault()}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: 56,
                    padding: '0 12px',
                    borderRadius: 12,
                    background: 'rgb(var(--c-ink) / 0.05)',
                    color: 'rgb(var(--c-ink))',
                    textDecoration: 'none',
                  }}
                >
                  <IconSubject name={m.iconName} size={22} color="rgb(var(--c-info))" />
                  <span
                    style={{
                      flex: '1 1 auto',
                      minWidth: 0,
                      fontSize: 14,
                      fontWeight: 600,
                      lineHeight: 1.25,
                    }}
                  >
                    {m.titulo}
                  </span>
                  <span
                    role="img"
                    aria-label={`${m.hechos} de ${m.total} quizzes hechos`}
                    style={{ display: 'inline-flex', gap: 4, flexShrink: 0 }}
                  >
                    {Array.from({ length: m.total }).map((_, i) => {
                      const done = i < m.hechos;
                      return (
                        <span
                          key={i}
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 4,
                            background: done ? 'rgb(var(--c-info))' : 'transparent',
                            boxSizing: 'border-box',
                            border: done ? 'none' : '1.5px solid rgb(var(--c-ink) / calc(0.3 * var(--borde-k)))',
                          }}
                        />
                      );
                    })}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* Quizzes que se pueden contestar en el demo: dan estrella al terminar */}
          <div>
            <h3
              style={{
                margin: '0 0 10px',
                fontSize: 14,
                fontWeight: 600,
                color: 'rgb(var(--c-ink) / 0.9)',
              }}
            >
              Practica ahora
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quizzesEjemplo.map(q => (
                <QuizBlock key={q.id} tema={q.titulo} onEntrar={() => setEvaluacionActiva(q)}>
                  <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', fontSize: 13, color: 'rgb(var(--c-ink) / 0.7)' }}>
                    <Pastilla tono="tipo-quiz">Quiz</Pastilla>
                    <span>{q.materia} · {q.preguntas.length} preguntas · gana una estrella</span>
                  </div>
                </QuizBlock>
              ))}
            </div>
          </div>

          {/* Últimos resultados */}
          <div>
            <h3
              style={{
                margin: '0 0 10px',
                fontSize: 14,
                fontWeight: 600,
                color: 'rgb(var(--c-ink) / 0.9)',
              }}
            >
              Últimos resultados
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {quizzesRecientes.map(q => (
                <QuizBlock
                  key={q.tema}
                  tema={q.tema}
                  aciertos={q.aciertos}
                  total={q.total}
                >
                  <div
                    style={{
                      marginTop: 10,
                      height: 6,
                      borderRadius: 999,
                      background: 'rgb(var(--c-ink) / 0.1)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.round((q.aciertos / q.total) * 100)}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: 'rgb(var(--c-info))',
                      }}
                    />
                  </div>
                </QuizBlock>
              ))}
            </div>
          </div>

          {quizzesMaestro.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3
                style={{
                  margin: 0,
                  fontFamily: '"Bricolage Grotesque", sans-serif',
                  fontWeight: 700,
                  fontSize: 18,
                  color: 'rgb(var(--c-ink))',
                  letterSpacing: '-0.02em',
                }}
              >
                Quizzes de tus profesores
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {quizzesMaestro.map(q => {
                  const materia = mockModules.find(m => m.id === q.moduleId);
                  return (
                    <QuizBlock
                      key={q.id}
                      tema={q.tema}
                      aciertos={null}
                      total={q.preguntas.length}
                    >
                      <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 10px', fontSize: 13, color: 'rgb(var(--c-ink) / 0.65)' }}>
                        <Pastilla tono="tipo-quiz">Quiz</Pastilla>
                        <span>{materia?.title ?? 'Materia'}</span>
                        <span>· {q.preguntas.length} pregunta{q.preguntas.length === 1 ? '' : 's'}</span>
                        {/* TODO(rediseno): contestar un quiz del profesor sigue pendiente.
                            Cuando se habilite, el resultado pasará por calcularResultado
                            con tipo='quiz' y nunca entrará a la gráfica. */}
                      </div>
                    </QuizBlock>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
