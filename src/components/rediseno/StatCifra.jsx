// Cifra grande en Bricolage 800 + etiqueta pequeña.
// tono: 'blanco' (default) | 'dorado' | 'suave' | tokens semánticos
//       ('exito' | 'info' | 'peligro' | 'advertencia' | 'violeta').
const COLORES = {
  blanco:      'rgb(var(--c-ink))',
  dorado:      'rgb(var(--c-gold-bright))',
  suave:       'rgb(var(--c-ink) / 0.8)',
  exito:       'rgb(var(--c-exito))',
  info:        'rgb(var(--c-info))',
  peligro:     'rgb(var(--c-peligro))',
  advertencia: 'rgb(var(--c-advertencia))',
  violeta:     'rgb(var(--c-violeta))',
};

export default function StatCifra({
  cifra,
  etiqueta,
  tono = 'blanco',
  size = 'md',
}) {
  const color = COLORES[tono] || COLORES.blanco;
  const fontSize = size === 'lg' ? 48 : size === 'sm' ? 24 : 34;
  return (
    <div>
      <p
        style={{
          fontFamily: '"Bricolage Grotesque", sans-serif',
          fontSize,
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: '-0.03em',
          color,
          margin: 0,
        }}
      >
        {cifra}
      </p>
      {etiqueta && (
        <p
          style={{
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 11,
            fontWeight: 500,
            letterSpacing: '0.06em',
            color: 'rgb(var(--c-ink) / 0.6)',
            textTransform: 'uppercase',
            marginTop: 6,
            marginBottom: 0,
          }}
        >
          {etiqueta}
        </p>
      )}
    </div>
  );
}
