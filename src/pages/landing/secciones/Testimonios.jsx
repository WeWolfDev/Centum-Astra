import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Quote } from 'lucide-react';

// Carrusel horizontal de testimonios: se desliza con el dedo o con los botones.
function iniciales(nombre) {
  return nombre.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase();
}

function Tarjeta({ testimonio }) {
  return (
    <li
      className="tarjeta flex flex-col gap-5 rounded-2xl p-6"
      style={{
        flex: '0 0 min(340px, 82vw)',
        scrollSnapAlign: 'start',
      }}
    >
      <Quote size={28} color="rgb(var(--c-gold-bright))" aria-hidden="true" />
      <p className="m-0 text-white text-[17px] leading-relaxed">“{testimonio.texto}”</p>
      <div className="mt-auto flex items-center gap-3">
        <span className="grid place-items-center rounded-full font-bold text-[15px]" style={{ width: 44, height: 44, background: 'rgb(var(--c-gold-fill))', color: 'rgb(var(--c-on-gold))' }} aria-hidden="true">
          {iniciales(testimonio.nombre)}
        </span>
        <div>
          <p className="m-0 text-white font-semibold text-[15px]">{testimonio.nombre}</p>
          <p className="m-0 text-white/65 text-[13px]">
            {testimonio.carrera}{testimonio.universidad ? ` · ${testimonio.universidad}` : ''}
          </p>
          {testimonio.logro && (
            <p className="m-0 mt-0.5 text-gold-bright font-semibold text-[13px]">{testimonio.logro}</p>
          )}
        </div>
      </div>
    </li>
  );
}

export default function Testimonios({ testimonios }) {
  const carrilRef = useRef(null);

  function mover(direccion) {
    const carril = carrilRef.current;
    if (!carril) return;
    carril.scrollBy({ left: direccion * carril.clientWidth * 0.8, behavior: 'smooth' });
  }

  return (
    <div>
      <div className="flex justify-end gap-2 mb-4">
        <button type="button" onClick={() => mover(-1)} aria-label="Testimonio anterior" className="grid place-items-center rounded-full border border-white/20 text-white hover:bg-white/10" style={{ width: 44, height: 44 }}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => mover(1)} aria-label="Testimonio siguiente" className="grid place-items-center rounded-full border border-white/20 text-white hover:bg-white/10" style={{ width: 44, height: 44 }}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <ul
        ref={carrilRef}
        aria-label="Testimonios"
        tabIndex={0}
        className="scrollbar-hide flex gap-4 m-0 p-0 list-none"
        style={{ overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 4 }}
      >
        {testimonios.map(t => <Tarjeta key={t.id} testimonio={t} />)}
      </ul>
    </div>
  );
}
