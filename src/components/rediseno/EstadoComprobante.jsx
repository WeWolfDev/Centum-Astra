import Pastilla from './Pastilla';

// Estado de un comprobante de pago (#53), igual para el alumno y el administrador.
const ESTADOS = {
  pending: { tono: 'advertencia', texto: 'En revisión' },
  approved: { tono: 'positivo', texto: 'Aprobado' },
  rejected: { tono: 'peligro', texto: 'Rechazado' },
};

export default function EstadoComprobante({ estado }) {
  const { tono, texto } = ESTADOS[estado] ?? ESTADOS.pending;
  return <Pastilla tono={tono}>{texto}</Pastilla>;
}

