// De dónde salen los eventos del calendario: la base, o los de ejemplo en el
// modo demo. Los dos devuelven lo mismo:
//   disponible   si hay calendario que mostrar
//   eventos      los que le tocan a la persona, con `editable`
//   grupos       para los que puede publicar
//   cargando, error, recargar
//   pedirMes     avisa qué mes se está viendo, para traerlo si falta
//   guardar(datos, id?) y eliminar(id), que fallan con un mensaje para mostrar
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GRUPOS_EJEMPLO, TODOS_LOS_GRUPOS, eventosEjemplo } from '../data/eventosEjemplo';
import { puedeEditar, puedeVer } from '../lib/calendario';
import { deleteEvent, listEventGroups, listEvents, saveEvent } from '../lib/calendarioService';
import { isSupabaseConfigured } from '../lib/supabaseClient';

const primeroDe = (fecha, meses = 0) => new Date(fecha.getFullYear(), fecha.getMonth() + meses, 1);
const nada = () => {};
const NINGUNO = []; // siempre el mismo, para no recalcular en cada render

function useEventosEjemplo(user) {
  // Viven en memoria: duran al cambiar de cuenta y se reinician al recargar.
  const [todos, setTodos] = useState(() => eventosEjemplo(new Date()));
  const rol = user?.role;
  const email = user?.email;
  const grupos = rol === 'admin' ? TODOS_LOS_GRUPOS : GRUPOS_EJEMPLO[email] ?? NINGUNO;

  const eventos = useMemo(() => {
    const quien = { rol, email, grupos };
    return todos.filter(e => puedeVer(e, quien)).map(e => ({ ...e, editable: puedeEditar(e, quien) }));
  }, [todos, rol, email, grupos]);

  const guardar = useCallback(async (datos, id) => {
    setTodos(actuales => (id
      ? actuales.map(e => (e.id === id ? { ...e, ...datos } : e))
      : [...actuales, { ...datos, id: `nuevo-${Date.now()}`, creadoPor: email }]));
  }, [email]);
  const eliminar = useCallback(async id => setTodos(actuales => actuales.filter(e => e.id !== id)), []);

  return { disponible: Boolean(user), eventos, grupos, cargando: false, error: '', recargar: nada, pedirMes: nada, guardar, eliminar };
}

function useEventosBase(user, activo) {
  const usuario = user?.id;
  const conGrupos = user?.role === 'admin' || user?.role === 'teacher';
  const [rango, setRango] = useState(() => {
    const hoy = new Date();
    return { desde: primeroDe(hoy, -1), hasta: primeroDe(hoy, 4) };
  });
  const [datos, setDatos] = useState(null); // { usuario, rango, eventos, grupos }
  const [falla, setFalla] = useState(null); // { usuario, mensaje }
  // Solo cuenta la consulta más reciente: al cambiar de mes o de cuenta, las demás se ignoran.
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    try {
      const [eventos, grupos] = await Promise.all([
        listEvents(rango.desde, rango.hasta),
        conGrupos ? listEventGroups() : [],
      ]);
      if (mio !== turno.current) return;
      setDatos(eventos && { usuario, rango, eventos, grupos });
      setFalla(null);
    } catch (e) {
      if (mio === turno.current) setFalla({ usuario, mensaje: e.message });
    }
  }, [rango, usuario, conGrupos]);

  useEffect(() => {
    if (!activo || !usuario) return undefined;
    void recargar();
    // Al volver a la pestaña se ve lo que otros hayan cambiado.
    const alVolver = () => {
      if (document.visibilityState === 'visible') void recargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      turno.current += 1;
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [activo, usuario, recargar]);

  const pedirMes = useCallback(mes => setRango(actual => {
    if (mes >= actual.desde && mes < actual.hasta) return actual;
    return {
      desde: mes < actual.desde ? primeroDe(mes, -1) : actual.desde,
      hasta: mes >= actual.hasta ? primeroDe(mes, 2) : actual.hasta,
    };
  }), []);

  const guardar = useCallback(async (evento, id) => {
    await saveEvent(evento, id);
    await recargar();
  }, [recargar]);
  const eliminar = useCallback(async id => {
    await deleteEvent(id);
    await recargar();
  }, [recargar]);

  // Lo de otra cuenta no se muestra ni un instante.
  const propios = datos?.usuario === usuario ? datos : null;
  const error = falla && falla.usuario === usuario ? falla.mensaje : '';
  return {
    disponible: Boolean(usuario && activo && (propios || error)),
    eventos: propios?.eventos ?? NINGUNO,
    grupos: propios?.grupos ?? NINGUNO,
    cargando: !error && propios?.rango !== rango,
    error,
    recargar,
    pedirMes,
    guardar,
    eliminar,
  };
}

// Se decide una vez al cargar la app, así que el orden de los hooks no cambia.
export const useEventosCalendario = isSupabaseConfigured ? useEventosBase : useEventosEjemplo;
