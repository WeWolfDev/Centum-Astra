import Boton from '../rediseno/Boton';

/** Lo que va debajo de una lista de actividades: error, carga o que no hay nada. */
export default function EstadoLista({ error, cargando, onReintentar, vacio }) {
  if (error) {
    return (
      <div role="alert" className="mt-2 flex flex-col items-start gap-3">
        <p className="m-0 text-sm text-white">{error}</p>
        <Boton variant="secundario" size="sm" onClick={() => void onReintentar()}>Reintentar</Boton>
      </div>
    );
  }
  if (cargando) return <p role="status" className="m-0 mt-2 text-sm text-white/75">Cargando…</p>;
  return vacio ? <p className="m-0 mt-2 text-sm text-white/75">{vacio}</p> : null;
}
