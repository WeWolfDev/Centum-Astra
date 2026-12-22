// Centum Notes del alumno (#54): tareas hechas en Canva que suben maestros y
// administradores. Por ahora el alumno solo las ve; no entrega nada (#121).
// Se abren como el resto del material: URL firmada corta y sin descarga.
import { useState } from 'react';
import { NotebookPen } from 'lucide-react';
import { formatoDeArchivo, listNotes, tamanoLegible } from '../../lib/materialService';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { Aviso } from '../../components/rediseno/Aviso';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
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

/** Agrupa por área conservando el orden de la lista (la nota más reciente primero). */
function porArea(notas) {
  const areas = new Map();
  for (const nota of notas) {
    const area = areas.get(nota.moduleId) ?? { id: nota.moduleId, title: nota.moduleTitle, notas: [] };
    areas.set(nota.moduleId, { ...area, notas: [...area.notas, nota] });
  }
  return [...areas.values()];
}

export default function CentumNotes() {
  if (!isSupabaseConfigured) {
    return (
      <div className="bg-space-void p-[clamp(20px,4vw,40px)]">
        <EstadoVacio
          icono={<NotebookPen size={24} strokeWidth={1.7} />}
          titulo="Centum Notes funciona con tu cuenta de Centum"
          descripcion="En el modo de ejemplo no hay tareas publicadas."
        />
      </div>
    );
  }
  return <NotesConectadas />;
}

export function NotesConectadas() {
  const { cargando, error, datos, recargar } = useCarga(listNotes);
  const [errorAbrir, setErrorAbrir] = useState('');
  const archivo = useAbrirArchivo({ onError: setErrorAbrir });
  const areas = porArea(datos ?? []);

  return (
    <div
      className="scrollbar-hide bg-space-void flex flex-col gap-7 overflow-y-auto"
      style={{ padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 48px)', maxHeight: 'calc(100vh - 4rem)', minHeight: '100%' }}
    >
      <header className="flex flex-col gap-2 max-w-2xl">
        <h1 className="m-0 font-display text-4xl font-bold tracking-tight" style={{ color: TINTA }}>Centum Notes</h1>
        <p className="m-0 text-sm leading-relaxed" style={{ color: TINTA_SUAVE }}>
          Las tareas que publican tus maestros. Ábrelas para repasar; no hace falta entregarlas.
        </p>
      </header>

      {errorAbrir && <Aviso tipo="error" mensaje={errorAbrir} onCerrar={() => setErrorAbrir('')} />}
      {archivo.enlace && <AvisoEnlaceArchivo {...archivo.enlace} onCerrar={archivo.cerrarEnlace} />}

      <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />
      {!cargando && !error && areas.length === 0 && (
        <EstadoVacio
          icono={<NotebookPen size={24} strokeWidth={1.7} />}
          titulo="Sin Centum Notes"
          descripcion="Cuando tus maestros publiquen una, aparecerá aquí."
        />
      )}
      {!cargando && !error && areas.map(area => (
        <section key={area.id} aria-labelledby={`notas-${area.id}`} className="flex flex-col gap-3">
          <h2 id={`notas-${area.id}`} className="m-0 font-display text-xl font-bold" style={{ color: TINTA }}>{area.title}</h2>
          <ul className="list-none m-0 p-0 flex flex-col gap-2">
            {area.notas.map(nota => (
              <li key={nota.id} className="flex flex-col gap-1">
                <PdfCard
                  nombre={nota.title}
                  tamano={tamanoLegible(nota.fileSize)}
                  formato={formatoDeArchivo(nota)}
                  onVer={() => { void archivo.abrir(nota); }}
                  canDownload={false}
                />
                <span className="px-1 text-xs" style={{ color: TINTA_SUAVE }}>
                  {nota.sessionTitle} · publicada el {fechaCorta(nota.publishedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
