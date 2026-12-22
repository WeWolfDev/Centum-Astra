import StatCifra from './StatCifra';

// Tarjeta de KPI con ícono, cifra, etiqueta y badge opcional de cambio.
// Compone StatCifra para cifra/etiqueta — no duplica sus estilos.
//
// props:
//   icono     — componente lucide-react (p.ej. Users). Opcional.
//   cifra     — valor numérico o string.
//   etiqueta  — texto bajo la cifra.
//   tono      — color del ícono. Default 'dorado'.
//               'dorado' | 'exito' | 'info' | 'peligro' | 'advertencia' | 'violeta' | 'blanco' | 'suave'
//   cambio    — texto opcional ('+12%'). Si está presente, se muestra pastilla.
//   cambioUp  — bool. true → pastilla exito, false → pastilla peligro.
//   className — extra clases aplicadas al wrapper.
//
// El wrapper usa la superficie plana `.tarjeta` del tema.

const TONO_HEX = {
  dorado:      'rgb(var(--c-gold-bright))',
  exito:       'rgb(var(--c-exito))',
  info:        'rgb(var(--c-info))',
  peligro:     'rgb(var(--c-peligro))',
  advertencia: 'rgb(var(--c-advertencia))',
  violeta:     'rgb(var(--c-violeta))',
  blanco:      'rgb(var(--c-ink))',
  suave:       'rgb(var(--c-ink) / 0.8)',
};

// Clases estáticas: Tailwind JIT las detecta por scan de fuente, no por composición dinámica.
const HOVER_BORDER_POR_TONO = {
  dorado:      'hover:border-gold-bright/30',
  exito:       'hover:border-exito/30',
  info:        'hover:border-info/30',
  peligro:     'hover:border-peligro/30',
  advertencia: 'hover:border-advertencia/30',
  violeta:     'hover:border-violeta/30',
  blanco:      'hover:border-white/25',
  suave:       'hover:border-white/25',
};

export default function StatCard({
  icono: Icono,
  cifra,
  etiqueta,
  tono = 'dorado',
  cambio,
  cambioUp = true,
  className = '',
}) {
  const color = TONO_HEX[tono] || TONO_HEX.dorado;
  const hoverBorder = HOVER_BORDER_POR_TONO[tono] || HOVER_BORDER_POR_TONO.blanco;
  // StatCifra ya soporta estos tonos como enum.
  const tonoCifra = tono;

  return (
    <div
      className={
        'relative overflow-hidden rounded-2xl p-5 ' +
        'tarjeta ' +
        `${hoverBorder} transition-colors duration-300 ` +
        className
      }
    >
      <div className="relative flex items-start justify-between mb-3.5">
        {Icono && <Icono size={20} strokeWidth={1.7} style={{ color }} aria-hidden="true" />}
        {cambio && (
          <span
            className={
              'text-xs font-semibold rounded-full px-2 py-0.5 border ' +
              (cambioUp
                ? 'bg-exito/10 text-exito border-exito/20'
                : 'bg-peligro/10 text-peligro border-peligro/20')
            }
          >
            {cambio}
          </span>
        )}
      </div>

      <div className="relative">
        <StatCifra cifra={cifra} etiqueta={etiqueta} tono={tonoCifra} />
      </div>
    </div>
  );
}
