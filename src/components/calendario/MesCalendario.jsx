import { SEMANA, cuadricula, nombreDia } from '../../lib/calendario';
import { fechaLocal } from '../../lib/estrellas';

const FOCO = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold-bright';

// Mes con un punto en los días que tienen algo. El día elegido se quita al
// tocarlo otra vez.
export default function MesCalendario({ mes, hoy, marcas, elegido, onElegir }) {
  const diaHoy = fechaLocal(hoy);

  return (
    <div className="grid grid-cols-7">
      {SEMANA.map(d => (
        <span key={d} aria-hidden="true" className="pb-1.5 text-center text-xs font-semibold text-white/70">{d}</span>
      ))}
      {cuadricula(mes.getFullYear(), mes.getMonth()).map((fecha, i) => {
        if (!fecha) return <span key={`hueco-${i}`} />;
        const dia = fechaLocal(fecha);
        const delDia = marcas.filter(m => m.dia === dia);
        const activo = dia === elegido;
        const esHoy = dia === diaHoy;
        return (
          <button
            key={dia}
            type="button"
            onClick={() => onElegir(activo ? null : dia)}
            aria-pressed={activo}
            aria-current={esHoy ? 'date' : undefined}
            aria-label={nombreDia(fecha, delDia.length)}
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
  );
}
