// Videos de un área en el modo demo (con cuentas reales, VideosArea). Son de
// muestra: no hay nada que reproducir. Drive no da vistas ni duración, así que
// tampoco se muestran aquí.
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import IconSubject from '../../components/rediseno/IconSubject';
import { areaDeModulo } from '../../config/areas';
import { useMaterial } from '../../context/MaterialContext';
import { mockVideos } from '../../data/mockData';

function VideoCard({ video, icono }) {
  return (
    <article
      style={{
        display: 'block',
        width: '100%',
        textAlign: 'left',
        background: 'transparent',
        border: 'none',
        padding: 0,
        color: 'rgb(var(--c-ink) / 0.8)',
        minWidth: 0,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          borderRadius: 16,
          background: 'rgb(var(--c-navy))',
          border: '1px solid var(--contorno)',
          boxShadow: 'var(--sombra-superficie)',
          overflow: 'hidden',
        }}
      >
        {icono && (
          <IconSubject
            name={icono}
            size={undefined}
            strokeWidth={0.7}
            color="rgb(var(--c-ink) / 0.16)"
            style={{
              position: 'absolute',
              right: '4%',
              top: '8%',
              height: '84%',
              width: 'auto',
            }}
          />
        )}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%', top: '50%',
            width: 60, height: 60,
            marginLeft: -30, marginTop: -30,
            borderRadius: 999,
            background: 'rgb(var(--c-gold-fill))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <svg width="22" height="22" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M5 2.5v11l9-5.5z" fill="rgb(var(--c-on-gold))" />
          </svg>
        </span>
      </div>

      <div
        style={{
          marginTop: 12,
          fontFamily: '"Bricolage Grotesque", sans-serif',
          fontSize: 17, fontWeight: 600, lineHeight: 1.3,
          color: 'rgb(var(--c-ink))',
        }}
      >
        {video.title}
      </div>

      <div
        style={{
          marginTop: 8,
          display: 'flex', flexWrap: 'wrap',
          alignItems: 'center', gap: '6px 10px',
          fontSize: 13,
          color: 'rgb(var(--c-ink) / 0.6)',
        }}
      >
        <span>{video.instructor}</span>
      </div>
    </article>
  );
}

export default function VideosEjemplo({ modulo }) {
  const { videosDeVideoteca } = useMaterial();
  const videos = [...videosDeVideoteca, ...mockVideos].filter(v => v.subject === modulo.title);
  if (videos.length === 0) {
    return <EstadoVacio titulo="Sin videos" descripcion={`${modulo.title} aún no tiene videos publicados.`} />;
  }
  return (
    <div className="grid gap-x-6 gap-y-7" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
      {videos.map(v => <VideoCard key={v.id} video={v} icono={areaDeModulo(modulo)?.icono} />)}
    </div>
  );
}
