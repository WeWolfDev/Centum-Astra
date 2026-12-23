import { useCallback, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import FormularioEvento from './FormularioEvento';
import { useAviso } from '../rediseno/Aviso';
import Boton from '../rediseno/Boton';
import { useCalendario } from '../../context/CalendarioContext';
import { esEvaluacion, textoAudiencia } from '../../lib/calendario';

function Asignar({ evaluacion, calendario }) {
  const { mostrar } = useAviso();
  const [abierto, setAbierto] = useState(false);
  const cerrar = useCallback(() => setAbierto(false), []);

  // Si falla, el formulario sigue abierto y muestra el error.
  async function guardar(datos) {
    await calendario.guardar({ ...datos, evaluacionId: evaluacion.id });
    cerrar();
    mostrar({ tipo: 'exito', mensaje: `Asignado a ${textoAudiencia(datos.audiencia)}. Ya está en su calendario.` });
  }

  return (
    <>
      <Boton size="sm" variant="secundario" onClick={() => setAbierto(true)} aria-label={`Asignar ${evaluacion.titulo}`}>
        <CalendarPlus size={14} aria-hidden="true" /> Asignar
      </Boton>
      {abierto && <FormularioEvento evaluacion={evaluacion} quien={calendario.quien} onGuardar={guardar} onCerrar={cerrar} />}
    </>
  );
}

/**
 * Asigna un quiz o simulador a grupos, con apertura y cierre.
 * `evaluacion`: { id, tipo, titulo, cursoId? }. Sin calendario no se muestra.
 */
export default function BotonAsignar({ evaluacion }) {
  const calendario = useCalendario();
  if (!calendario?.disponible || !esEvaluacion(evaluacion)) return null;
  return <Asignar evaluacion={evaluacion} calendario={calendario} />;
}
