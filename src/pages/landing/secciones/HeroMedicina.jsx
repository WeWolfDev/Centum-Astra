import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { enlaceInformes } from '../../../config/contacto';
import PreguntaPractica from './PreguntaPractica';

// Tres latidos y, al final, la subida del puntaje. La subida va punteada hasta
// que el visitante contesta bien la pregunta.
const LATIDO =
  'M0 150 L170 150 L185 128 L200 172 L220 60 L238 172 L255 150 L400 150 L415 128 L430 172 L450 60 L468 172 L485 150 ' +
  'L630 150 L645 128 L660 172 L680 60 L698 172 L715 150 L820 150';
const SUBIDA = 'M820 150 C880 150 920 128 960 108 C1010 84 1070 62 1170 42';

// Horarios y precio registrados con el cliente
// (docs/RESPUESTAS_Y_PREGUNTAS_PENDIENTES_CLIENTE.md, 1.8).
const DATOS = [
  { nombre: 'Entre semana', valor: 'Martes y jueves, 7:00 a 9:00 p. m.' },
  { nombre: 'Sabatino', valor: 'Sábados, 8:00 a. m. a 12:00 p. m.' },
  { nombre: 'Curso', valor: '$4,500 MXN, con inscripción incluida' },
];

export default function HeroMedicina() {
  const reducir = useReducedMotion();
  const [acierto, setAcierto] = useState(false);
  const informes = enlaceInformes();
  const porWhatsApp = informes.startsWith('http');

  return (
    <section className="flex flex-col bg-space-void pt-[60px]" style={{ minHeight: 'min(100svh, 960px)' }}>
      <motion.div
        initial={reducir ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="flex-1 grid items-center gap-10 lg:gap-16 w-full max-w-[1240px] mx-auto px-6 pt-10 pb-14 md:pb-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
      >
        <div className="flex flex-col gap-6">
          <h1 className="m-0 font-display font-extrabold text-white" style={{ fontSize: 'clamp(40px, 5.6vw, 72px)', lineHeight: 1.02, letterSpacing: '-0.03em' }}>
            Prepárate para entrar a Medicina.
          </h1>
          <p className="m-0 max-w-[520px] text-white/80 text-[18px] leading-relaxed">
            Clases en vivo, simuladores y quizzes para el EXANI-II. Después de cada intento ves en qué mejoraste y qué te falta.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href={informes}
              target={porWhatsApp ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="btn-gold"
              style={{ minHeight: 52, padding: '0 26px', fontSize: 16 }}
            >
              {porWhatsApp ? 'Pide informes por WhatsApp' : 'Pide informes'}
            </a>
            <a href="#estudias" className="inline-flex items-center min-h-[44px] text-white text-[16px] font-semibold underline underline-offset-[5px]">
              Qué vas a estudiar
            </a>
          </div>
          <dl className="m-0 mt-2 max-w-[520px] text-[15px]">
            {DATOS.map(({ nombre, valor }) => (
              <div key={nombre} className="flex gap-4 py-3 border-t border-white/20">
                <dt className="shrink-0 w-[104px] text-white/75">{nombre}</dt>
                <dd className="m-0 font-semibold text-white">{valor}</dd>
              </div>
            ))}
          </dl>
        </div>
        <PreguntaPractica onRespuesta={setAcierto} />
      </motion.div>

      {/* Latido → puntaje. En celular se omite: tan angosto deja de leerse. */}
      <svg viewBox="0 30 1200 160" aria-hidden="true" className="hidden md:block w-full h-auto" style={{ color: 'rgb(var(--c-marca))' }}>
        <motion.path
          d={LATIDO}
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reducir ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.8, ease: 'easeInOut' }}
        />
        <path d={SUBIDA} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeDasharray={acierto ? undefined : '2 10'} />
        <circle cx={1170} cy={42} r={8} fill={acierto ? 'rgb(var(--c-gold-fill))' : 'rgb(var(--c-void))'} stroke="currentColor" strokeWidth={3} />
      </svg>
    </section>
  );
}
