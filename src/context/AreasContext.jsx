import { createContext, useCallback, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { mockModules } from '../data/mockData';
import useCarga from '../hooks/useCarga';
import { listMaterialCourses } from '../lib/materialService';
import { isSupabaseConfigured } from '../lib/supabaseClient';

const AreasContext = createContext({ areas: [], cargando: false, error: '', recargar: () => {} });

// Áreas del alumno para el menú y su pantalla (#138). La RLS ya entrega solo las
// de su grupo o las que le habilitaron. Los demás roles no las usan.
export function AreasProvider({ children }) {
  const { user } = useAuth();
  const esAlumno = user?.role === 'student';
  const cargar = useCallback(async () => {
    if (!esAlumno) return [];
    if (!isSupabaseConfigured) return [{ id: 'demo', name: 'EXANI-II', modules: mockModules }];
    return listMaterialCourses();
  }, [esAlumno]);
  const { cargando, error, datos, recargar } = useCarga(cargar);

  const value = useMemo(() => {
    const cursos = datos ?? [];
    // El curso solo se dice si hay más de uno.
    const areas = cursos.flatMap(c => c.modules.map(m => ({ ...m, curso: cursos.length > 1 ? c.name : '' })));
    return { areas, cargando, error, recargar };
  }, [datos, cargando, error, recargar]);

  return <AreasContext.Provider value={value}>{children}</AreasContext.Provider>;
}

export const useAreas = () => useContext(AreasContext);
