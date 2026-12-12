import { useState } from 'react';
import { ESCALA_PUNTAJE } from '../../config/rediseno';
import { MAX_FACULTAD, validarMeta } from '../../lib/metaService';
import Boton from './Boton';
import Input from './Input';
import Modal from './Modal';

// El alumno propone o cambia su meta (#56): la facultad a la que aspira y el
// puntaje estimado que quiere alcanzar. Lo usan Inicio con la base y el demo.
export default function EditorMeta({ meta, guardando = false, error = '', onGuardar, onQuitar, onCerrar }) {
  const [facultad, setFacultad] = useState(meta?.facultad ?? '');
  const [puntaje, setPuntaje] = useState(meta?.puntaje ? String(meta.puntaje) : '');
  const [errorLocal, setErrorLocal] = useState('');

  function enviar(e) {
    e.preventDefault();
    try {
      onGuardar(validarMeta({ facultad, puntaje: Number(puntaje) }));
    } catch (err) {
      setErrorLocal(err.message);
    }
  }

  const mensaje = errorLocal || error;

  return (
    <Modal abierto onCerrar={onCerrar} titulo={meta ? 'Editar mi meta' : 'Proponer mi meta'}>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Input
          label="Facultad o carrera a la que aspiras"
          value={facultad}
          maxLength={MAX_FACULTAD}
          required
          onChange={e => { setFacultad(e.target.value); setErrorLocal(''); }}
        />
        <Input
          label={`Puntaje meta (${ESCALA_PUNTAJE.min} a ${ESCALA_PUNTAJE.max})`}
          type="number"
          inputMode="numeric"
          min={ESCALA_PUNTAJE.min}
          max={ESCALA_PUNTAJE.max}
          step={1}
          value={puntaje}
          required
          onChange={e => { setPuntaje(e.target.value); setErrorLocal(''); }}
        />
        <p className="m-0 text-xs text-white/70">
          Usa el puntaje de corte que conozcas de tu facultad. Tu meta solo sirve para comparar tu avance;
          no indica si apruebas el EXANI-II.
        </p>
        {mensaje && <p role="alert" className="m-0 text-xs text-peligro">{mensaje}</p>}
        <footer className="flex gap-2.5 flex-wrap justify-end">
          {meta && onQuitar && (
            <Boton variant="ghost" className="mr-auto" disabled={guardando} onClick={onQuitar}>Quitar meta</Boton>
          )}
          <Boton variant="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" isLoading={guardando}>Guardar</Boton>
        </footer>
      </form>
    </Modal>
  );
}
