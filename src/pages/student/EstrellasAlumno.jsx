// Estrellas y racha reales del alumno (#57), calculadas por la base.
import useCarga from '../../hooks/useCarga';
import { getMyStars } from '../../lib/estrellasService';
import ContadorEstrellas from '../../components/rediseno/ContadorEstrellas';
import EstadoCarga from '../../components/rediseno/EstadoCarga';

export default function EstrellasAlumno() {
  const { cargando, error, datos, recargar } = useCarga(getMyStars);
  if (datos) return <ContadorEstrellas {...datos} />;
  // Mientras carga no ocupa espacio: el resto de la pantalla no brinca.
  if (cargando) return null;
  return <EstadoCarga cargando={false} error={error} onReintentar={recargar} />;
}
