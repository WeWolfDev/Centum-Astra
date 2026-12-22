// Bandeja de comprobantes de pago (#53): el administrador los revisa y los
// aprueba o rechaza. Cada revisión queda en la auditoría (la registra la base).
import { useCallback, useState } from 'react';
import { CreditCard, FileText } from 'lucide-react';
import useAbrirArchivo from '../../hooks/useAbrirArchivo';
import useCarga from '../../hooks/useCarga';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { fechaHora, fechaPago, formatoMonto, listReceipts, receiptUrl, reviewReceipt } from '../../lib/pagosService';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
import Boton from '../../components/rediseno/Boton';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import EstadoComprobante from '../../components/rediseno/EstadoComprobante';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import Modal from '../../components/rediseno/Modal';
import Pestanas from '../../components/rediseno/Pestanas';

const ESTADOS = [
  { valor: 'pending', texto: 'Por revisar', vacio: 'No hay comprobantes por revisar.' },
  { valor: 'approved', texto: 'Aprobados', vacio: 'Todavía no hay comprobantes aprobados.' },
  { valor: 'rejected', texto: 'Rechazados', vacio: 'No hay comprobantes rechazados.' },
];

export default function PagosAdmin() {
  if (!isSupabaseConfigured) {
    return (
      <div className="bg-space-void p-[clamp(20px,4vw,40px)]">
        <EstadoVacio
          icono={<CreditCard size={24} strokeWidth={1.7} />}
          titulo="Pagos funciona con la base de Centum"
          descripcion="En el modo de ejemplo no hay comprobantes que revisar."
        />
      </div>
    );
  }
  return <BandejaPagos />;
}

export function BandejaPagos() {
  const [estado, setEstado] = useState('pending');

  return (
    <div className="scrollbar-hide bg-space-void p-4 md:p-10 flex flex-col gap-6 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 4rem)' }}>
      <header className="flex flex-col gap-2 max-w-3xl">
        <h2 className="m-0 font-display text-2xl font-bold text-white">Pagos</h2>
        <p className="m-0 text-sm text-white/70 leading-relaxed">
          Los alumnos pagan por fuera de la plataforma y suben aquí su comprobante. Revisa que el monto y la
          fecha coincidan con lo que recibió Centum antes de aprobarlo.
        </p>
      </header>
      <Pestanas valor={estado} onCambio={setEstado} aria-label="Estado de los comprobantes">
        <Pestanas.Lista>
          {ESTADOS.map(e => <Pestanas.Tab key={e.valor} valor={e.valor}>{e.texto}</Pestanas.Tab>)}
        </Pestanas.Lista>
        {ESTADOS.map(e => (
          <Pestanas.Panel key={e.valor} valor={e.valor}>
            {estado === e.valor && <ListaComprobantes estado={e.valor} vacio={e.vacio} />}
          </Pestanas.Panel>
        ))}
      </Pestanas>
    </div>
  );
}

function ListaComprobantes({ estado, vacio }) {
  const cargar = useCallback(() => listReceipts(estado), [estado]);
  const { cargando, error, datos, recargar } = useCarga(cargar);
  const [revisando, setRevisando] = useState(null);
  const [aviso, setAviso] = useState('');
  const [errorArchivo, setErrorArchivo] = useState('');
  const { abrir, enlace, cerrarEnlace } = useAbrirArchivo({ onError: setErrorArchivo, obtenerUrl: receiptUrl });

  async function alRevisar(texto) {
    setRevisando(null);
    setAviso(texto);
    await recargar();
  }

  return (
    <div className="flex flex-col gap-3 mt-5 max-w-3xl">
      {aviso && <p role="status" className="m-0 text-sm text-exito">{aviso}</p>}
      {errorArchivo && <p role="alert" className="m-0 text-sm text-peligro">{errorArchivo}</p>}
      {enlace && <AvisoEnlaceArchivo titulo={enlace.titulo} url={enlace.url} onCerrar={cerrarEnlace} />}
      <EstadoCarga cargando={cargando && !datos} error={error} onReintentar={recargar} />
      {datos?.length === 0 && <p className="m-0 text-sm text-white/60">{vacio}</p>}
      {datos?.length > 0 && (
        <ul aria-label="Comprobantes" className="list-none m-0 p-0 flex flex-col gap-3">
          {datos.map(c => (
            <FilaComprobante
              key={c.id}
              comprobante={c}
              onVer={() => void abrir({ id: c.ruta, title: `comprobante de ${c.alumno.nombre}` })}
              onRevisar={() => { setAviso(''); setRevisando(c); }}
            />
          ))}
        </ul>
      )}
      {revisando && (
        <ModalRevision comprobante={revisando} onRevisado={alRevisar} onCerrar={() => setRevisando(null)} />
      )}
    </div>
  );
}

