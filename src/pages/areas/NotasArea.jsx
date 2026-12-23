// Centum Notes de un área (#54, #138): tareas hechas en Canva que suben maestros y
// administradores. Por ahora el alumno solo las ve; no entrega nada (#121).
// Se abren como el resto del material: URL firmada corta y sin descarga.
import { useState } from 'react';
import { NotebookPen } from 'lucide-react';
import { formatoDeArchivo, listNotes, tamanoLegible } from '../../lib/materialService';
import { Aviso } from '../../components/rediseno/Aviso';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import PdfCard from '../../components/rediseno/PdfCard';
import useAbrirArchivo from '../../hooks/useAbrirArchivo';
import useCarga from '../../hooks/useCarga';

const TINTA_SUAVE = 'rgb(var(--c-ink) / 0.6)';

function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

export default function NotasArea({ modulo }) {
  const { cargando, error, datos, recargar } = useCarga(listNotes);
  const [errorAbrir, setErrorAbrir] = useState('');
  const archivo = useAbrirArchivo({ onError: setErrorAbrir });
  const notas = (datos ?? []).filter(n => n.moduleId === modulo.id);

  if (cargando || error) return <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />;
  if (notas.length === 0) {
    return (
      <EstadoVacio
        icono={<NotebookPen size={24} strokeWidth={1.7} />}
        titulo="Sin Centum Notes"
        descripcion={`Cuando tus maestros publiquen una de ${modulo.title}, aparecerá aquí.`}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-sm leading-relaxed" style={{ color: TINTA_SUAVE }}>
        Las tareas que publican tus maestros. Ábrelas para repasar; no hace falta entregarlas.
      </p>
      {errorAbrir && <Aviso tipo="error" mensaje={errorAbrir} onCerrar={() => setErrorAbrir('')} />}
      {archivo.enlace && <AvisoEnlaceArchivo {...archivo.enlace} onCerrar={archivo.cerrarEnlace} />}
      <ul className="list-none m-0 p-0 flex flex-col gap-2">
        {notas.map(nota => (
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
    </div>
  );
}
