import { useMemo, useState } from 'react';
import { ArrowUp, ArrowRight, ArrowDown, Flag, Play } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { mockModules, mockSimuladorPreguntas } from '../../data/mockData';
import { historialSimuladorEjemplo } from '../../data/simuladorEjemplo';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import AvisoDatosEjemplo from '../../components/rediseno/AvisoDatosEjemplo';
import ContadorEstrellas from '../../components/rediseno/ContadorEstrellas';
import { resumen } from '../../lib/estrellas';
import useEstrellasDemo from '../../hooks/useEstrellasDemo';
import useMetaDemo from '../../hooks/useMetaDemo';
import EditorMeta from '../../components/rediseno/EditorMeta';
import {
  ESCALA_PUNTAJE,
  META_OCULTA_POR_DEFECTO,
} from '../../config/rediseno';
import Boton from '../../components/rediseno/Boton';
import BotonSecundario from '../../components/rediseno/BotonSecundario';
import BotonPrimario from '../../components/rediseno/BotonPrimario';
import InicioAlumno from './InicioAlumno';
import TarjetasAreas from './TarjetasAreas';


// Historial del puntaje estimado del alumno (modo demo). HANDOFF: lo primero que
// ve es cuánto subió desde su primer simulador. Es el mismo historial que muestra
// Simuladores, para que las dos pantallas no se contradigan.
function historialInicio(email) {
  return historialSimuladorEjemplo(email).map((s, i) => ({
    idx: s.n,
    label: i === 0 ? 'Primero' : `#${s.n}`,
    ceneval: s.puntaje,
  }));
}

// Con Supabase, Inicio muestra solo resultados reales (#37); sin Supabase, el
// ejemplo del rediseño con su aviso de datos de ejemplo.
export default function StudentDashboard({ setActiveSection }) {
  return isSupabaseConfigured
    ? <InicioAlumno setActiveSection={setActiveSection} />
    : <InicioEjemplo setActiveSection={setActiveSection} />;
}

function InicioEjemplo({ setActiveSection }) {
  const { user } = useAuth();
  const [metaVisible, setMetaVisible] = useState(!META_OCULTA_POR_DEFECTO);

  // El último simulador del historial de ejemplo es el resultado actual.
  const simuladores = useMemo(() => historialSimuladorEjemplo(user.email), [user.email]);
  const { aciertos: aciertosActuales, puntaje: puntajeActual } = simuladores[simuladores.length - 1];

  // Meta que propone el propio alumno (#56). HANDOFF: oculta por defecto.
  const { meta, guardar: guardarMeta } = useMetaDemo();
  const [editandoMeta, setEditandoMeta] = useState(false);
  const metaCeneval = meta.puntaje;

  const historial = useMemo(() => historialInicio(user.email), [user.email]);
  const { registros: estrellas } = useEstrellasDemo();
  const primero = historial[0].ceneval;
  const ultimo = historial[historial.length - 1].ceneval;
  const delta = ultimo - primero;
  const subio = delta >= 0;

  const nombreCorto = user?.name?.split(' ')[0] ?? 'Alumno';

  return (
    <div
      className="scrollbar-hide bg-fondo-app"
      style={{
        padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 48px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 36,
        overflowY: 'auto',
        maxHeight: 'calc(100vh - 4rem)',
      }}
    >
      <HeaderSaludo nombre={nombreCorto} onContinuar={() => setActiveSection('modules')} />

      <AvisoDatosEjemplo>
        Tu puntaje y su evolución todavía no salen de tus simuladores; se calcularán con tus resultados reales.
      </AvisoDatosEjemplo>

      {/* El contador de estrellas va a la derecha del puntaje, en el espacio
          libre junto a la barra; en pantallas angostas baja a su propia fila. */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '24px 40px' }}>
        <div style={{ flex: '1 1 600px', minWidth: 0 }}>
          <PuntajeHero
            puntaje={puntajeActual}
            aciertos={aciertosActuales}
            primero={primero}
            ultimo={ultimo}
            delta={delta}
            subio={subio}
            metaVisible={metaVisible}
            onToggleMeta={() => setMetaVisible((v) => !v)}
            metaCeneval={metaCeneval}
            facultad={meta.facultad}
            onEditarMeta={() => setEditandoMeta(true)}
          />
        </div>
        <div style={{ flex: '0 0 auto', marginLeft: 'auto', maxWidth: '100%' }}>
          <ContadorEstrellas {...resumen(estrellas, new Date())} />
        </div>
      </div>
      {editandoMeta && (
        <EditorMeta
          meta={meta}
          onGuardar={(nueva) => { guardarMeta(nueva); setEditandoMeta(false); }}
          onCerrar={() => setEditandoMeta(false)}
        />
      )}

      <EvolucionBlock
        historial={historial}
        primero={primero}
        ultimo={ultimo}
        delta={delta}
        subio={subio}
        metaCeneval={metaCeneval}
        metaVisible={metaVisible}
        onIniciar={() => setActiveSection('exam')}
      />

      <TuMaterial
        onAbrirModulo={(id) => setActiveSection('modules', id)}
      />
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────── */

function HeaderSaludo({ nombre, onContinuar }) {
  return (
    <header
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px 24px',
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
        Hola, {nombre}
      </h1>
      <button
        type="button"
        onClick={onContinuar}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          minHeight: 56,
          padding: '6px 20px 6px 8px',
          borderRadius: 999,
          border: '1px solid rgb(var(--c-ink) / calc(0.13 * var(--borde-k)))',
          background: 'transparent',
          color: 'rgb(var(--c-ink) / 0.9)',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 44,
            height: 44,
            borderRadius: 999,
            background: 'rgb(var(--c-gold-fill))',
            flexShrink: 0,
          }}
        >
          <Play size={18} fill="rgb(var(--c-on-gold))" color="rgb(var(--c-on-gold))" strokeWidth={0} aria-hidden="true" />
        </span>
        <span>
          <span style={{ display: 'block', fontSize: 12, color: 'rgb(var(--c-ink) / 0.6)' }}>
            Continuar clase
          </span>
          {/* TODO(rediseno): la "última clase vista" no existe en el mock. */}
          <span style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'rgb(var(--c-ink))' }}>
            Geometría analítica
          </span>
        </span>
      </button>
    </header>
  );
}