function FilaComprobante({ comprobante: c, onVer, onRevisar }) {
  return (
    <li className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="m-0 text-sm font-semibold text-white">{c.alumno.nombre}</p>
          <p className="m-0 text-xs text-white/60 break-all">{c.alumno.email}</p>
        </div>
        <p className="m-0 font-display font-bold text-xl text-white tabular-nums">{formatoMonto(c.monto)}</p>
      </div>
      <p className="m-0 text-sm text-white/80">
        {c.opcion} · {c.pago}
        <span className="block text-xs text-white/60">
          Pagado el {fechaPago(c.fechaPago)}{c.referencia && ` · ref. ${c.referencia}`} · enviado el {fechaHora(c.enviadoEl)}
        </span>
      </p>
      {c.estado === 'rejected' && <p className="m-0 text-sm text-white/80"><span className="font-semibold">Motivo:</span> {c.nota}</p>}
      {c.estado === 'approved' && c.nota && <p className="m-0 text-sm text-white/80"><span className="font-semibold">Nota:</span> {c.nota}</p>}
      <div className="flex items-center gap-2 flex-wrap">
        <EstadoComprobante estado={c.estado} />
        {c.revisadoEl && <span className="text-xs text-white/60">Revisado el {fechaHora(c.revisadoEl)}</span>}
        <span className="flex-1" />
        <Boton size="sm" variant="ghost" onClick={onVer}>
          <FileText size={14} aria-hidden="true" /> Ver comprobante
        </Boton>
        {c.estado === 'pending' && <Boton size="sm" onClick={onRevisar}>Revisar</Boton>}
      </div>
    </li>
  );
}

export function ModalRevision({ comprobante: c, onRevisado, onCerrar }) {
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(null);
  const [error, setError] = useState('');

  async function decidir(aprobar) {
    setGuardando(aprobar ? 'aprobar' : 'rechazar');
    setError('');
    try {
      await reviewReceipt(c.id, aprobar, nota);
      await onRevisado(aprobar ? `Aprobaste el pago de ${c.alumno.nombre}.` : `Rechazaste el pago de ${c.alumno.nombre}.`);
    } catch (e) {
      setError(e.message);
      setGuardando(null);
    }
  }

  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Pago de ${c.alumno.nombre}`}>
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm text-white/80">
          {c.opcion} · {c.pago} por <strong className="text-white">{formatoMonto(c.monto)}</strong>, pagado el {fechaPago(c.fechaPago)}.
        </p>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-white/70">
          Nota para el alumno (obligatoria si lo rechazas)
          <textarea
            value={nota}
            onChange={e => setNota(e.target.value)}
            rows={3}
            maxLength={500}
            className="w-full rounded-[10px] bg-space-navy/50 border border-white/10 px-4 py-3 text-sm text-white font-body outline-none focus:border-gold-bright/40"
          />
        </label>
        <p className="m-0 text-xs text-white/70">Una vez revisado, el comprobante ya no cambia de estado.</p>
        {error && <p role="alert" className="m-0 text-xs text-peligro">{error}</p>}
        <footer className="flex gap-2.5 flex-wrap justify-end">
          <Boton variant="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton variant="danger" disabled={guardando !== null} isLoading={guardando === 'rechazar'} onClick={() => void decidir(false)}>
            Rechazar
          </Boton>
          <Boton disabled={guardando !== null} isLoading={guardando === 'aprobar'} onClick={() => void decidir(true)}>
            Aprobar
          </Boton>
        </footer>
      </div>
    </Modal>
  );
}
