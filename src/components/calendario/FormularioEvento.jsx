import { useId, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Boton from '../rediseno/Boton';
import Input from '../rediseno/Input';
import Modal from '../rediseno/Modal';
import { ICONOS } from './iconosEvento';
import { TIPOS_EVENTO, esEvaluacion, textoIntentos } from '../../lib/calendario';
import { LARGO_DESCRIPCION, LARGO_TITULO, camposDe, camposDeAsignacion, camposNuevos, errores, eventoDe, gruposDisponibles } from '../../lib/formularioEvento';

const ETIQUETA = 'block mb-1.5 p-0 text-xs font-medium text-white/70 tracking-wide';

// Radio o casilla con el área de toque de un botón.
function Opcion({ tipo, nombre, marcada, onCambio, children }) {
  return (
    <label
      className={
        'inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-[10px] border text-sm font-semibold text-white cursor-pointer transition-colors ' +
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-bright ' +
        (marcada ? 'border-gold-bright bg-white/5' : 'border-white/50 hover:bg-white/5')
      }
    >
      <input
        type={tipo}
        name={nombre}
        checked={marcada}
        onChange={onCambio}
        className="m-0 w-4 h-4 outline-none"
        style={{ accentColor: 'rgb(var(--c-gold-bright))' }}
      />
      {children}
    </label>
  );
}

function Audiencia({ campos, cambiar, rol, grupos, error }) {
  const id = useId();
  const opciones = [['todos', 'Todos'], ['profesores', 'Solo profesores'], ['grupos', 'Por grupo']];
  const ids = grupos.map(g => g.id);
  const todos = ids.every(id => campos.grupos.includes(id));
  const alternar = grupo => cambiar({
    grupos: ids.filter(g => (g === grupo ? !campos.grupos.includes(g) : campos.grupos.includes(g))),
  });

  return (
    <fieldset className="m-0 p-0 border-0 min-w-0" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className={ETIQUETA}>¿Para quién?</legend>
      <div className="flex flex-col gap-2">
        {rol === 'admin' && !esEvaluacion(campos) && (
          <div className="flex flex-wrap gap-2">
            {opciones.map(([valor, texto]) => (
              <Opcion key={valor} tipo="radio" nombre={`${id}-para`} marcada={campos.para === valor} onCambio={() => cambiar({ para: valor })}>
                {texto}
              </Opcion>
            ))}
          </div>
        )}
        {campos.para === 'grupos' && (
          <div className="flex flex-wrap gap-2">
            {rol === 'admin' && grupos.length > 1 && (
              <Opcion tipo="checkbox" marcada={todos} onCambio={() => cambiar({ grupos: todos ? [] : ids })}>Todos los grupos</Opcion>
            )}
            {grupos.map(g => (
              <Opcion key={g.id} tipo="checkbox" marcada={campos.grupos.includes(g.id)} onCambio={() => alternar(g.id)}>Grupo {g.codigo}</Opcion>
            ))}
            {grupos.length === 0 && (
              <p className="m-0 text-sm text-white/75">
                {rol === 'admin' ? 'Todavía no hay grupos activos.' : 'Todavía no tienes grupos asignados.'}
              </p>
            )}
          </div>
        )}
      </div>
      {error && <p id={`${id}-error`} className="m-0 mt-1.5 text-xs text-peligro">{error}</p>}
    </fieldset>
  );
}

function Fechas({ campos, fallas, texto }) {
  const evaluacion = esEvaluacion(campos);
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Input type="date" label={evaluacion ? 'Abre el día' : 'Fecha'} value={campos.dia} onChange={texto('dia')} error={fallas.dia} />
        <Input type="time" label={evaluacion ? 'Hora de apertura' : 'Hora'} value={campos.hora} onChange={texto('hora')} error={fallas.hora} />
      </div>
      {campos.tipo !== 'aviso' && (
        <div className="grid grid-cols-2 gap-3">
          {evaluacion && <Input type="date" label="Cierra el día" value={campos.diaFin} onChange={texto('diaFin')} error={fallas.diaFin} />}
          <Input
            type="time"
            label={evaluacion ? 'Hora de cierre' : 'Termina (opcional)'}
            value={campos.horaFin}
            onChange={texto('horaFin')}
            error={fallas.horaFin}
          />
        </div>
      )}
    </>
  );
}

