import { Volume2, VolumeX } from 'lucide-react';

// Silencia o activa el sonido de las animaciones.
export default function BotonSonido({ activo, onAlternar, className = '' }) {
  const Icono = activo ? Volume2 : VolumeX;
  return (
    <button type="button" onClick={onAlternar} aria-pressed={activo} aria-label="Sonido" title={activo ? 'Silenciar' : 'Activar sonido'} className={className}>
      <Icono size={20} aria-hidden="true" />
    </button>
  );
}
