// Clases de un área con su material real (#82, #138). La RLS ya limita a
// lo publicado de los módulos habilitados para su grupo. Los archivos se ven en
// el navegador con una URL firmada corta y sin botón de descarga (HANDOFF);
// guardarlos desde el navegador no se puede impedir del todo.
import { useCallback, useState } from 'react';
import { ChevronDown, ExternalLink, Link2, Play } from 'lucide-react';
import {
  dismissFileNotice,
  enlaceSeguro,
  formatoDeArchivo,
  listFileNotices,
  listModuleSessions,
  tamanoLegible,
} from '../../lib/materialService';
import { Aviso } from '../../components/rediseno/Aviso';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
import Boton from '../../components/rediseno/Boton';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import PdfCard from '../../components/rediseno/PdfCard';
import useAbrirArchivo from '../../hooks/useAbrirArchivo';
import useCarga from '../../hooks/useCarga';

const TINTA = 'rgb(var(--c-ink))';
const TINTA_SUAVE = 'rgb(var(--c-ink) / 0.6)';

function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

/** Archivos que el alumno abrió y después se reemplazaron o se retiraron. */
function AvisosDeMaterial({ avisos, onCerrar }) {
  if (!avisos?.length) return null;
  return (
    <section aria-label="Avisos de material" className="flex flex-col gap-2">
      {avisos.map(a => (
        <div
          key={a.materialId}
          className="flex items-center gap-3 flex-wrap rounded-xl border border-advertencia/30 bg-advertencia/10 px-4 py-3 text-sm"
        >
          <p className="m-0 flex-1 min-w-[200px]" style={{ color: TINTA }}>
            {a.change === 'replaced'
              ? `«${a.title}» fue reemplazado el ${fechaCorta(a.changedAt)}. Ábrelo de nuevo para ver la versión nueva.`
              : `«${a.title}» fue borrado el ${fechaCorta(a.changedAt)} y ya no está disponible.`}
          </p>
          <Boton size="sm" variant="ghost" onClick={() => { void onCerrar(a.materialId); }} aria-label={`Cerrar aviso de ${a.title}`}>
            Entendido
          </Boton>
        </div>
      ))}
    </section>
  );
}

function EnlaceCard({ material }) {
  const enlace = enlaceSeguro(material.url);
  if (!enlace) return null;
  const Icono = material.kind === 'video_link' ? Play : Link2;
  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3.5 rounded-xl px-4 py-3.5 no-underline"
      style={{ background: 'rgb(var(--c-ink) / 0.05)', border: '1px solid rgb(var(--c-ink) / calc(0.08 * var(--borde-k)))' }}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-gold-bright/10 text-gold-bright">
        <Icono size={20} strokeWidth={1.7} aria-hidden="true" />
      </span>
      <span className="flex-1 min-w-0 text-sm font-semibold" style={{ color: 'rgb(var(--c-ink) / 0.9)' }}>{material.title}</span>
      <ExternalLink size={15} aria-hidden="true" style={{ color: TINTA_SUAVE }} />
      <span className="sr-only">(se abre en otra pestaña)</span>
    </a>
  );
}

