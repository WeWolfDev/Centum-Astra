import IconSubject from '../rediseno/IconSubject';
import { areaDeModulo } from '../../config/areas';
import { useAreas } from '../../context/AreasContext';

const NOTA = 'm-0 px-3 py-2 text-[13px] text-white/70';

/** "Mis áreas" del menú del alumno: un clic abre todo lo de esa área (#138). */
export default function MenuAreas({ activa, onAbrir }) {
  const { areas, cargando, error, recargar } = useAreas();
  return (
    <section aria-labelledby="menu-areas" className="mt-4">
      <h2 id="menu-areas" className="m-0 px-3 pb-1.5 text-xs font-semibold text-white/70">Mis áreas</h2>
      {areas.map(area => {
        const actual = area.id === activa;
        return (
          <button
            key={area.id}
            type="button"
            onClick={() => onAbrir(area.id)}
            aria-current={actual ? 'page' : undefined}
            className={`nav-link ${actual ? 'nav-link-active' : ''}`}
            style={{ marginBottom: 2 }}
          >
            <IconSubject name={areaDeModulo(area)?.icono ?? 'math'} size={16} style={{ flexShrink: 0, opacity: actual ? 1 : 0.7 }} />
            <span className="min-w-0 leading-snug">
              {area.title}
              {area.curso && <span className="block text-[11px] text-white/70">{area.curso}</span>}
            </span>
          </button>
        );
      })}
      {areas.length === 0 && cargando && <p role="status" className={NOTA}>Cargando…</p>}
      {areas.length === 0 && !cargando && !error && <p className={NOTA}>Tu grupo todavía no tiene áreas.</p>}
      {error && (
        <p role="alert" className={NOTA}>
          No pudimos cargar tus áreas.{' '}
          <button type="button" onClick={() => void recargar()} className="p-0 bg-transparent font-semibold text-gold-bright underline cursor-pointer">
            Reintentar
          </button>
        </p>
      )}
    </section>
  );
}
