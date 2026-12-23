import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { GRUPOS_EJEMPLO, TODOS_LOS_GRUPOS, eventosEjemplo } from '../data/eventosEjemplo';
import { marcas, puedeVer } from '../lib/calendario';
import { isSupabaseConfigured } from '../lib/supabaseClient';

const CLAVE = 'centum-astra:calendario';
// Debajo de este ancho, el panel dejaría muy poco espacio a la página.
const ANCHO_PARA_ABRIR = 1440;

/** Lo que eligió la persona, o null si todavía no elige. */
function eleccionGuardada() {
  if (window.innerWidth < 768) return false; // en celular tapa la pantalla: nunca abre solo
  try {
    const guardado = localStorage.getItem(CLAVE);
    return guardado ? guardado === 'abierto' : null;
  } catch {
    // Sin almacenamiento, como si no hubiera elegido.
    return null;
  }
}

const CalendarioContext = createContext(null);

// Estado del panel del calendario: si está abierto y qué le toca ver a cada
// quien. Solo existe en el modo demo hasta que haya eventos en la base (#135).
export function CalendarioProvider({ children }) {
  const { user } = useAuth();
  const [eleccion, setEleccion] = useState(eleccionGuardada);
  const [pausas, setPausas] = useState(0);
  // Viven en memoria: duran al cambiar de cuenta y se reinician al recargar.
  const [eventos, setEventos] = useState(() => (isSupabaseConfigured ? [] : eventosEjemplo(new Date())));

  const cambiar = useCallback(siguiente => {
    setEleccion(siguiente);
    if (window.innerWidth < 768) return; // en celular no se recuerda
    try {
      localStorage.setItem(CLAVE, siguiente ? 'abierto' : 'oculto');
    } catch {
      // La elección dura solo esta visita; no es un error para el usuario.
    }
  }, []);

  const pausar = useCallback(() => {
    setPausas(n => n + 1);
    return () => setPausas(n => n - 1);
  }, []);

  const disponible = !isSupabaseConfigured && Boolean(user);
  const rol = user?.role;
  const email = user?.email;
  // Profesores y administradores trabajan con tablas anchas: a ellos les empieza oculto.
  const abierto = eleccion ?? (rol === 'student' && window.innerWidth >= ANCHO_PARA_ABRIR);
  const quien = useMemo(
    () => ({ rol, email, grupos: rol === 'admin' ? TODOS_LOS_GRUPOS : GRUPOS_EJEMPLO[email] ?? [] }),
    [rol, email],
  );
  const lista = useMemo(
    () => (disponible ? marcas(eventos.filter(e => puedeVer(e, quien))) : []),
    [disponible, eventos, quien],
  );

  /** Crea el evento, o cambia el que tenga ese `id`. */
  const guardar = useCallback((datos, id) => {
    setEventos(actuales => (id
      ? actuales.map(e => (e.id === id ? { ...e, ...datos } : e))
      : [...actuales, { ...datos, id: `nuevo-${Date.now()}`, creadoPor: email }]));
  }, [email]);

  const eliminar = useCallback(id => setEventos(actuales => actuales.filter(e => e.id !== id)), []);

  const value = useMemo(
    () => ({ disponible, pausado: pausas > 0, abierto: disponible && abierto && pausas === 0, cambiar, pausar, marcas: lista, quien, guardar, eliminar }),
    [disponible, abierto, pausas, cambiar, pausar, lista, quien, guardar, eliminar],
  );

  return <CalendarioContext.Provider value={value}>{children}</CalendarioContext.Provider>;
}

export const useCalendario = () => useContext(CalendarioContext);

/** Oculta el calendario mientras la pantalla que lo llama esté abierta. */
export function usePausarCalendario() {
  const pausar = useContext(CalendarioContext)?.pausar;
  useEffect(() => pausar?.(), [pausar]);
}
