import { useCallback, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import CabeceraMes from '../../components/calendario/CabeceraMes';
import EstadoLista from '../../components/calendario/EstadoLista';
import FormularioEvento from '../../components/calendario/FormularioEvento';
import ListaMarcas from '../../components/calendario/ListaMarcas';
import MesCalendario from '../../components/calendario/MesCalendario';
import MesCompleto from '../../components/calendario/MesCompleto';
import { useAviso } from '../../components/rediseno/Aviso';
import AvisoDatosEjemplo from '../../components/rediseno/AvisoDatosEjemplo';
import Boton from '../../components/rediseno/Boton';
import DialogoConfirmacion from '../../components/rediseno/DialogoConfirmacion';
import { useCalendario, usePausarCalendario } from '../../context/CalendarioContext';
import { TIPOS_EVENTO, esEvaluacion, fechaCorta, fechaDeDia, nombreMes, textoAudiencia, textoIntentos } from '../../lib/calendario';
import { fechaLocal } from '../../lib/estrellas';

const mismoMes = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

/** Lo del día elegido; sin elegir, lo del mes (del actual, solo lo que falta). */
function listaDe({ marcas, elegido, mes, ahora }) {
  if (elegido) {
    return { titulo: fechaCorta(fechaDeDia(elegido)), visibles: marcas.filter(m => m.dia === elegido), vacio: 'No hay actividades este día.' };
  }
  const delMes = marcas.filter(m => mismoMes(m.fecha, mes));
  if (!mismoMes(mes, ahora)) return { titulo: nombreMes(mes), visibles: delMes, vacio: 'No hay actividades este mes.' };
  return { titulo: 'Lo que sigue este mes', visibles: delMes.filter(m => m.hasta >= ahora), vacio: 'No queda nada este mes.' };
}

/** Qué pasa al eliminar. De una evaluación solo se quita la asignación. */
function confirmacionDe(evento) {
  const quienes = textoAudiencia(evento.audiencia);
  if (esEvaluacion(evento)) {
    return {
      titulo: `¿Quitar este ${TIPOS_EVENTO[evento.tipo].toLowerCase()} del calendario?`,
      mensaje: [
        `${quienes}: ya no se podrá contestar “${evento.titulo}”, y lo que esté abierto se entrega.`,
        textoIntentos(evento),
        'Los resultados se conservan.',
      ].filter(Boolean).join(' '),
    };
  }
  return {
    titulo: `¿Eliminar este ${TIPOS_EVENTO[evento.tipo].toLowerCase()}?`,
    mensaje: `“${evento.titulo}” se quitará del calendario (${quienes}). No se puede deshacer.`,
  };
}

function PieEvento({ evento, compacto, onEditar, onEliminar }) {
  const size = compacto ? 'md' : 'sm'; // en celular, del tamaño de un dedo
  const nombre = `${TIPOS_EVENTO[evento.tipo].toLowerCase()} ${evento.titulo}`;
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap pl-8 pb-3">
      <span className="text-[13px] text-white/75">Para: {textoAudiencia(evento.audiencia)}</span>
      {evento.editable && (
        <span className="flex gap-1.5">
          <Boton size={size} variant="secundario" aria-label={`Editar ${nombre}`} onClick={onEditar}>Editar</Boton>
          <Boton size={size} variant="ghost" aria-label={`Eliminar ${nombre}`} onClick={onEliminar}>Eliminar</Boton>
        </span>
      )}
    </div>
  );
}

