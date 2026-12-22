import { useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import Input from '../../components/rediseno/Input';
import HeroMedicina from './secciones/HeroMedicina';
import { SeccionAreas, SeccionPadres, SeccionTestimonios, Siguiente } from './secciones/SeccionesHistoria';
import { testimonios } from '../../data/testimonios';
import { canalDeRegistro, enlaceRegistro } from '../../config/contacto';

/* ── Mexican states ─────────────────────────────────────── */
const MX_STATES = [
  'Aguascalientes','Baja California','Baja California Sur','Campeche',
  'Chiapas','Chihuahua','Ciudad de México','Coahuila','Colima','Durango',
  'Estado de México','Guanajuato','Guerrero','Hidalgo','Jalisco','Michoacán',
  'Morelos','Nayarit','Nuevo León','Oaxaca','Puebla','Querétaro','Quintana Roo',
  'San Luis Potosí','Sinaloa','Sonora','Tabasco','Tamaulipas','Tlaxcala',
  'Veracruz','Yucatán','Zacatecas',
];

/* ── Pricing ────────────────────────────────────────────── */
const PLAN_FEATURES = [
  'Acceso completo al simulador EXANI-II',
  'Módulos: Matemáticas, Redacción, Lectura',
  'Módulo específico Pre-medicina',
  'Estadísticas de progreso personalizadas',
  'Acceso desde celular, tablet y PC',
  'Soporte vía WhatsApp',
];

/* ══════════════════════════════════════════════════════════
   SECTION C — Registration + Payment
══════════════════════════════════════════════════════════ */
function RegistrationPayment() {
  const [form, setForm] = useState({
    nombres: '', apellidos: '', celular: '', estado: '', email: '',
  });
  const [enlace, setEnlace] = useState(null);
  const canal = canalDeRegistro();
  const nombreCanal = canal === 'whatsapp' ? 'WhatsApp' : 'tu correo';

  function set(field) {
    return (e) => setForm(p => ({ ...p, [field]: e.target.value }));
  }

  // Sin backend: abre WhatsApp o el correo con los datos ya escritos.
  function handleSubmit(e) {
    e.preventDefault();
    const url = enlaceRegistro(form);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    setEnlace(url);
  }

  return (
    <section id="registro" className="px-6 bg-space-deep" style={{ paddingTop: 'clamp(64px, 8vw, 104px)', paddingBottom: 'clamp(64px, 8vw, 104px)', scrollMarginTop: 60 }}>
      <div className="mx-auto max-w-[1192px]">
        <h2 className="m-0 font-display font-extrabold text-white" style={{ fontSize: 'clamp(32px, 4.4vw, 48px)', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
          Aparta tu lugar.
        </h2>
        <p className="mt-4 mb-10 text-white/80 text-[17px] leading-relaxed" style={{ maxWidth: 560 }}>
          Déjanos tus datos y te contactamos para completar tu pago y activar tu cuenta.
        </p>

        <div className="grid gap-8 items-start lg:grid-cols-[minmax(0,1fr)_400px]">
          {enlace ? (
            <div className="tarjeta rounded-2xl p-8 sm:p-10 flex flex-col items-start gap-4">
              <h3 className="m-0 font-display font-bold text-white text-2xl">Ya casi</h3>
              <p className="m-0 text-white/80 text-[15px] leading-relaxed max-w-md">
                Abrimos {nombreCanal} con tus datos. Envía el mensaje para que te respondamos
                con los pasos para pagar y activar tu cuenta.
              </p>
              <a href={enlace} target="_blank" rel="noopener noreferrer" className="text-gold-bright text-[15px] font-semibold underline underline-offset-4">
                Si no se abrió, toca aquí
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="tarjeta rounded-2xl p-6 sm:p-8 flex flex-col gap-5">
              <div>
                <h3 className="m-0 font-display font-bold text-white text-xl">Tus datos</h3>
                <p className="m-0 mt-1 text-white/75 text-[14px]">Todos los campos son obligatorios.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Input id="nombres" label="Nombre(s)" autoComplete="given-name" value={form.nombres} onChange={set('nombres')} placeholder="Ej. María Fernanda" required />
                <Input id="apellidos" label="Apellidos" autoComplete="family-name" value={form.apellidos} onChange={set('apellidos')} placeholder="Ej. López Gutiérrez" required />
              </div>
              <Input id="celular" type="tel" label="Celular" autoComplete="tel" value={form.celular} onChange={set('celular')} placeholder="Ej. 999 123 4567" required />
              <div>
                <label htmlFor="estado" className="block mb-1.5 text-xs font-medium text-white/70 tracking-wide">Estado donde vives</label>
                <div className="relative">
                  <select
                    id="estado"
                    value={form.estado}
                    onChange={set('estado')}
                    required
                    className={`w-full appearance-none cursor-pointer rounded-[10px] bg-space-navy border border-white/50 pl-4 pr-10 py-3 text-sm font-body outline-none transition-colors focus:border-gold-bright ${form.estado ? 'text-white' : 'text-white/60'}`}
                  >
                    <option value="" disabled>Selecciona tu estado</option>
                    {MX_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <ChevronDown size={16} aria-hidden="true" className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 pointer-events-none" />
                </div>
              </div>
              <Input id="email" type="email" label="Correo electrónico" autoComplete="email" value={form.email} onChange={set('email')} placeholder="tu@correo.com" required />

              <button type="submit" disabled={!canal} className="btn-gold w-full" style={{ minHeight: 52, fontSize: 16 }}>
                <MessageCircle size={17} aria-hidden="true" />
                {canal === 'correo' ? 'Enviar mis datos por correo' : 'Enviar mis datos por WhatsApp'}
              </button>
              <p className="m-0 text-white/75 text-[13px]">
                {canal
                  ? 'Te respondemos con los pasos para pagar. La plataforma no cobra en línea.'
                  : 'El registro en línea todavía no está disponible.'}
              </p>
            </form>
          )}

          <section aria-labelledby="precio" className="inverso rounded-2xl p-7">
            <h3 id="precio" className="m-0 text-white/80 text-[15px] font-semibold">Curso completo</h3>
            <p className="m-0 mt-3 flex items-baseline gap-2">
              <span className="font-display font-extrabold text-white" style={{ fontSize: 56, lineHeight: 1, letterSpacing: '-0.03em' }}>$4,500</span>
              <span className="text-white/75 text-[15px]">MXN</span>
            </p>
            {/* Precio registrado con el cliente (sección 1.8); las condiciones de cada descuento siguen pendientes. */}
            <p className="m-0 mt-2 text-white/75 text-[14px]">Inscripción de $500 incluida · También en mensualidades</p>
            <ul className="m-0 mt-6 p-0 list-none">
              {PLAN_FEATURES.map(f => (
                <li key={f} className="py-2.5 border-t border-white/20 text-white text-[15px] leading-snug">{f}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════════════════════════
   FOOTER
══════════════════════════════════════════════════════════ */
function LandingFooter({ onLoginClick }) {
  return (
    <footer
      className="py-8 px-6 md:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 bg-space-deep border-t border-white/10"
    >
      <p className="text-white/75 text-[13px]">
        © {new Date().getFullYear()} Centum Astra · Todos los derechos reservados
      </p>
      <button
        onClick={onLoginClick}
        className="btn-ghost"
        style={{ minHeight: 44, padding: '8px 18px', fontSize: 14 }}
      >
        Ya tengo cuenta · Iniciar sesión
      </button>
    </footer>
  );
}

/* ══════════════════════════════════════════════════════════
   ROOT EXPORT
══════════════════════════════════════════════════════════ */
export default function LandingPage({ onLoginClick }) {
  const hayTestimonios = testimonios.length > 0;

  return (
    <div className="relative bg-space-void">
      <PublicNav onLoginClick={onLoginClick} />
      <main>
        <HeroMedicina />
        <SeccionAreas
          siguiente={hayTestimonios
            ? <Siguiente href="#testimonios">¿Qué dicen quienes ya se prepararon aquí?</Siguiente>
            : <Siguiente href="#padres">¿Eres mamá o papá?</Siguiente>}
        />
        <SeccionTestimonios testimonios={testimonios} />
        <SeccionPadres />
        <RegistrationPayment />
      </main>
      <LandingFooter onLoginClick={onLoginClick} />
    </div>
  );
}