/* ──────────────────────────────────────────────────────────────────────────── */

function PuntajeHero({
  puntaje,
  aciertos,
  primero,
  ultimo,
  delta,
  subio,
  metaVisible,
  onToggleMeta,
  metaCeneval,
  facultad,
  onEditarMeta,
}) {
  const { min, max } = ESCALA_PUNTAJE;
  const absDelta = Math.abs(delta);
  const faltante = metaCeneval - ultimo;

  // Para la barra: posición en 0–1 de primero y último, y de la meta.
  const pos = (v) => Math.max(0, Math.min(1, (v - min) / (max - min)));
  const posPrimero = pos(primero);
  const posUltimo = pos(ultimo);
  const posMeta = pos(metaCeneval);
  const rangeStart = Math.min(posPrimero, posUltimo);
  const rangeEnd = Math.max(posPrimero, posUltimo);

  return (
    <section
      aria-label="Puntaje estimado EXANI-II"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '24px 56px',
      }}
    >
      <div style={{ flex: '0 1 auto', minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'rgb(var(--c-ink) / 0.9)' }}>
          Puntaje estimado EXANI-II
        </div>
        <div
          style={{
            marginTop: 6,
            fontFamily: '"Bricolage Grotesque", sans-serif',
            fontWeight: 800,
            fontSize: 'clamp(56px, 12vw, 112px)',
            lineHeight: 0.9,
            letterSpacing: '-0.04em',
            color: 'rgb(var(--c-gold-bright))',
          }}
        >
          {puntaje.toLocaleString('es-MX')}
        </div>
        <div
          style={{
            marginTop: 16,
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px 20px',
            fontSize: 15,
          }}
        >
          <span style={{ color: 'rgb(var(--c-ink) / 0.9)' }}>
            <strong style={{ fontWeight: 600, color: 'rgb(var(--c-ink))' }}>{aciertos}</strong> / {mockSimuladorPreguntas} aciertos
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 600,
              // HANDOFF: baja de puntaje en gris, no en rojo.
              color: subio ? 'rgb(var(--c-gold-bright))' : 'rgb(var(--c-ink) / 0.8)',
            }}
          >
            {subio ? (
              <ArrowUp size={14} strokeWidth={2.6} aria-hidden="true" />
            ) : (
              <ArrowDown size={14} strokeWidth={2.6} aria-hidden="true" />
            )}
            {absDelta} puntos
          </span>
        </div>
      </div>

      <div style={{ flex: '1 1 420px', minWidth: 0, maxWidth: 660 }}>
        <BarraEscalaCeneval
          min={min}
          max={max}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          posPrimero={posPrimero}
          posUltimo={posUltimo}
          posMeta={posMeta}
          primero={primero}
          ultimo={ultimo}
          metaCeneval={metaCeneval}
          metaVisible={metaVisible}
        />
        <div style={{ marginTop: 8, fontSize: 16, color: 'rgb(var(--c-ink) / 0.9)' }}>
          Has subido{' '}
          <strong
            style={{
              fontFamily: '"Bricolage Grotesque", sans-serif',
              fontWeight: 700,
              fontSize: 28,
              letterSpacing: '-0.02em',
              color: subio ? 'rgb(var(--c-gold-bright))' : 'rgb(var(--c-ink) / 0.8)',
            }}
          >
            {absDelta} puntos
          </strong>{' '}
          desde tu primer simulador
        </div>
        <div
          style={{
            marginTop: 14,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '10px 16px',
          }}
        >
          <BotonSecundario
            onClick={onToggleMeta}
            aria-pressed={metaVisible}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              padding: '8px 16px',
              border: '1px solid rgb(var(--c-info) / 0.45)',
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
          </BotonSecundario>
          <span style={{ fontSize: 13, color: 'rgb(var(--c-ink) / 0.6)' }}>
            Estimación. No es resultado oficial del EXANI-II.
          </span>
          {metaVisible && (
            <>
              <span style={{ fontSize: 13, color: 'rgb(var(--c-info))', fontWeight: 600 }}>
                Meta {metaCeneval.toLocaleString('es-MX')} · {facultad}
                {faltante > 0 ? ` · diferencia ${faltante} pts` : ' · meta alcanzada'}
              </span>
              <Boton size="sm" variant="ghost" onClick={onEditarMeta}>Editar mi meta</Boton>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────────────────── */

function BarraEscalaCeneval({
  min,
  max,
  rangeStart,
  rangeEnd,
  posPrimero,
  posUltimo,
  posMeta,
  primero,
  ultimo,
  metaCeneval,
  metaVisible,
}) {
  const W = 600;
  const H = 126;
  const padL = 20;
  const padR = 20;
  const barW = W - padL - padR;
  const toX = (p) => padL + p * barW;

  const metaX = toX(posMeta);
  const metaAnchor = metaX < 90 ? 'start' : metaX > W - 90 ? 'end' : 'middle';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Escala del puntaje estimado de ${min} a ${max}: empezaste en ${primero} y hoy vas en ${ultimo}`}
      style={{ display: 'block', width: '100%', height: 'auto' }}
    >
      <text x={padL} y={34} fontSize={13} fill="rgb(var(--c-ink))" fillOpacity={0.6}>
        {min}
      </text>
      <text x={W - padR} y={34} textAnchor="end" fontSize={13} fill="rgb(var(--c-ink))" fillOpacity={0.6}>
        {max}
      </text>

      <rect
        x={padL}
        y={56}
        width={barW}
        height={14}
        rx={7}
        fill="rgb(var(--c-ink))"
        fillOpacity={0.09}
      />
      <rect
        x={padL}
        y={56}
        width={barW * rangeEnd}
        height={14}
        rx={7}
        fill="rgb(var(--c-gold-bright))"
        fillOpacity={0.32}
      />
      <rect
        x={toX(rangeStart)}
        y={56}
        width={barW * (rangeEnd - rangeStart)}
        height={14}
        rx={7}
        fill="rgb(var(--c-gold-bright))"
      />

      {metaVisible && (
        <g>
          <line
            x1={metaX}
            x2={metaX}
            y1={44}
            y2={102}
            stroke="rgb(var(--c-info))"
            strokeWidth={2.5}
            strokeDasharray="5 4"
          />
          <text
            x={metaX}
            y={120}
            textAnchor={metaAnchor}
            fontSize={14}
            fontWeight={600}
            fill="rgb(var(--c-info))"
          >
            Meta · {metaCeneval.toLocaleString('es-MX')}
          </text>
        </g>
      )}

      <circle
        cx={toX(posPrimero)}
        cy={63}
        r={8}
        fill="rgb(var(--c-on-gold))"
        stroke="rgb(var(--c-gold-bright))"
        strokeWidth={3}
      />
      <text x={toX(posPrimero)} y={96} textAnchor="middle" fontSize={13} fill="rgb(var(--c-ink) / 0.8)">
        Inicio · {primero.toLocaleString('es-MX')}
      </text>

      <circle
        cx={toX(posUltimo)}
        cy={63}
        r={12}
        fill="rgb(var(--c-gold-bright))"
        stroke="rgb(var(--c-on-gold))"
        strokeWidth={4}
      />
      <text
        x={toX(posUltimo)}
        y={34}
        textAnchor="middle"
        fontSize={14}
        fontWeight={700}
        fill="rgb(var(--c-ink))"
      >
        Hoy · {ultimo.toLocaleString('es-MX')}
      </text>
    </svg>
  );
}

/* ──────────────────────────────────────────────────────────────────────────── */

function EvolucionBlock({
  historial,
  primero,
  ultimo,
  delta,
  subio,
  metaCeneval,
  metaVisible,
  onIniciar,
}) {
  const absDelta = Math.abs(delta);

  return (
    <section
      aria-label="Evolución del simulador EXANI-II"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 24,
      }}
    >
      <div
        className="bloque"
        style={{
          flex: '1 1 100%',
          minWidth: 0,
          boxSizing: 'border-box',
          padding: 28,
          borderRadius: 18,
          background: 'rgb(var(--c-navy))',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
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
              background: 'rgb(var(--c-gold-bright) / 0.14)',
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgb(var(--c-gold-bright))"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="8" />
              <circle cx="12" cy="12" r="3" />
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
              Simulador EXANI-II
            </h2>
            <div style={{ fontSize: 14, color: 'rgb(var(--c-ink) / 0.8)' }}>
              {mockSimuladorPreguntas} preguntas · da puntaje estimado
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            gap: '16px 28px',
          }}
        >
          <div style={{ flex: '0 0 auto' }}>
            <div
              style={{
                fontFamily: '"Bricolage Grotesque", sans-serif',
                fontWeight: 800,
                fontSize: 64,
                lineHeight: 0.95,
                letterSpacing: '-0.03em',
                color: 'rgb(var(--c-ink))',
              }}
            >
              {historial.length}
            </div>
            <div style={{ fontSize: 14, color: 'rgb(var(--c-ink) / 0.8)' }}>completos</div>
          </div>

          <div style={{ flex: '1 1 260px', minWidth: 0, height: 140 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={historial}
                margin={{ top: 16, right: 16, bottom: 4, left: 0 }}
              >
                <defs>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgb(var(--c-gold-bright))" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="rgb(var(--c-gold-bright))" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgb(var(--c-ink) / 0.04)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'rgb(var(--c-ink) / 0.8)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[ESCALA_PUNTAJE.min, ESCALA_PUNTAJE.max]}
                  tick={{ fill: 'rgb(var(--c-ink) / 0.6)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    background: 'rgb(var(--c-void))',
                    border: '1px solid rgb(var(--c-ink) / calc(0.1 * var(--borde-k)))',
                    borderRadius: 10,
                    color: 'rgb(var(--c-ink))',
                    fontSize: 13,
                  }}
                  cursor={{ stroke: 'rgb(var(--c-ink) / 0.15)' }}
                  formatter={(v) => [`${Number(v).toLocaleString('es-MX')} pts`, 'Puntaje estimado']}
                />
                {metaVisible && (
                  <ReferenceLine
                    y={metaCeneval}
                    stroke="rgb(var(--c-info))"
                    strokeDasharray="5 4"
                    label={{
                      value: `Meta ${metaCeneval}`,
                      position: 'insideTopRight',
                      fill: 'rgb(var(--c-info))',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="ceneval"
                  stroke="rgb(var(--c-gold-bright))"
                  strokeWidth={2.5}
                  fill="url(#goldFill)"
                  dot={{ r: 4, fill: 'rgb(var(--c-navy))', stroke: 'rgb(var(--c-gold-bright))', strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: 'rgb(var(--c-gold-bright))', stroke: 'rgb(var(--c-on-gold))', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px 14px',
            fontSize: 15,
            color: 'rgb(var(--c-ink) / 0.8)',
          }}
        >
          <span>
            Primero <strong style={{ fontWeight: 700, color: 'rgb(var(--c-ink))' }}>{primero.toLocaleString('es-MX')}</strong>
          </span>
          <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
          <span>
            Último <strong style={{ fontWeight: 700, color: 'rgb(var(--c-ink))' }}>{ultimo.toLocaleString('es-MX')}</strong>
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              marginLeft: 'auto',
              fontWeight: 600,
              color: subio ? 'rgb(var(--c-gold-bright))' : 'rgb(var(--c-ink) / 0.8)',
            }}
          >
            {subio ? (
              <ArrowUp size={14} strokeWidth={2.6} aria-hidden="true" />
            ) : (
              <ArrowDown size={14} strokeWidth={2.6} aria-hidden="true" />
            )}
            {absDelta} puntos
          </span>
        </div>

        <div style={{ marginTop: 'auto' }}>
          <BotonPrimario onClick={onIniciar}>Iniciar simulador o quiz</BotonPrimario>
        </div>
      </div>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────────────────── */

function TuMaterial({ onAbrirModulo }) {
  return (
    <section aria-label="Tu material">
      <h2 className="m-0 mb-4 font-display font-bold text-xl text-white tracking-tight">
        Tu material
      </h2>
      <TarjetasAreas modulos={mockModules} onAbrirModulo={onAbrirModulo} />
    </section>
  );
}