function ClaseAlumno({ clase, numero, onAbrirArchivo }) {
  const [abierta, setAbierta] = useState(false);
  // Un enlace que no es http(s) no se muestra, así que tampoco se cuenta.
  const visibles = clase.materials.filter(m => m.storagePath || enlaceSeguro(m.url));
  const total = visibles.length;
  const panelId = `clase-${clase.id}-contenido`;
  return (
    <section
      className="flex flex-col overflow-hidden rounded-2xl"
      style={{ border: '1.5px solid var(--contorno)', background: 'var(--superficie)', boxShadow: 'var(--sombra-superficie)' }}
    >
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls={panelId}
        onClick={() => setAbierta(a => !a)}
        className="flex w-full min-h-[44px] items-center gap-4 border-0 bg-transparent px-5 py-4 text-left cursor-pointer"
        style={{ color: 'inherit', fontFamily: 'inherit' }}
      >
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold" style={{ border: '1.5px solid rgb(var(--c-ink) / 0.3)', color: TINTA }}>
          {numero}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold" style={{ color: TINTA }}>{clase.title}</span>
          <span className="block text-xs" style={{ color: TINTA_SUAVE }}>
            {total === 0 ? 'Sin material' : `${total} recurso${total === 1 ? '' : 's'}`}
          </span>
        </span>
        <ChevronDown size={20} aria-hidden="true" style={{ color: TINTA_SUAVE, transform: abierta ? 'rotate(180deg)' : 'none' }} />
      </button>
      {abierta && (
        <div id={panelId} className="flex flex-col gap-2 px-5 pb-4">
          {total === 0 && <p className="m-0 text-sm" style={{ color: TINTA_SUAVE }}>Sin material publicado en esta clase.</p>}
          {visibles.map(m => (m.storagePath ? (
            <PdfCard
              key={m.id}
              nombre={m.title}
              tamano={tamanoLegible(m.fileSize)}
              formato={formatoDeArchivo(m)}
              onVer={() => { void onAbrirArchivo(m); }}
              canDownload={false}
            />
          ) : (
            <EnlaceCard key={m.id} material={m} />
          )))}
        </div>
      )}
    </section>
  );
}

function Temas({ modulo, onAbrirArchivo }) {
  const cargar = useCallback(() => listModuleSessions(modulo.id), [modulo.id]);
  const { cargando, error, datos, recargar } = useCarga(cargar);
  const temas = (datos?.topics ?? []).filter(t => t.sessions.length > 0);

  if (cargando || error) return <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />;
  if (temas.length === 0) {
    return <EstadoVacio titulo="Sin clases" descripcion={`${modulo.title} aún no tiene clases publicadas.`} />;
  }
  return temas.map(tema => (
    <section key={tema.id} aria-labelledby={`tema-${tema.id}`} className="flex flex-col gap-3">
      <h2 id={`tema-${tema.id}`} className="m-0 font-display text-lg font-bold" style={{ color: TINTA }}>{tema.title}</h2>
      {tema.sessions.map((clase, i) => (
        <ClaseAlumno key={clase.id} clase={clase} numero={i + 1} onAbrirArchivo={onAbrirArchivo} />
      ))}
    </section>
  ));
}

export default function ClasesArea({ modulo }) {
  const avisos = useCarga(listFileNotices);
  const [error, setError] = useState('');
  // Abrir un archivo registra la apertura: si tenía aviso de reemplazo, desaparece.
  const archivo = useAbrirArchivo({ onError: setError, onAbierto: () => avisos.recargar() });

  async function cerrarAviso(materialId) {
    setError('');
    try {
      await dismissFileNotice(materialId);
      await avisos.recargar();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <AvisosDeMaterial avisos={avisos.datos} onCerrar={cerrarAviso} />
      {avisos.error && (
        <div role="alert" className="flex items-center gap-3 flex-wrap rounded-xl border border-peligro/30 bg-peligro/10 px-4 py-3 text-sm">
          <p className="m-0 flex-1 min-w-[200px]" style={{ color: TINTA }}>
            No pudimos revisar si cambió tu material que ya abriste.
          </p>
          <Boton size="sm" variant="secundario" onClick={() => { void avisos.recargar(); }} aria-label="Reintentar avisos">
            Reintentar
          </Boton>
        </div>
      )}
      {error && <Aviso tipo="error" mensaje={error} onCerrar={() => setError('')} />}
      {archivo.enlace && <AvisoEnlaceArchivo {...archivo.enlace} onCerrar={archivo.cerrarEnlace} />}
      <Temas modulo={modulo} onAbrirArchivo={archivo.abrir} />
    </div>
  );
}
