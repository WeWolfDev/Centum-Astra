// Pagos del alumno (#53): paga por fuera, sube aquí su comprobante y ve si el
// administrador lo aprobó o lo rechazó. La plataforma no cobra en línea.
import { useId, useState } from 'react';
import { CreditCard, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useAbrirArchivo from '../../hooks/useAbrirArchivo';
import useCarga from '../../hooks/useCarga';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import {
  TIPOS_COMPROBANTE,
  etiquetaPago,
  fechaHora,
  fechaPago,
  getPaymentOptions,
  listMyReceipts,
  receiptUrl,
  submitReceipt,
  validarComprobante,
} from '../../lib/pagosService';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
import Boton from '../../components/rediseno/Boton';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import EstadoComprobante from '../../components/rediseno/EstadoComprobante';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import Input from '../../components/rediseno/Input';

const CLASE_SELECT =
  'w-full rounded-[10px] bg-space-navy/50 border border-white/10 px-4 py-3 text-sm text-white font-body ' +
  'outline-none focus:border-gold-bright/40';
const CLASE_ETIQUETA = 'flex flex-col gap-1.5 text-xs font-medium text-white/70';

// La base rechaza fechas futuras con el calendario de Mérida.
const hoyEnMerida = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Merida' }).format(new Date());

async function cargarPagos() {
  const [opciones, comprobantes] = await Promise.all([getPaymentOptions(), listMyReceipts()]);
  return { opciones, comprobantes };
}

export default function PagosAlumno() {
  if (!isSupabaseConfigured) {
    return (
      <div className="bg-space-void p-[clamp(20px,4vw,40px)]">
        <EstadoVacio
          icono={<CreditCard size={24} strokeWidth={1.7} />}
          titulo="Pagos funciona con tu cuenta de Centum"
          descripcion="En el modo de ejemplo no se envían comprobantes."
        />
      </div>
    );
  }
  return <PagosConectado />;
}

export function PagosConectado() {
  const { cargando, error, datos, recargar } = useCarga(cargarPagos);
  const [enviado, setEnviado] = useState('');

  async function alEnviar() {
    setEnviado('Enviamos tu comprobante. Aquí verás cuando lo revisen.');
    await recargar();
  }

  return (
    <div className="scrollbar-hide bg-space-void p-4 md:p-10 flex flex-col gap-9 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 4rem)' }}>
      <header className="flex flex-col gap-2 max-w-2xl">
        <h1 className="m-0 font-display font-bold text-3xl md:text-4xl tracking-tight text-white">Pagos</h1>
        <p className="m-0 text-sm text-white/70 leading-relaxed">
          Paga como lo acordaste con Centum y sube aquí tu comprobante para que un administrador lo revise.
          La plataforma no cobra en línea.
        </p>
      </header>

      <EstadoCarga cargando={cargando && !datos} error={error} onReintentar={recargar} />
      {datos && (
        <>
          <FormularioComprobante opciones={datos.opciones} onEnviado={alEnviar} onCambio={() => setEnviado('')} />
          {enviado && <p role="status" className="m-0 -mt-5 text-sm text-exito">{enviado}</p>}
          <MisComprobantes comprobantes={datos.comprobantes} />
        </>
      )}
    </div>
  );
}

function FormularioComprobante({ opciones, onEnviado, onCambio }) {
  const { user } = useAuth();
  const [opcionId, setOpcionId] = useState(opciones[0]?.id ?? '');
  const [pago, setPago] = useState(1);
  const [fecha, setFecha] = useState('');
  const [referencia, setReferencia] = useState('');
  const [archivo, setArchivo] = useState(null);
  const [entradaArchivo, setEntradaArchivo] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const idArchivo = useId();
  const [error, setError] = useState('');

  const opcion = opciones.find(o => o.id === opcionId);

  function cambiar(setter) {
    return valor => {
      setter(valor);
      setError('');
      onCambio();
    };
  }

  function elegirOpcion(id) {
    cambiar(setOpcionId)(id);
    setPago(1);
  }

  function elegirArchivo(e) {
    const elegido = e.target.files?.[0] ?? null;
    onCambio();
    setError('');
    if (!elegido) return setArchivo(null);
    try {
      validarComprobante(elegido);
      setArchivo(elegido);
    } catch (err) {
      setArchivo(null);
      setError(err.message);
      e.target.value = '';
    }
  }

  async function enviar(e) {
    e.preventDefault();
    if (!archivo) return setError('Adjunta tu comprobante.');
    setEnviando(true);
    setError('');
    try {
      await submitReceipt(user.id, { opcion: opcionId, pago, fecha, referencia }, archivo);
      setFecha('');
      setReferencia('');
      setArchivo(null);
      setEntradaArchivo(n => n + 1);
      await onEnviado();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section aria-labelledby="pagos-enviar" className="bg-white/5 border border-white/10 rounded-2xl p-4 md:p-6 max-w-2xl">
      <h2 id="pagos-enviar" className="m-0 mb-5 font-display font-bold text-xl text-white tracking-tight">Enviar un comprobante</h2>
      <form onSubmit={enviar} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={CLASE_ETIQUETA}>
          Qué pagaste
          <select className={CLASE_SELECT} value={opcionId} onChange={e => elegirOpcion(e.target.value)}>
            {opciones.map(o => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </label>
        {opcion && opcion.pagos > 1 && (
          <label className={CLASE_ETIQUETA}>
            Número de pago
            <select className={CLASE_SELECT} value={pago} onChange={e => cambiar(setPago)(Number(e.target.value))}>
              {Array.from({ length: opcion.pagos }, (_, i) => i + 1).map(n => (
                <option key={n} value={n}>{etiquetaPago(n, opcion.pagos)}</option>
              ))}
            </select>
          </label>
        )}
        <Input
          label="Fecha en que pagaste"
          type="date"
          value={fecha}
          max={hoyEnMerida()}
          required
          onChange={e => cambiar(setFecha)(e.target.value)}
        />
        <Input
          label="Referencia o folio (opcional)"
          value={referencia}
          maxLength={100}
          onChange={e => cambiar(setReferencia)(e.target.value)}
        />
        <div className={`${CLASE_ETIQUETA} sm:col-span-2`}>
          <label htmlFor={`${idArchivo}-campo`}>Comprobante</label>
          <input
            key={entradaArchivo}
            id={`${idArchivo}-campo`}
            type="file"
            aria-required="true"
            accept={TIPOS_COMPROBANTE.join(',')}
            aria-describedby={`${idArchivo}-ayuda`}
            onChange={elegirArchivo}
            className="text-sm text-white/80 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
          />
          <span id={`${idArchivo}-ayuda`} className="font-normal text-white/60">
            Foto o PDF de tu ticket o transferencia, hasta 10 MB.
          </span>
        </div>
        {error && <p role="alert" className="m-0 text-xs text-peligro sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2 flex justify-end">
          <Boton type="submit" isLoading={enviando}>Enviar comprobante</Boton>
        </div>
      </form>
    </section>
  );
}

function MisComprobantes({ comprobantes }) {
  const [errorArchivo, setErrorArchivo] = useState('');
  const { abrir, enlace, cerrarEnlace } = useAbrirArchivo({ onError: setErrorArchivo, obtenerUrl: receiptUrl });

  return (
    <section aria-labelledby="pagos-mios" className="max-w-2xl">
      <h2 id="pagos-mios" className="m-0 mb-4 font-display font-bold text-xl text-white tracking-tight">Tus comprobantes</h2>
      {errorArchivo && <p role="alert" className="m-0 mb-3 text-sm text-peligro">{errorArchivo}</p>}
      {enlace && <AvisoEnlaceArchivo titulo={enlace.titulo} url={enlace.url} onCerrar={cerrarEnlace} />}
      {comprobantes.length === 0 ? (
        <p className="m-0 text-sm text-white/60">Todavía no has enviado comprobantes.</p>
      ) : (
        <ul className="list-none m-0 p-0 flex flex-col gap-3">
          {comprobantes.map(c => (
            <li key={c.id} className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3.5 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold text-white">{c.opcion}</p>
                  <p className="m-0 text-xs text-white/60">
                    {c.pago} · pagado el {fechaPago(c.fechaPago)}{c.referencia && ` · ref. ${c.referencia}`}
                  </p>
                </div>
                <EstadoComprobante estado={c.estado} />
              </div>
              {c.estado === 'rejected' && c.nota && (
                <p className="m-0 text-sm text-white/80">
                  <span className="font-semibold">Motivo:</span> {c.nota}
                  <span className="block text-xs text-white/60">Puedes enviar otro comprobante para este pago.</span>
                </p>
              )}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="m-0 text-xs text-white/60">
                  Enviado el {fechaHora(c.enviadoEl)}{c.revisadoEl && ` · revisado el ${fechaHora(c.revisadoEl)}`}
                </p>
                <Boton size="sm" variant="ghost" onClick={() => void abrir({ id: c.ruta, title: 'comprobante' })}>
                  <FileText size={14} aria-hidden="true" /> Ver comprobante
                </Boton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
