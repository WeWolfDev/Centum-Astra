import { ArrowDown } from 'lucide-react';
import { enlaceInformes } from '../../../config/contacto';
import { AREAS } from '../../../config/areas';
import { mockModules } from '../../../data/mockData';
import Testimonios from './Testimonios';

// Secciones de la landing como historia: cada una afirma una cosa, la muestra y
// termina con una pregunta que lleva a la siguiente.
function Siguiente({ href, children }) {
  return (
    <a href={href} className="inline-flex items-center gap-2 mt-10 text-white font-semibold text-[17px] hover:underline" style={{ minHeight: 44 }}>
      {children} <ArrowDown size={18} aria-hidden="true" />
    </a>
  );
}

function Titulo({ id, children }) {
  return (
    <h2 id={id} className="m-0 font-display font-extrabold text-white" style={{ fontSize: 'clamp(32px, 4.4vw, 48px)', lineHeight: 1.05, letterSpacing: '-0.025em', textWrap: 'balance' }}>
      {children}
    </h2>
  );
}

function Seccion({ id, children, className = 'bg-space-void' }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`px-6 ${className}`} style={{ paddingTop: 'clamp(64px, 8vw, 104px)', paddingBottom: 'clamp(64px, 8vw, 104px)', scrollMarginTop: 60 }}>
      <div className="mx-auto max-w-[1192px]">{children}</div>
    </section>
  );
}

const GRUPOS = [
  { titulo: 'En todo el examen', transversal: true },
  { titulo: 'Para carreras de la salud', transversal: false },
];

export function SeccionAreas({ siguiente }) {
  const areas = AREAS.map(a => ({ ...a, titulo: mockModules.find(m => m.id === a.id)?.title ?? '' })).filter(a => a.titulo);
  return (
    <Seccion id="estudias" className="bg-space-deep">
      <Titulo id="estudias-titulo">Lo que pide el examen, por áreas.</Titulo>
      <p className="mt-4 mb-0 text-white/80 text-[17px]" style={{ maxWidth: 620 }}>
        Cada área tiene clases, material y quizzes.
      </p>
      {GRUPOS.map(grupo => (
        <div key={grupo.titulo} className="grid gap-x-12 gap-y-4 mt-12 lg:grid-cols-[240px_minmax(0,1fr)]">
          <h3 className="m-0 lg:pt-6 font-display font-bold text-white text-[20px] leading-snug">{grupo.titulo}</h3>
          <ul className="m-0 p-0 list-none" aria-label={grupo.titulo}>
            {areas.filter(a => a.transversal === grupo.transversal).map(a => (
              <li key={a.id} className="flex items-center gap-5 sm:gap-7 py-5 border-t border-white/20">
                <img src={a.imagen} alt="" width={160} height={107} loading="lazy" className="shrink-0 w-[96px] h-[80px] sm:w-[160px] sm:h-[107px] rounded-xl object-cover" />
                <div>
                  <h4 className="m-0 font-body font-semibold text-white text-[18px] leading-snug">{a.titulo}</h4>
                  <p className="mt-1 mb-0 text-white/80 text-[15px] leading-relaxed" style={{ maxWidth: 560 }}>{a.descripcion}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {siguiente}
    </Seccion>
  );
}

/** Solo aparece con testimonios reales (ver src/data/testimonios.js). */
export function SeccionTestimonios({ testimonios }) {
  if (testimonios.length === 0) return null;
  return (
    <Seccion id="testimonios">
      <Titulo id="testimonios-titulo">Alumnos de Centum.</Titulo>
      <div className="mt-8"><Testimonios testimonios={testimonios} /></div>
      <Siguiente href="#padres">¿Eres mamá o papá?</Siguiente>
    </Seccion>
  );
}

// Horarios registrados con el cliente (docs/RESPUESTAS_Y_PREGUNTAS_PENDIENTES_CLIENTE.md, 1.8):
// cada grupo tiene uno solo. Las formas de pago se piden por WhatsApp.
const DATOS_PADRES = [
  { titulo: '100 % en línea', texto: 'Las clases son en vivo y se toman desde casa, sin trasladarse.' },
  { titulo: 'Qué ve su hijo o hija', texto: 'Sus resultados de cada simulador y quiz, y su avance en cada área.' },
  { titulo: 'Grupo entre semana', texto: 'Martes y jueves, de 7:00 a 9:00 p. m.' },
  { titulo: 'Grupo sabatino', texto: 'Sábados, de 8:00 a. m. a 12:00 p. m.' },
];

export function SeccionPadres() {
  const informes = enlaceInformes();
  return (
    <Seccion id="padres">
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div>
          <Titulo id="padres-titulo">Para mamá y papá.</Titulo>
          <a
            href={informes}
            target={informes.startsWith('http') ? '_blank' : undefined}
            rel="noopener noreferrer"
            className="btn-gold mt-8"
            style={{ minHeight: 48, padding: '0 24px', fontSize: 16 }}
          >
            Pide informes
          </a>
        </div>
        <dl className="m-0 grid gap-x-10 sm:grid-cols-2">
          {DATOS_PADRES.map(({ titulo, texto }) => (
            <div key={titulo} className="py-5 border-t border-white/20">
              <dt className="text-white font-semibold text-[17px]">{titulo}</dt>
              <dd className="m-0 mt-1 text-white/80 text-[15px] leading-relaxed">{texto}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Seccion>
  );
}

export { Siguiente };