// Calendario completo (#136): el mes en grande y, al lado, lo del día elegido.
// El administrador y el profesor crean, editan y eliminan desde aquí.
export default function Calendario({ compacto, onAbrir }) {
  usePausarCalendario(); // el panel mostraría lo mismo dos veces
  const { marcas, quien, esEjemplo, cargando, error, recargar, pedirMes, guardar, eliminar } = useCalendario();
  const { mostrar } = useAviso();
  const [ahora] = useState(() => new Date());
  const [mes, setMes] = useState(ahora);
  const [elegido, setElegido] = useState(null);
  const [dialogo, setDialogo] = useState(null); // { accion: 'formulario' | 'eliminar', evento? }
  const lista = useRef(null);

  const cerrar = useCallback(() => setDialogo(null), []);
  const administra = quien.rol !== 'student';
  const { titulo, visibles, vacio } = listaDe({ marcas, elegido, mes, ahora });
  const Mes = compacto ? MesCalendario : MesCompleto;

  function cambiarMes(nuevo) {
    setMes(nuevo);
    pedirMes(nuevo);
    setElegido(null);
  }

  function elegir(dia) {
    setElegido(dia);
    // En pantallas chicas la lista queda debajo del mes.
    if (dia) lista.current?.scrollIntoView?.({ block: 'nearest' });
  }

  // Si falla, el formulario sigue abierto y muestra el error.
  async function alGuardar(datos) {
    const { evento } = dialogo;
    await guardar({ ...datos, evaluacionId: evento?.evaluacionId }, evento?.id);
    setMes(datos.inicio);
    pedirMes(datos.inicio);
    setElegido(fechaLocal(datos.inicio));
    cerrar();
    mostrar({ tipo: 'exito', mensaje: evento ? 'Cambios guardados.' : `${TIPOS_EVENTO[datos.tipo]} creado.` });
  }

  async function alEliminar() {
    const { evento } = dialogo;
    cerrar();
    try {
      await eliminar(evento.id);
      mostrar({ tipo: 'exito', mensaje: `${TIPOS_EVENTO[evento.tipo]} eliminado.` });
    } catch (e) {
      mostrar({ tipo: 'error', mensaje: e.message });
    }
  }

  const porEliminar = dialogo?.accion === 'eliminar' ? dialogo.evento : null;

  return (
    <div className="scrollbar-hide p-4 md:p-8 flex flex-col gap-6 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 52px)' }}>
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="m-0 font-display font-bold text-3xl md:text-4xl tracking-tight text-white">Calendario</h1>
        {administra && (
          <Boton onClick={() => setDialogo({ accion: 'formulario' })}>
            <Plus size={18} aria-hidden="true" /> Crear evento
          </Boton>
        )}
      </header>

      {esEjemplo && (
        <AvisoDatosEjemplo>
          Estas fechas no son reales.{administra && ' Lo que crees o cambies se borra al recargar la página.'}
        </AvisoDatosEjemplo>
      )}

      <div className="flex flex-col xl:flex-row gap-6 xl:gap-8 xl:items-start">
        <section aria-label="Mes" className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <CabeceraMes mes={mes} onMes={cambiarMes} grande />
            {!mismoMes(mes, ahora) && <Boton variant="secundario" onClick={() => cambiarMes(ahora)}>Hoy</Boton>}
          </div>
          <Mes mes={mes} hoy={ahora} marcas={marcas} elegido={elegido} onElegir={elegir} />
        </section>

        <section ref={lista} aria-labelledby="calendario-dia" className="xl:w-[320px] shrink-0 xl:pt-3">
          <h2 id="calendario-dia" aria-live="polite" className="m-0 mb-1 text-base font-bold text-white">{titulo}</h2>
          {visibles.length > 0 && (
            <ListaMarcas
              marcas={visibles}
              ahora={ahora}
              onAbrir={onAbrir}
              pie={administra ? evento => (
                <PieEvento
                  evento={evento}
                  compacto={compacto}
                  onEditar={() => setDialogo({ accion: 'formulario', evento })}
                  onEliminar={() => setDialogo({ accion: 'eliminar', evento })}
                />
              ) : undefined}
            />
          )}
          <EstadoLista error={error} cargando={cargando} onReintentar={recargar} vacio={visibles.length === 0 && vacio} />
        </section>
      </div>

      {dialogo?.accion === 'formulario' && (
        <FormularioEvento evento={dialogo.evento} dia={elegido ?? ''} quien={quien} onGuardar={alGuardar} onCerrar={cerrar} />
      )}
      <DialogoConfirmacion
        abierto={Boolean(porEliminar)}
        tono="danger"
        {...(porEliminar ? confirmacionDe(porEliminar) : { titulo: '' })}
        textoConfirmar="Eliminar"
        onConfirmar={alEliminar}
        onCancelar={cerrar}
      />
    </div>
  );
}
