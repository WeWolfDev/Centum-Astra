import { ChevronLeft, ChevronRight } from 'lucide-react';
import { nombreMes } from '../../lib/calendario';

const FLECHA =
  'grid place-items-center w-11 h-11 rounded-[10px] bg-transparent text-white cursor-pointer hover:bg-white/5 ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold-bright';

/** Mes en curso con flechas para cambiarlo. `onMes` recibe el día 1 del nuevo mes. */
export default function CabeceraMes({ mes, onMes, grande = false }) {
  const mover = paso => onMes(new Date(mes.getFullYear(), mes.getMonth() + paso, 1));
  return (
    <div className={`flex items-center ${grande ? 'gap-1' : 'justify-between -mb-2'}`}>
      <button type="button" onClick={() => mover(-1)} aria-label="Mes anterior" className={FLECHA}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <p aria-live="polite" className={`m-0 font-bold text-white text-center ${grande ? 'text-lg min-w-[170px]' : 'text-[15px]'}`}>
        {nombreMes(mes)}
      </p>
      <button type="button" onClick={() => mover(1)} aria-label="Mes siguiente" className={FLECHA}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
