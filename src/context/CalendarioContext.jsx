import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useEventosCalendario } from '../hooks/useEventosCalendario';
import { marcas } from '../lib/calendario';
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

// Eventos del calendario y estado del panel, para toda la app.
export function CalendarioProvider({ children }) {
  const { user } = useAuth();
  const [eleccion, setEleccion] = useState(eleccionGuardada);
  const [pausas, setPausas] = useState(0);
  const [activo, setActivo] = useState(false);
  const { disponible, eventos, grupos, cargando, error, recargar, pedirMes, guardar, eliminar } = useEventosCalendario(user, activo);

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

  /** Empieza a traer eventos; lo llama la barra superior, ya con los términos aceptados. */
  const activar = useCallback(() => {
    setActivo(true);
    return () => setActivo(false);
  }, []);

  const rol = user?.role;
  // Profesores y administradores trabajan con tablas anchas: a ellos les empieza oculto.
  const abierto = eleccion ?? (rol === 'student' && window.innerWidth >= ANCHO_PARA_ABRIR);
  const lista = useMemo(() => marcas(eventos), [eventos]);
  const quien = useMemo(() => ({ rol, grupos }), [rol, grupos]);

  const value = useMemo(
    () => ({
      disponible, esEjemplo: !isSupabaseConfigured, cargando, error, recargar, pedirMes,
      pausado: pausas > 0, abierto: disponible && abierto && pausas === 0, cambiar, pausar, activar,
      marcas: lista, quien, guardar, eliminar,
    }),
    [disponible, cargando, error, recargar, pedirMes, abierto, pausas, cambiar, pausar, activar, lista, quien, guardar, eliminar],
  );

  return <CalendarioContext.Provider value={value}>{children}</CalendarioContext.Provider>;
}

export const useCalendario = () => useContext(CalendarioContext);

/** Oculta el calendario mientras la pantalla que lo llama esté abierta. */
export function usePausarCalendario() {
  const pausar = useContext(CalendarioContext)?.pausar;
  useEffect(() => pausar?.(), [pausar]);
}
