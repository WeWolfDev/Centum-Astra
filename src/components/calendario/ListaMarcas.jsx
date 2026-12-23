import { ChevronRight } from 'lucide-react';
import { ICONOS } from './iconosEvento';
import { TIPOS_EVENTO, detalleMarca, esEvaluacion } from '../../lib/calendario';

// Actividades con su tipo en icono y en texto, no solo en color (RNF-U-13). Las
// evaluaciones llevan a su sección; un aviso o evento solo se lee. `pie` agrega
// contenido debajo de cada una (audiencia y acciones, en el calendario completo).
export default function ListaMarcas({ marcas, ahora, onAbrir, pie }) {
  return (
    <ul className="m-0 p-0 list-none">
      {marcas.map(marca => {
        const { evento } = marca;
        const Icono = ICONOS[evento.tipo];
        const contenido = (
          <>
            <Icono size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-gold-bright" />
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-sm font-semibold leading-snug text-white break-words">{TIPOS_EVENTO[evento.tipo]}: {evento.titulo}</span>
              <span className="text-[13px] text-white/75">{detalleMarca(marca, ahora)}</span>
              {evento.descripcion && <span className="text-[13px] text-white/75 break-words">{evento.descripcion}</span>}
            </span>
          </>
        );
        return (
          <li key={marca.id} className="border-b border-white/10">
            {esEvaluacion(evento) ? (
              <button
                type="button"
                onClick={() => onAbrir(evento)}
                className="flex items-center gap-3 w-full min-h-[60px] py-2 bg-transparent text-left cursor-pointer hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-bright"
              >
                {contenido}
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-white/70" />
              </button>
            ) : (
              <div className="flex items-center gap-3 min-h-[60px] py-2">{contenido}</div>
            )}
            {pie?.(evento)}
          </li>
        );
      })}
    </ul>
  );
}
