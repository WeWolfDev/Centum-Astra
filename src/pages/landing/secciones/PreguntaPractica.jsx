import { useState } from 'react';

// Pregunta de práctica del hero: se contesta ahí mismo y cada opción explica
// por qué es o no es la correcta.
const PREGUNTA = {
  area: 'Pensamiento matemático',
  texto: 'Una paciente tiene una frecuencia cardiaca de 75 latidos por minuto. ¿Cuántas veces late su corazón en 8 horas?',
  opciones: [
    { letra: 'A', texto: '4,500', porque: '4,500 son los latidos de una sola hora. Falta multiplicar por las 8 horas.' },
    { letra: 'B', texto: '36,000', correcta: true, porque: '75 latidos × 60 minutos × 8 horas = 36,000.' },
    { letra: 'C', texto: '108,000', porque: '108,000 son los latidos de un día completo. La pregunta pide 8 horas.' },
  ],
};

function estilo(opcion, elegida) {
  if (elegida?.letra !== opcion.letra) return 'border-white/50 text-white hover:border-white';
  return opcion.correcta ? 'border-gold-fill bg-gold-fill text-on-gold' : 'border-white text-white';
}

/** @param {{ onRespuesta?: (correcta: boolean) => void }} props */
export default function PreguntaPractica({ onRespuesta }) {
  const [elegida, setElegida] = useState(null);

  function elegir(opcion) {
    setElegida(opcion);
    onRespuesta?.(Boolean(opcion.correcta));
  }

  return (
    <section aria-labelledby="pregunta-practica" className="inverso flex flex-col gap-5 rounded-2xl p-6 sm:p-7">
      <p className="m-0 text-[14px] font-semibold text-white/75">Prueba con una. {PREGUNTA.area}</p>
      <h2 id="pregunta-practica" className="m-0 font-body font-semibold text-white text-[19px] sm:text-[20px] leading-[1.45]">
        {PREGUNTA.texto}
      </h2>
      <div role="group" aria-label="Respuestas" className="flex flex-col gap-2.5">
        {PREGUNTA.opciones.map(opcion => {
          const activa = elegida?.letra === opcion.letra;
          return (
            <button
              key={opcion.letra}
              type="button"
              aria-pressed={activa}
              onClick={() => elegir(opcion)}
              className={`flex items-center gap-3.5 w-full min-h-[56px] px-4 rounded-[10px] border-2 text-left text-[17px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright ${estilo(opcion, elegida)}`}
            >
              <span>{opcion.letra}</span>
              <span className="flex-1 tabular-nums">{opcion.texto}</span>
              {activa && <span className="text-[14px]">{opcion.correcta ? 'Correcta' : 'Revisa'}</span>}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="m-0 min-h-[72px] text-[15px] leading-relaxed text-white">
        {elegida ? elegida.porque : 'Elige una respuesta y te decimos por qué es o no es.'}
      </p>
    </section>
  );
}
