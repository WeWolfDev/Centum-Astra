// El administrador marca si el alumno es menor de edad y sube el escaneo de
// los términos firmados por el adulto responsable (#62).
import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import useAbrirArchivo from '../../hooks/useAbrirArchivo';
import { getStudentConsent, signatureUrl, TIPOS_FIRMA, validarFirma } from '../../lib/terminosService';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
import Boton from '../../components/rediseno/Boton';
import Modal from '../../components/rediseno/Modal';

const CARGANDO = { estado: 'cargando', consentimiento: null, error: '' };

function fecha(iso) {
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
}

function FirmaActual({ firma, onError }) {
  const { abrir, enlace, cerrarEnlace } = useAbrirArchivo({ onError, obtenerUrl: signatureUrl });
  if (!firma) {
    return <p className="m-0 text-sm text-advertencia">Todavía no hay firma registrada. El alumno no puede entrar.</p>;
  }
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <p className="m-0 text-sm text-white/80">Firma registrada el {fecha(firma.registradaEl)}.</p>
      <Boton size="sm" variant="secundario" onClick={() => void abrir({ id: firma.ruta, title: 'Términos firmados' })}>
        <FileText size={14} aria-hidden="true" /> Ver documento
      </Boton>
      {enlace && <AvisoEnlaceArchivo titulo={enlace.titulo} url={enlace.url} onCerrar={cerrarEnlace} />}
    </div>
  );
}

export default function ModalFirmaAlumno({ usuario, guardando, error, onGuardar, onCerrar }) {
  const [datos, setDatos] = useState(CARGANDO);
  const [esMenor, setEsMenor] = useState(false);
  const [archivo, setArchivo] = useState(null);
  const [errorLocal, setErrorLocal] = useState('');

  useEffect(() => {
    let vigente = true;
    getStudentConsent(usuario.id)
      .then(consentimiento => {
        if (!vigente) return;
        setDatos({ estado: 'listo', consentimiento, error: '' });
        setEsMenor(consentimiento.esMenor);
      })
      .catch(e => {
        if (vigente) setDatos({ ...CARGANDO, estado: 'error', error: e.message });
      });
    return () => { vigente = false; };
  }, [usuario.id]);

  function elegirArchivo(e) {
    const elegido = e.target.files?.[0] ?? null;
    setErrorLocal('');
    if (!elegido) return setArchivo(null);
    try {
      validarFirma(elegido);
      setArchivo(elegido);
    } catch (err) {
      setArchivo(null);
      setErrorLocal(err.message);
      e.target.value = '';
    }
  }

  function enviar(e) {
    e.preventDefault();
    onGuardar({ antes: datos.consentimiento, esMenor, archivo });
  }

  const listo = datos.estado === 'listo';
  const sinCambios = listo && esMenor === datos.consentimiento.esMenor && !archivo;

  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Términos de ${usuario.name}`}>
      <form onSubmit={enviar} className="flex flex-col gap-5">
        {datos.estado === 'cargando' && <p role="status" className="m-0 text-sm text-white/60">Cargando…</p>}
        {datos.estado === 'error' && <p role="alert" className="m-0 text-sm text-peligro">{datos.error}</p>}
        {listo && (
          <>
            <label className="flex items-start gap-2.5 text-sm text-white/85 cursor-pointer">
              <input type="checkbox" className="mt-0.5" checked={esMenor} onChange={e => setEsMenor(e.target.checked)} />
              <span>
                Es menor de edad
                <span className="block text-xs text-white/60">
                  No podrá entrar hasta que se registre la firma de su mamá, papá o tutor.
                </span>
              </span>
            </label>

            {esMenor && (
              <div className="flex flex-col gap-3">
                <FirmaActual firma={datos.consentimiento.firma} onError={setErrorLocal} />
                <label className="flex flex-col gap-1.5 text-xs font-medium text-white/70">
                  {datos.consentimiento.firma ? 'Reemplazar el documento firmado' : 'Subir el documento firmado'}
                  <input
                    type="file"
                    accept={TIPOS_FIRMA.join(',')}
                    onChange={elegirArchivo}
                    className="text-sm text-white/80 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-white"
                  />
                  <span className="font-normal text-white/60">PDF o imagen escaneada, hasta 50 MB.</span>
                </label>
              </div>
            )}
          </>
        )}
        {(errorLocal || error) && <p role="alert" className="m-0 text-xs text-peligro">{errorLocal || error}</p>}
        <footer className="flex gap-2.5 flex-wrap justify-end">
          <Boton variant="secundario" type="button" onClick={onCerrar}>Cancelar</Boton>
          <Boton type="submit" disabled={!listo || sinCambios} isLoading={guardando}>Guardar</Boton>
        </footer>
      </form>
    </Modal>
  );
}
