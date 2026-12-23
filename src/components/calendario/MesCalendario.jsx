import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cuadricula } from '../../lib/calendario';
import { fechaLocal } from '../../lib/estrellas';

const SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold-bright';
const FLECHA = `grid place-items-center w-11 h-11 rounded-[10px] bg-transparent text-white cursor-pointer hover:bg-white/5 ${FOCO}`;

const nombreMes = fecha => {
  const texto = fecha.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return texto[0].toUpperCase() + texto.slice(1);
};

// Mes con un punto en los días que tienen algo. El día elegido se quita al
// tocarlo otra vez.
export default function MesCalendario({ hoy, marcas, elegido, onElegir }) {
  const [mes, setMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const diaHoy = fechaLocal(hoy);

  function mover(paso) {
    setMes(actual => new Date(actual.getFullYear(), actual.getMonth() + paso, 1));
    onElegir(null);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => mover(-1)} aria-label="Mes anterior" className={FLECHA}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <p aria-live="polite" className="m-0 text-[15px] font-bold text-white">{nombreMes(mes)}</p>
        <button type="button" onClick={() => mover(1)} aria-label="Mes siguiente" className={FLECHA}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-7 mt-2">
        {SEMANA.map(d => (
          <span key={d} aria-hidden="true" className="pb-1.5 text-center text-xs font-semibold text-white/70">{d}</span>
        ))}
        {cuadricula(mes.getFullYear(), mes.getMonth()).map((fecha, i) => {
          if (!fecha) return <span key={`hueco-${i}`} />;
          const dia = fechaLocal(fecha);
          const delDia = marcas.filter(m => m.dia === dia);
          const activo = dia === elegido;
          const esHoy = dia === diaHoy;
          const nombre = fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'long' });
          return (
            <button
              key={dia}
              type="button"
              onClick={() => onElegir(activo ? null : dia)}
              aria-pressed={activo}
              aria-current={esHoy ? 'date' : undefined}
              aria-label={delDia.length ? `${nombre}, ${delDia.length} ${delDia.length === 1 ? 'actividad' : 'actividades'}` : nombre}
              title={delDia.map(m => m.evento.titulo).join('\n') || undefined}
              className={
                `h-11 flex flex-col items-center justify-center gap-[3px] rounded-xl border-2 text-sm leading-none tabular-nums cursor-pointer transition-colors ${FOCO} ` +
                (activo ? 'bg-white text-space-void border-white ' : `bg-transparent text-white hover:bg-white/5 ${esHoy ? 'border-white ' : 'border-transparent '}`) +
                (esHoy || delDia.length ? 'font-bold' : 'font-medium')
              }
            >
              {fecha.getDate()}
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: delDia.length ? (activo ? 'rgb(var(--c-gold-fill))' : 'rgb(var(--c-gold-bright))') : 'transparent' }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
