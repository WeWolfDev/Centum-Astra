import { useEffect } from 'react';
import { CalendarDays } from 'lucide-react';
import { fechaLocal } from '../../lib/estrellas';
import { useCalendario } from '../../context/CalendarioContext';

// Abre y oculta el calendario desde la barra superior. Oculto, sigue avisando
// cuántas actividades hay hoy.
export default function BotonCalendario({ compacto }) {
  const calendario = useCalendario();
  // La barra superior solo existe con la sesión lista y los términos aceptados:
  // antes, la base no devolvería nada.
  const activar = calendario?.activar;
  useEffect(() => activar?.(), [activar]);
  if (!calendario?.disponible || calendario.pausado) return null;

  const { abierto, cambiar, marcas } = calendario;
  const hoy = fechaLocal(new Date());
  const cuantas = new Set(marcas.filter(m => m.dia === hoy).map(m => m.evento.id)).size;
  const aviso = !abierto && cuantas > 0;

  return (
    <button
      type="button"
      onClick={() => cambiar(!abierto)}
      aria-expanded={abierto}
      aria-controls="panel-calendario"
      aria-label={aviso ? `Calendario, ${cuantas} para hoy` : 'Calendario'}
      className={
        'relative inline-flex items-center justify-center gap-2 h-9 rounded-lg shrink-0 text-[13px] font-semibold cursor-pointer border transition-colors ' +
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright ' +
        (compacto ? 'w-9 ' : 'px-3 ') +
        (abierto ? 'bg-white text-space-void border-white' : 'bg-white/5 text-white border-white/10 hover:bg-white/10')
      }
    >
      <CalendarDays size={16} strokeWidth={1.8} aria-hidden="true" />
      {!compacto && 'Calendario'}
      {aviso && (
        <span
          aria-hidden="true"
          className={`rounded-full bg-gold-fill text-on-gold font-bold ${compacto ? 'absolute -top-1.5 -right-1.5 grid place-items-center min-w-[18px] h-[18px] px-1 text-[11px]' : 'px-2 py-0.5 text-xs'}`}
        >
          {compacto ? cuantas : `${cuantas} hoy`}
        </span>
      )}
    </button>
  );
}
