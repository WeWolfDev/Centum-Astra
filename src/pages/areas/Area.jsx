import { useState } from 'react';
import { NotebookPen } from 'lucide-react';
import AvisoDatosEjemplo from '../../components/rediseno/AvisoDatosEjemplo';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import Pestanas from '../../components/rediseno/Pestanas';
import { useAreas } from '../../context/AreasContext';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import SimuladoresAlumno from '../exam/SimuladoresAlumno';
import ClasesArea from './ClasesArea';
import ClasesEjemplo from './ClasesEjemplo';
import NotasArea from './NotasArea';
import QuizzesEjemplo from './QuizzesEjemplo';
import VideosArea from './VideosArea';
import VideosEjemplo from './VideosEjemplo';

const PESTANAS = [['clases', 'Clases'], ['videos', 'Videos'], ['notas', 'Centum Notes'], ['quizzes', 'Quizzes']];

function NotasEjemplo() {
  return (
    <EstadoVacio
      icono={<NotebookPen size={24} strokeWidth={1.7} />}
      titulo="Sin Centum Notes"
      descripcion="En el modo de ejemplo no hay tareas publicadas. Con tu cuenta de Centum aparecerán aquí."
    />
  );
}

const PANELES = isSupabaseConfigured
  ? { clases: ClasesArea, videos: VideosArea, notas: NotasArea }
  : { clases: ClasesEjemplo, videos: VideosEjemplo, notas: NotasEjemplo };

/**
 * Todo lo de un área en una pantalla (#138). `inicial` y `evaluacionInicial`
 * sirven para llegar desde el calendario a un quiz.
 */
export default function Area({ areaId, inicial = 'clases', evaluacionInicial = null }) {
  const { areas, cargando, error, recargar } = useAreas();
  const [pestana, setPestana] = useState(inicial);
  // Al contestar un quiz se quita lo demás. En la demo, el del calendario se abre solo.
  const [contestando, setContestando] = useState(!isSupabaseConfigured && Boolean(evaluacionInicial));
  const area = areas.find(a => a.id === areaId) ?? null;
  const Quizzes = isSupabaseConfigured ? SimuladoresAlumno : QuizzesEjemplo;

  return (
    <div
      className="scrollbar-hide bg-space-void flex flex-col gap-6 overflow-y-auto font-body text-white/80"
      style={{ padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 48px)', maxHeight: 'calc(100vh - 52px)', minHeight: '100%' }}
    >
      {!area && (cargando || error) && <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />}
      {!area && !cargando && !error && (
        <EstadoVacio titulo="Área no disponible" descripcion="Ya no tienes acceso a esta área. Elige otra en el menú." />
      )}
      {area && (
        <Pestanas valor={pestana} onCambio={setPestana} aria-label={`Contenido de ${area.title}`}>
          {!contestando && (
            <>
              <header>
                <h1 className="m-0 font-display text-3xl md:text-4xl font-bold tracking-tight text-white">{area.title}</h1>
                {area.curso && <p className="m-0 mt-1 text-sm text-white/70">{area.curso}</p>}
              </header>
              {!isSupabaseConfigured && <AvisoDatosEjemplo>Las clases, videos y resultados de esta área son de muestra.</AvisoDatosEjemplo>}
              <Pestanas.Lista apariencia="personalizada" className="scrollbar-hide flex shrink-0 gap-1 overflow-x-auto border-b border-white/10">
                {PESTANAS.map(([id, texto]) => (
                  <Pestanas.Tab
                    key={id}
                    valor={id}
                    apariencia="personalizada"
                    className={
                      'shrink-0 min-h-[48px] px-2.5 md:px-4 bg-transparent text-[15px] font-semibold cursor-pointer border-b-[3px] transition-colors focus-visible:ring-inset ' +
                      (id === pestana ? 'border-gold-fill text-white' : 'border-transparent text-white/75 hover:text-white')
                    }
                  >
                    {texto}
                  </Pestanas.Tab>
                ))}
              </Pestanas.Lista>
            </>
          )}
          {Object.entries(PANELES).map(([id, Panel]) => (
            <Pestanas.Panel key={id} valor={id}>
              <Panel modulo={area} onVerQuizzes={() => setPestana('quizzes')} />
            </Pestanas.Panel>
          ))}
          <Pestanas.Panel valor="quizzes">
            <Quizzes modulo={area} evaluacionInicial={evaluacionInicial} onContestando={setContestando} />
          </Pestanas.Panel>
        </Pestanas>
      )}
    </div>
  );
}
