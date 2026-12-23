import { ICONOS } from './iconosEvento';
import { SEMANA, cuadricula, nombreDia } from '../../lib/calendario';
import { fechaLocal } from '../../lib/estrellas';

const CABEN = 2;

// El simulador va en bloque azul con acento dorado y el quiz con contorno
// (#136); además del estilo, cada tipo lleva su icono.
const ESTILO = {
  simulador: 'bloque bg-space-light border-transparent',
  quiz: 'border-gold-bright text-white',
  aviso: 'border-transparent bg-white/5 text-white',
  evento: 'border-transparent bg-white/5 text-white',
};

function Etiqueta({ evento }) {
  const Icono = ICONOS[evento.tipo];
  return (
    <span className={`flex items-center gap-1 w-full min-w-0 px-1 py-1 rounded-md border text-xs font-semibold leading-tight ${ESTILO[evento.tipo]}`}>
      <Icono size={13} strokeWidth={2} aria-hidden="true" className="shrink-0 text-gold-bright" />
      <span className="min-w-0 truncate xl:whitespace-normal xl:line-clamp-2">{evento.titulo}</span>
    </span>
  );
}

// Mes en grande, con el nombre de las actividades en cada día.
export default function MesCompleto({ mes, hoy, marcas, elegido, onElegir }) {
  const diaHoy = fechaLocal(hoy);
  const dias = cuadricula(mes.getFullYear(), mes.getMonth());
  const sobran = (7 - (dias.length % 7)) % 7;
  const casillas = [...dias, ...Array.from({ length: sobran }, () => null)];

  return (
    <div className="tarjeta rounded-2xl overflow-hidden">
      <div className="grid grid-cols-7 border-b border-white/10" aria-hidden="true">
        {SEMANA.map(d => <span key={d} className="py-2.5 text-center text-[13px] font-semibold text-white/75">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 -mr-px -mb-px">
        {casillas.map((fecha, i) => {
          if (!fecha) return <span key={`hueco-${i}`} className="border-r border-b border-white/10" />;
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
                'min-w-0 min-h-[108px] p-1.5 flex flex-col items-start gap-1 text-left cursor-pointer border-r border-b border-white/10 transition-colors ' +
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-gold-bright ' +
                (activo ? 'bg-white/10' : 'bg-transparent hover:bg-white/5')
              }
            >
              <span
                className={
                  'grid place-items-center w-7 h-7 rounded-full border-2 text-sm font-semibold tabular-nums ' +
                  (activo ? 'bg-white text-space-void border-white' : `text-white ${esHoy ? 'border-white' : 'border-transparent'}`)
                }
              >
                {fecha.getDate()}
              </span>
              {delDia.slice(0, CABEN).map(m => <Etiqueta key={m.id} evento={m.evento} />)}
              {delDia.length > CABEN && <span className="px-1.5 text-xs font-semibold text-white/75">+{delDia.length - CABEN} más</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
