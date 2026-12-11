// Términos de uso vigentes y cuentas que no pueden entrar porque les falta
// aceptarlos o, si son menores, la firma del adulto responsable (#62).
import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import useCarga from '../../hooks/useCarga';
import { getCurrentTerms, listAccessPending } from '../../lib/terminosService';
import Boton from '../../components/rediseno/Boton';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import Modal from '../../components/rediseno/Modal';
import Pastilla from '../../components/rediseno/Pastilla';

async function cargarPanel() {
  const [terminos, pendientes] = await Promise.all([getCurrentTerms(), listAccessPending()]);
  return { terminos, pendientes };
}

function fecha(iso) {
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function ModalPublicarTerminos({ actuales, guardando, error, onGuardar, onCerrar }) {
  const [texto, setTexto] = useState(actuales?.texto ?? '');

  function enviar(e) {
    e.preventDefault();
    onGuardar(texto);
  }

  const sinCambios = !texto.trim() || texto.trim() === actuales?.texto;

  return (
    <Modal abierto onCerrar={onCerrar} titulo={actuales ? 'Publicar una versión nueva' : 'Publicar los términos de uso'} ancho="lg">
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-white/70">
          Texto de los términos
          <textarea
            value={texto}
            onChange={e => setTexto(e.target.value)}
            rows={14}
            required
            className="w-full rounded-[10px] bg-space-navy/50 border border-white/10 px-4 py-3 text-sm text-white font-body leading-relaxed outline-none focus:border-gold-bright/40"
          />
        </label>
        <p className="m-0 text-xs text-white/70">
          Al publicar, todas las cuentas tendrán que aceptar esta versión antes de volver a entrar.
          Las versiones publicadas no se editan.
        </p>
        {error && <p role="alert" className="m-0 text-xs text-peligro">{error}</p>}
        <footer className="flex gap-2.5 flex-wrap justify-end">
          <Boton variant="secundario" type="button" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" disabled={sinCambios} isLoading={guardando}>Publicar</Boton>
        </footer>
      </form>
    </Modal>
  );
}

function FilaPendiente({ cuenta, onAbrirFirma }) {
  return (
    <li className="flex items-center gap-x-4 gap-y-2 flex-wrap py-3 border-t border-white/5 first:border-t-0">
      <div className="min-w-[200px] flex-1">
        <p className="m-0 text-sm font-medium text-white/90">{cuenta.name}</p>
        <p className="m-0 text-xs text-white/60 break-all">{cuenta.email}</p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {cuenta.terminosPendientes && <Pastilla tono="advertencia">Falta aceptar términos</Pastilla>}
        {cuenta.firmaPendiente && <Pastilla tono="peligro">Falta la firma del tutor</Pastilla>}
      </div>
      {cuenta.role === 'student' && (
        <Boton size="sm" variant="secundario" onClick={() => onAbrirFirma(cuenta)}>Términos</Boton>
      )}
    </li>
  );
}

/**
 * `revision` cambia cuando AdminUsers guarda algo que afecta los pendientes.
 * `onPublicar` y `onAbrirFirma` abren los diálogos, que viven en AdminUsers.
 */
export default function PendientesAcceso({ revision, onPublicar, onAbrirFirma }) {
  const { cargando, error, datos, recargar } = useCarga(cargarPanel);

  useEffect(() => {
    if (revision > 0) void recargar();
  }, [revision, recargar]);

  const terminos = datos?.terminos;
  const pendientes = datos?.pendientes ?? [];

  return (
    <section aria-labelledby="pendientes-titulo" className="bg-white/5 border border-white/10 rounded-2xl p-4 md:p-6">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h3 id="pendientes-titulo" className="m-0 font-display text-lg font-bold text-white">Términos y firmas</h3>
        <Boton size="sm" variant="secundario" disabled={!datos} onClick={() => onPublicar(terminos)}>
          <ScrollText size={14} aria-hidden="true" /> {terminos ? 'Publicar versión nueva' : 'Publicar términos'}
        </Boton>
      </div>
      <EstadoCarga cargando={cargando && !datos} error={error} onReintentar={recargar} />
      {datos && (
        <>
          <p className="m-0 mb-3 text-sm text-white/70">
            {terminos
              ? `Versión ${terminos.version}, publicada el ${fecha(terminos.publicadaEl)}.`
              : 'Aún no hay términos publicados: nadie tiene que aceptarlos todavía.'}
          </p>
          {pendientes.length === 0 ? (
            <p className="m-0 text-sm text-white/60">Todas las cuentas activas pueden entrar.</p>
          ) : (
            <ul aria-label="Cuentas con algo pendiente" className="list-none m-0 p-0">
              {pendientes.map(c => <FilaPendiente key={c.id} cuenta={c} onAbrirFirma={onAbrirFirma} />)}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
