import { useEffect, useRef, useState } from 'react';
import { ChevronsRight, X } from 'lucide-react';
import CabeceraMes from './CabeceraMes';
import EstadoLista from './EstadoLista';
import ListaMarcas from './ListaMarcas';
import MesCalendario from './MesCalendario';
import { fechaCorta, fechaDeDia } from '../../lib/calendario';
import Boton from '../rediseno/Boton';

const CUANTAS_SIGUEN = 4;

// Calendario al lado de la página: al abrirlo, el contenido se acomoda y no
// queda tapado. En celular ocupa toda la pantalla (`pantallaCompleta`).
export default function PanelCalendario({ calendario, onOcultar, onAbrir, onVerCompleto, pantallaCompleta = false }) {
  const { marcas, esEjemplo, cargando, error, recargar, pedirMes } = calendario;
  const [ahora] = useState(() => new Date());
  const [mes, setMes] = useState(ahora);
  const [elegido, setElegido] = useState(null);
  const cerrar = useRef(null);

  useEffect(() => {
    if (!pantallaCompleta) return undefined;
    cerrar.current?.focus();
    const alTeclear = e => {
      if (e.key === 'Escape') onOcultar();
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [pantallaCompleta, onOcultar]);

  const visibles = elegido
    ? marcas.filter(m => m.dia === elegido)
    : marcas.filter(m => m.hasta >= ahora).slice(0, CUANTAS_SIGUEN);
  const Icono = pantallaCompleta ? X : ChevronsRight;

  return (
    <aside
      id="panel-calendario"
      aria-label="Calendario"
      role={pantallaCompleta ? 'dialog' : undefined}
      aria-modal={pantallaCompleta || undefined}
      className={
        'scrollbar-hide flex flex-col gap-4 p-4 overflow-y-auto bg-space-deep ' +
        (pantallaCompleta ? 'fixed inset-0 z-[60]' : 'w-[340px] shrink-0 border-l border-white/10')
      }
      style={pantallaCompleta ? undefined : { maxHeight: 'calc(100vh - 52px)' }}
    >
      <div className="flex items-center justify-between">
        <h2 className="m-0 font-display font-bold text-xl text-white">Calendario</h2>
        <button
          ref={cerrar}
          type="button"
          onClick={onOcultar}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-[10px] bg-transparent text-sm font-semibold text-white cursor-pointer hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-bright"
        >
          {pantallaCompleta ? 'Cerrar' : 'Ocultar'} <Icono size={18} aria-hidden="true" />
        </button>
      </div>

      <CabeceraMes mes={mes} onMes={m => { setMes(m); pedirMes(m); setElegido(null); }} />
      <MesCalendario mes={mes} hoy={ahora} marcas={marcas} elegido={elegido} onElegir={setElegido} />

      <section aria-labelledby="calendario-lista" className="pt-3 border-t border-white/10">
        <h3 id="calendario-lista" className="m-0 mb-1 text-sm font-bold text-white">
          {elegido ? fechaCorta(fechaDeDia(elegido)) : 'Lo que sigue'}
        </h3>
        {visibles.length > 0 && <ListaMarcas marcas={visibles} ahora={ahora} onAbrir={onAbrir} />}
        <EstadoLista
          error={error}
          cargando={cargando}
          onReintentar={recargar}
          vacio={visibles.length === 0 && (elegido ? 'No hay actividades este día.' : 'No hay actividades próximas.')}
        />
      </section>

      <div className="mt-auto pt-2 flex flex-col gap-3">
        {esEjemplo && (
          <p className="m-0 text-[13px] leading-relaxed text-white/75">
            <strong className="font-semibold text-white">Datos de ejemplo.</strong> Estas fechas no son reales.
          </p>
        )}
        <Boton variant="secundario" onClick={onVerCompleto} className="w-full">Ver calendario completo</Boton>
      </div>
    </aside>
  );
}
