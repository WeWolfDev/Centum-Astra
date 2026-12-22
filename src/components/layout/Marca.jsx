import cerebro from '../../assets/marca/cerebro.png';

// Marca de Centum Astra: el cerebro del logo original (public/logo-astra.jpeg)
// y el nombre en EB Garamond. El dibujo va como máscara para que tome el color
// del modo: navy en claro y dorado en oscuro.
export default function Marca({ alto = 34, conNombre = true }) {
  const mascara = `url(${cerebro}) center / contain no-repeat`;
  return (
    <span className="inline-flex items-center gap-2.5" role="img" aria-label="Centum Astra">
      <span
        aria-hidden="true"
        className="shrink-0"
        style={{
          width: alto * 1.2,
          height: alto,
          background: 'rgb(var(--c-marca))',
          mask: mascara,
          WebkitMask: mascara,
        }}
      />
      {conNombre && (
        <span aria-hidden="true" className="font-wordmark font-medium text-white" style={{ fontSize: alto * 0.45, lineHeight: 1.05, letterSpacing: '0.08em' }}>
          CENTUM<br />ASTRA
        </span>
      )}
    </span>
  );
}
