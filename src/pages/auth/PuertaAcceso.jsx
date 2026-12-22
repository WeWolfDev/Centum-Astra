// Antes de entrar, la cuenta acepta los términos vigentes y, si es de un menor,
// espera la firma del adulto responsable (#62). La base ya niega los datos a
// una cuenta con algo pendiente; esta pantalla explica qué falta.
import { useCallback, useState } from 'react';
import { FileSignature, LogOut, ScrollText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useCarga from '../../hooks/useCarga';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { acceptTerms, getMyAccess } from '../../lib/terminosService';
import Boton from '../../components/rediseno/Boton';
import EstadoCarga from '../../components/rediseno/EstadoCarga';

function Marco({ Icono, titulo, children }) {
  return (
    <div className="min-h-screen bg-space-void flex items-center justify-center px-4 py-10">
      <section
        aria-labelledby="puerta-titulo"
        className="w-full max-w-xl rounded-2xl p-6 md:p-8 bg-space-void/60 border border-white/10 flex flex-col gap-5"
      >
        <header className="flex items-center gap-3">
          <span className="grid place-items-center size-10 rounded-xl bg-gold-bright/10 text-gold-bright">
            <Icono size={20} aria-hidden="true" />
          </span>
          <h1 id="puerta-titulo" className="m-0 font-display text-xl font-bold text-white tracking-tight">{titulo}</h1>
        </header>
        {children}
      </section>
    </div>
  );
}

function BotonSalir() {
  const { logout } = useAuth();
  return (
    <Boton variant="secundario" onClick={() => void logout()}>
      <LogOut size={16} aria-hidden="true" /> Cerrar sesión
    </Boton>
  );
}

function AceptarTerminos({ terminos, aviso, onAceptar }) {
  const [leido, setLeido] = useState(false);
  const [guardando, setGuardando] = useState(false);

  async function aceptar(e) {
    e.preventDefault();
    setGuardando(true);
    await onAceptar(terminos.id);
    setGuardando(false);
  }

  return (
    <Marco Icono={ScrollText} titulo="Términos de uso">
      <p className="m-0 text-sm text-white/75">
        Antes de entrar, lee y acepta los términos de uso de Centum Astra.
      </p>
      <div
        tabIndex={0}
        aria-label={`Términos de uso, versión ${terminos.version}`}
        className="max-h-[50vh] overflow-y-auto rounded-xl bg-white/5 border border-white/10 p-4 text-sm leading-relaxed text-white/85 whitespace-pre-line"
      >
        {terminos.texto}
      </div>
      <form onSubmit={aceptar} className="flex flex-col gap-4">
        <label className="flex items-start gap-2.5 text-sm text-white/85 cursor-pointer">
          <input type="checkbox" className="mt-0.5" checked={leido} onChange={e => setLeido(e.target.checked)} />
          Leí y acepto los términos de uso.
        </label>
        {aviso && <p role="alert" className="m-0 text-xs text-peligro">{aviso}</p>}
        <footer className="flex gap-2.5 flex-wrap justify-end">
          <BotonSalir />
          <Boton type="submit" disabled={!leido} isLoading={guardando}>Aceptar y entrar</Boton>
        </footer>
      </form>
    </Marco>
  );
}

function FirmaPendiente({ onRevisar, revisando }) {
  return (
    <Marco Icono={FileSignature} titulo="Falta la firma de tu tutor">
      <p className="m-0 text-sm text-white/80 leading-relaxed">
        Como eres menor de edad, tu mamá, papá o tutor necesita firmar los términos de uso
        y entregarlos en Centum Astra. En cuanto los registremos podrás entrar.
      </p>
      <footer className="flex gap-2.5 flex-wrap justify-end">
        <BotonSalir />
        <Boton variant="primario" onClick={onRevisar} isLoading={revisando}>Revisar de nuevo</Boton>
      </footer>
    </Marco>
  );
}

function PuertaSupabase({ children }) {
  const cargar = useCallback(() => getMyAccess(), []);
  const { cargando, error, datos, recargar } = useCarga(cargar);
  const [aviso, setAviso] = useState('');

  // Si el administrador publicó otra versión mientras se leía, se carga la
  // nueva con el aviso; la casilla vuelve a quedar sin marcar.
  async function aceptar(versionId) {
    setAviso('');
    try {
      await acceptTerms(versionId);
    } catch (e) {
      setAviso(e.message);
    }
    await recargar();
  }

  if (datos?.terminos) {
    return <AceptarTerminos key={datos.terminos.id} terminos={datos.terminos} aviso={aviso} onAceptar={aceptar} />;
  }
  if (datos?.firmaPendiente) return <FirmaPendiente onRevisar={recargar} revisando={cargando} />;
  if (datos) return children;
  return (
    <Marco Icono={ScrollText} titulo="Revisando tu cuenta">
      <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />
      {error && <BotonSalir />}
    </Marco>
  );
}

export default function PuertaAcceso({ children }) {
  // En el modo demo no hay términos ni firmas.
  if (!isSupabaseConfigured) return children;
  return <PuertaSupabase>{children}</PuertaSupabase>;
}
