// Meta del alumno en Inicio (#56): compara su puntaje estimado con la meta que
// él mismo propuso. Oculta por defecto (HANDOFF: "El progreso va antes que la meta").
import { useState } from 'react';
import { Flag } from 'lucide-react';
import useCarga from '../../hooks/useCarga';
import { META_OCULTA_POR_DEFECTO } from '../../config/rediseno';
import { clearMyGoal, getMyGoal, saveMyGoal } from '../../lib/metaService';
import Boton from '../../components/rediseno/Boton';
import EditorMeta from '../../components/rediseno/EditorMeta';
import EstadoCarga from '../../components/rediseno/EstadoCarga';

const puntos = valor => Math.round(valor).toLocaleString('es-MX');

function Comparacion({ meta, puntaje }) {
  if (puntaje === null) {
    return <p className="m-0 text-sm text-white/70">Termina un simulador o cuestionario para comparar tu puntaje con tu meta.</p>;
  }
  const faltan = meta.puntaje - Math.round(puntaje);
  return (
    <p className="m-0 text-sm text-white/80">
      Tu puntaje estimado promedio es <strong className="text-white">{puntos(puntaje)}</strong>
      {faltan > 0 ? `: te faltan ${puntos(faltan)} puntos para tu meta.` : ' y ya alcanza tu meta.'}
    </p>
  );
}

export default function MetaAlumno({ puntaje }) {
  const [visible, setVisible] = useState(!META_OCULTA_POR_DEFECTO);
  const { cargando, error, datos: meta, recargar } = useCarga(getMyGoal);
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState('');

  async function guardar(cambio) {
    setGuardando(true);
    setErrorGuardar('');
    try {
      await cambio();
      await recargar();
      setEditando(false);
    } catch (e) {
      setErrorGuardar(e.message);
    } finally {
      setGuardando(false);
    }
  }

  function abrirEditor() {
    setErrorGuardar('');
    setEditando(true);
  }

  return (
    <section aria-labelledby="inicio-meta" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="inicio-meta" className="m-0 font-display font-bold text-xl text-white tracking-tight">Tu meta</h2>
        <Boton size="sm" variant="secundario" aria-pressed={visible} onClick={() => setVisible(v => !v)}>
          <Flag size={14} aria-hidden="true" /> {visible ? 'Ocultar mi meta' : 'Ver mi meta'}
        </Boton>
      </div>
      {visible && (
        <div className="rounded-2xl bg-white/5 border border-white/10 p-4 md:p-5 flex flex-col gap-3">
          <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />
          {!cargando && !error && !meta && (
            <>
              <p className="m-0 text-sm text-white/80">
                Propón la facultad a la que aspiras y el puntaje que quieres alcanzar para ver cuánto te falta.
              </p>
              <div><Boton size="sm" onClick={abrirEditor}>Proponer mi meta</Boton></div>
            </>
          )}
          {meta && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="m-0 text-base font-semibold text-white">{meta.facultad}</p>
                <p className="m-0 font-display font-bold text-2xl text-info tabular-nums">Meta {puntos(meta.puntaje)}</p>
              </div>
              <Comparacion meta={meta} puntaje={puntaje} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="m-0 text-xs text-white/60">Es una estimación: no indica si apruebas o repruebas el EXANI-II.</p>
                <Boton size="sm" variant="ghost" onClick={abrirEditor}>Editar meta</Boton>
              </div>
            </>
          )}
        </div>
      )}
      {editando && (
        <EditorMeta
          meta={meta}
          guardando={guardando}
          error={errorGuardar}
          onGuardar={valores => void guardar(() => saveMyGoal(valores))}
          onQuitar={() => void guardar(clearMyGoal)}
          onCerrar={() => setEditando(false)}
        />
      )}
    </section>
  );
}
