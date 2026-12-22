import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { aplicarTema, guardarTema, temaInicial } from '../lib/tema';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [tema, setTema] = useState(temaInicial);

  useLayoutEffect(() => {
    aplicarTema(tema);
  }, [tema]);

  // Solo se guarda una elección explícita.
  const alternar = useCallback(() => {
    setTema(actual => {
      const siguiente = actual === 'light' ? 'dark' : 'light';
      guardarTema(siguiente);
      return siguiente;
    });
  }, []);

  const value = useMemo(() => ({ tema, alternar }), [tema, alternar]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