// Crear o editar algo del calendario, o asignar una `evaluacion`. De un quiz o simulador solo se cambian las
// fechas y los grupos: su contenido se edita en su sección.
export default function FormularioEvento({ evento, evaluacion: porAsignar, dia, quien, onGuardar, onCerrar }) {
  const grupos = gruposDisponibles({ evento, evaluacion: porAsignar }, quien.grupos);
  const [campos, setCampos] = useState(() => {
    if (evento) return camposDe(evento);
    return porAsignar ? camposDeAsignacion(porAsignar, { rol: quien.rol, grupos }) : camposNuevos(quien, dia);
  });
  const [fallas, setFallas] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState('');
  const formulario = useRef(null);
  const primero = useRef(null);
  const idDescripcion = useId();
  const evaluacion = esEvaluacion(campos);
  const intentos = evento ? textoIntentos(evento) : '';

  const nombreTipo = TIPOS_EVENTO[campos.tipo].toLowerCase();
  let titulo = 'Crear evento';
  let accion = 'Crear evento';
  if (evento) [titulo, accion] = [`Editar ${nombreTipo}`, 'Guardar cambios'];
  if (porAsignar) [titulo, accion] = [`Asignar ${nombreTipo}`, 'Asignar'];

  const cambiar = cambios => setCampos(actuales => ({ ...actuales, ...cambios }));
  const texto = campo => e => cambiar({ [campo]: e.target.value });

  async function guardar(e) {
    e.preventDefault();
    const encontradas = errores(campos, { ahora: new Date(), esNuevo: !evento });
    setFallas(encontradas);
    if (Object.keys(encontradas).length === 0) {
      setErrorGuardar('');
      setGuardando(true);
      try {
        await onGuardar(eventoDe(campos, grupos)); // si se guarda, cierra este formulario
      } catch (error) {
        setErrorGuardar(error.message);
        setGuardando(false);
      }
      return;
    }
    // Lleva a lo primero que falta, ya marcado.
    setTimeout(() => formulario.current?.querySelector('[aria-invalid="true"], fieldset[aria-describedby] input')?.focus(), 0);
  }

  return (
    <Modal
      abierto
      onCerrar={onCerrar}
      titulo={titulo}
      cerrarAlClickScrim={false}
      initialFocusRef={primero}
    >
      <form ref={formulario} onSubmit={guardar} noValidate className="flex flex-col gap-4">
        {intentos && (
          <p className="m-0 flex items-start gap-2.5 px-3.5 py-3 rounded-xl border border-advertencia/40 bg-advertencia/10 text-sm text-white">
            <AlertTriangle size={18} aria-hidden="true" className="shrink-0 mt-px text-advertencia" />
            {intentos}
          </p>
        )}

        {evaluacion ? (
          <p className="m-0 text-base font-semibold text-white break-words">{campos.titulo}</p>
        ) : (
          <>
            <fieldset className="m-0 p-0 border-0">
              <legend className={ETIQUETA}>Tipo</legend>
              <div className="flex flex-wrap gap-2">
                {['aviso', 'evento'].map(tipo => {
                  const Icono = ICONOS[tipo];
                  return (
                    <Opcion key={tipo} tipo="radio" nombre={`${idDescripcion}-tipo`} marcada={campos.tipo === tipo} onCambio={() => cambiar({ tipo })}>
                      <Icono size={16} aria-hidden="true" /> {TIPOS_EVENTO[tipo]}
                    </Opcion>
                  );
                })}
              </div>
            </fieldset>
            <Input ref={primero} label="Título" value={campos.titulo} onChange={texto('titulo')} maxLength={LARGO_TITULO} error={fallas.titulo} />
          </>
        )}

        <Fechas campos={campos} fallas={fallas} texto={texto} />
        <Audiencia campos={campos} cambiar={cambiar} rol={quien.rol} grupos={grupos} error={fallas.grupos} />

        {!evaluacion && (
          <div>
            <label htmlFor={idDescripcion} className={ETIQUETA}>Descripción (opcional)</label>
            <textarea
              id={idDescripcion}
              rows={2}
              maxLength={LARGO_DESCRIPCION}
              value={campos.descripcion}
              onChange={texto('descripcion')}
              className="block w-full resize-y rounded-[10px] bg-space-navy border border-white/50 px-4 py-3 text-sm text-white font-body outline-none focus:border-gold-bright"
            />
          </div>
        )}

        {errorGuardar && <p role="alert" className="m-0 text-sm text-peligro">{errorGuardar}</p>}

        <footer className="flex gap-2.5 flex-wrap justify-end">
          <Boton variant="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" isLoading={guardando}>{accion}</Boton>
        </footer>
      </form>
    </Modal>
  );
}
