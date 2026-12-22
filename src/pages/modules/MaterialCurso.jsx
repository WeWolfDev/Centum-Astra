// Material con datos reales de Supabase (#34), para maestro y administrador.
// Enlaces y archivos en Storage privado (#28, #81): los archivos se abren con
// una URL firmada corta y se reemplazan en su mismo lugar.
import { useCallback, useMemo, useState } from 'react';
import { Archive, ChevronDown, ExternalLink, FileText, Image, Link2, Pencil, Play, Plus, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  addFile,
  addLink,
  archiveSession,
  archiveTopic,
  cargaIncompleta,
  createSession,
  createTopic,
  enlaceSeguro,
  listMaterialCourses,
  listModuleSessions,
  renameSession,
  renameTopic,
  replaceFile,
  retireMaterial,
  updateLink,
  retryFile,
  tamanoLegible,
} from '../../lib/materialService';
import { Aviso } from '../../components/rediseno/Aviso';
import AvisoEnlaceArchivo from '../../components/rediseno/AvisoEnlaceArchivo';
import Boton from '../../components/rediseno/Boton';
import DialogoConfirmacion from '../../components/rediseno/DialogoConfirmacion';
import EstadoCarga from '../../components/rediseno/EstadoCarga';
import EstadoVacio from '../../components/rediseno/EstadoVacio';
import Pastilla from '../../components/rediseno/Pastilla';
import Pestanas from '../../components/rediseno/Pestanas';
import SelectorAreas from '../../components/rediseno/SelectorAreas';
import { listOpenReports, resolveReports } from '../../lib/videoService';
import useAbrirArchivo from '../../hooks/useAbrirArchivo';
import useCarga from '../../hooks/useCarga';
import { ModalArchivo, ModalEnlace, ModalNombreClase, ModalNombreTema } from './ModalesMaterial';

const CLASE_SELECT =
  'rounded-[10px] bg-space-navy/50 border border-white/10 px-4 py-2.5 text-sm text-white font-body ' +
  'outline-none focus:border-gold-bright/40';

const ICONOS = { video_link: Play, external_link: Link2, document: FileText, image: Image };

// La base deja editar el enlace o reemplazar el archivo al administrador y a quien creó el material.
// `reportes` cuenta los reportes abiertos del material; solo llegan al administrador (#29).
function FilaMaterial({ material, esAdmin, userId, reportes = 0, onAccion }) {
  const enlace = enlaceSeguro(material.url);
  const Icono = ICONOS[material.kind] ?? Link2;
  const esArchivo = Boolean(material.storagePath);
  const incompleta = cargaIncompleta(material);
  const gestiona = esAdmin || material.createdBy === userId;
  return (
    <li className="flex items-center gap-3 flex-wrap rounded-xl bg-white/5 border border-white/10 px-4 py-3">
      <Icono size={18} aria-hidden="true" className="text-gold-bright shrink-0" />
      <span className="flex-1 min-w-[160px] text-sm text-white/90">
        {material.title}
        {esArchivo && !incompleta && material.fileSize !== undefined && (
          <span className="ml-2 text-xs text-white/60">{tamanoLegible(material.fileSize)}</span>
        )}
      </span>
      {material.isNote && <Pastilla tono="rol-admin">Centum Note</Pastilla>}
      {incompleta && <Pastilla tono="advertencia">Carga incompleta</Pastilla>}
      {reportes > 0 && <Pastilla tono="advertencia">Reportado ({reportes})</Pastilla>}
      {reportes > 0 && (
        <Boton size="sm" variant="secundario" onClick={() => onAccion('resolver', material)} aria-label={`Marcar resueltos los reportes de ${material.title}`}>
          Marcar resuelto
        </Boton>
      )}
      {enlace && (
        <a
          href={enlace}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-gold-bright"
        >
          Abrir <ExternalLink size={13} aria-hidden="true" />
          <span className="sr-only">{material.title} (se abre en otra pestaña)</span>
        </a>
      )}
      {esArchivo && !incompleta && (
        <Boton size="sm" variant="ghost" onClick={() => onAccion('abrirArchivo', material)} aria-label={`Abrir ${material.title} (se abre en otra pestaña)`}>
          Abrir <ExternalLink size={13} aria-hidden="true" />
        </Boton>
      )}
      {!esArchivo && gestiona && (
        <Boton size="sm" variant="secundario" onClick={() => onAccion('editarEnlace', material)} aria-label={`Editar ${material.title}`}>
          <Pencil size={14} aria-hidden="true" /> Editar
        </Boton>
      )}
      {esArchivo && gestiona && (
        <Boton size="sm" variant="secundario" onClick={() => onAccion(incompleta ? 'reintentar' : 'reemplazar', material)}>
          {incompleta ? 'Reintentar' : 'Reemplazar'}
        </Boton>
      )}
      {esAdmin && (
        <Boton size="sm" variant="secundario" onClick={() => onAccion('retirar', material)}>Retirar</Boton>
      )}
    </li>
  );
}

function TarjetaClase({ clase, numero, esAdmin, userId, reportes, onAbrir }) {
  const [abierta, setAbierta] = useState(false);
  const total = clase.materials.length;
  const resumen = total === 0 ? 'Sin material' : `${total} recurso${total === 1 ? '' : 's'}`;
  const panelId = `clase-${clase.id}-material`;

  return (
    <section className="rounded-2xl bg-white/5 border border-white/10">
      <div className="flex items-center gap-3 px-4 py-3 md:px-5">
        <button
          type="button"
          aria-expanded={abierta}
          aria-controls={panelId}
          onClick={() => setAbierta(a => !a)}
          className="flex flex-1 min-w-0 min-h-[44px] items-center gap-3 bg-transparent border-0 p-0 text-left cursor-pointer text-inherit"
        >
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-space-navy border border-white/10 font-display font-bold text-white">
            {numero}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-white">{clase.title}</span>
            <span className="block text-xs text-white/60">{resumen}</span>
          </span>
          <ChevronDown size={20} aria-hidden="true" className={abierta ? 'rotate-180 text-white/60' : 'text-white/60'} />
        </button>
        <button
          type="button"
          aria-label={`Renombrar ${clase.title}`}
          onClick={() => onAbrir('renombrar', clase)}
          className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-transparent border-0 text-white/80 cursor-pointer"
        >
          <Pencil size={18} aria-hidden="true" />
        </button>
      </div>
      {abierta && (
        <div id={panelId} className="flex flex-col gap-2 px-4 pb-4 md:px-5">
          {total === 0 && <p className="m-0 text-sm text-white/60">Esta clase todavía no tiene material.</p>}
          {total > 0 && (
            <ul className="list-none m-0 p-0 flex flex-col gap-2">
              {clase.materials.map(m => (
                <FilaMaterial
                  key={m.id}
                  material={m}
                  esAdmin={esAdmin}
                  userId={userId}
                  reportes={reportes.get(m.id)}
                  onAccion={(tipo, mat) => onAbrir(tipo, clase, mat)}
                />
              ))}
            </ul>
          )}
          <div className="flex gap-2 flex-wrap">
            <Boton size="sm" variant="secundario" onClick={() => onAbrir('enlace', clase)}>
              <Plus size={14} aria-hidden="true" /> Agregar enlace
            </Boton>
            <Boton size="sm" variant="secundario" onClick={() => onAbrir('archivo', clase)}>
              <Upload size={14} aria-hidden="true" /> Subir archivo
            </Boton>
            {esAdmin && (
              <Boton size="sm" variant="secundario" onClick={() => onAbrir('archivar', clase)}>Retirar clase</Boton>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function SeccionTema({ tema, esAdmin, userId, reportes, onAbrir }) {
  const total = tema.sessions.length;
  const ayudaId = `tema-${tema.id}-ayuda`;
  return (
    <section aria-labelledby={`tema-${tema.id}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`tema-${tema.id}`} className="m-0 flex-1 min-w-[160px] font-display text-lg font-bold text-white">
          {tema.title}
          <span className="ml-2 text-sm font-normal text-white/60">{total} clase{total === 1 ? '' : 's'}</span>
        </h3>
        <Boton size="sm" variant="ghost" onClick={() => onAbrir('renombrarTema', { tema })} aria-label={`Renombrar tema ${tema.title}`}>
          <Pencil size={14} aria-hidden="true" /> Renombrar
        </Boton>
        <Boton
          size="sm"
          variant="ghost"
          disabled={total > 0}
          aria-describedby={total > 0 ? ayudaId : undefined}
          onClick={() => onAbrir('archivarTema', { tema })}
          aria-label={`Archivar tema ${tema.title}`}
        >
          <Archive size={14} aria-hidden="true" /> Archivar
        </Boton>
        {total > 0 && <span id={ayudaId} className="sr-only">Para archivarlo, primero retira sus clases.</span>}
      </div>
      {total === 0 && <p className="m-0 text-sm text-white/60">Este tema todavía no tiene clases.</p>}
      {tema.sessions.map((clase, i) => (
        <TarjetaClase key={clase.id} clase={clase} numero={i + 1} esAdmin={esAdmin} userId={userId} reportes={reportes} onAbrir={onAbrir} />
      ))}
    </section>
  );
}

function confirmacionDe(dialogo) {
  if (dialogo?.tipo === 'retirar') {
    return {
      titulo: 'Retirar material',
      mensaje: `Los alumnos dejarán de ver "${dialogo.material.title}".`,
      accion: () => retireMaterial(dialogo.material.id, dialogo.material.storagePath),
      exito: 'Material retirado.',
      textoConfirmar: 'Retirar',
    };
  }
  if (dialogo?.tipo === 'archivar') {
    return {
      titulo: 'Retirar clase',
      mensaje: `Los alumnos dejarán de ver "${dialogo.clase.title}" y todo su material.`,
      accion: () => archiveSession(dialogo.clase.id),
      exito: 'Clase retirada.',
      textoConfirmar: 'Retirar',
    };
  }
  if (dialogo?.tipo === 'archivarTema') {
    return {
      titulo: 'Archivar tema',
      mensaje: `"${dialogo.tema.title}" dejará de aparecer en el módulo.`,
      accion: () => archiveTopic(dialogo.tema.id),
      exito: 'Tema archivado.',
      textoConfirmar: 'Archivar',
    };
  }
  return null;
}

function PanelModulo({ modulo, cursoId }) {
  const { user } = useAuth();
  const esAdmin = user?.role === 'admin';
  const cargar = useCallback(() => listModuleSessions(modulo.id), [modulo.id]);
  const { cargando, error, datos, recargar } = useCarga(cargar);
  const [dialogo, setDialogo] = useState(null);
  const [errorDialogo, setErrorDialogo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const archivo = useAbrirArchivo({ onError: mensaje => setAviso({ tipo: 'error', mensaje }) });

  // Reportes de enlaces que no cargan (#29): solo el administrador los atiende.
  // Si no cargan, la lista de material sigue funcionando sin la etiqueta.
  const cargarReportes = useCallback(() => (esAdmin ? listOpenReports() : Promise.resolve([])), [esAdmin]);
  const reportesAbiertos = useCarga(cargarReportes);
  const reportes = useMemo(() => {
    const cuenta = new Map();
    (reportesAbiertos.datos ?? []).forEach(r => cuenta.set(r.materialId, (cuenta.get(r.materialId) ?? 0) + 1));
    return cuenta;
  }, [reportesAbiertos.datos]);

  async function resolver(material) {
    try {
      await resolveReports(material.id, user.id);
      setAviso({ tipo: 'exito', mensaje: 'Reportes marcados como resueltos.' });
      await reportesAbiertos.recargar();
    } catch (e) {
      setAviso({ tipo: 'error', mensaje: e.message });
    }
  }

  // TarjetaClase llama onAbrir(tipo, clase, material); los temas, onAbrir(tipo, { tema }).
  function abrir(tipo, clase = null, material = null) {
    setErrorDialogo('');
    setAviso(null);
    if (tipo === 'abrirArchivo') {
      void archivo.abrir(material);
      return;
    }
    if (tipo === 'resolver') {
      void resolver(material);
      return;
    }
    if (clase?.tema) setDialogo({ tipo, tema: clase.tema });
    else setDialogo({ tipo, clase, material });
  }

  // Mientras guarda no se cierra: cancelar no detiene la subida y el error
  // se perdería con el diálogo. Cubre Cancelar, Escape, la X y el clic fuera.
  const cerrar = useCallback(() => {
    if (!guardando) setDialogo(null);
  }, [guardando]);

  async function ejecutar(accion, exito) {
    setErrorDialogo('');
    setGuardando(true);
    try {
      await accion();
      setDialogo(null);
      setAviso({ tipo: 'exito', mensaje: exito });
      await recargar();
    } catch (e) {
      setErrorDialogo(e.message);
    } finally {
      setGuardando(false);
    }
  }

  // Si la subida falla después de crear el borrador, se recarga para que
  // aparezca como carga incompleta con su botón de reintentar.
  async function subirArchivo(claseId, datosArchivo) {
    try {
      await addFile(claseId, datosArchivo, user.id);
    } catch (e) {
      await recargar();
      throw e;
    }
  }

  const confirmacion = confirmacionDe(dialogo);

  async function confirmar() {
    const { accion, exito } = confirmacion;
    setDialogo(null);
    try {
      await accion();
      setAviso({ tipo: 'exito', mensaje: exito });
      await recargar();
    } catch (e) {
      setAviso({ tipo: 'error', mensaje: e.message });
    }
  }

  const clases = datos?.sessions ?? [];
  const temas = datos?.topics ?? [];
  const propsDialogo = { guardando, error: errorDialogo, onCerrar: cerrar };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="m-0 text-sm text-white/70">Tus alumnos ven el material publicado en solo lectura.</p>
        <div className="flex gap-2 flex-wrap">
          <Boton size="sm" variant="secundario" disabled={cargando || Boolean(error)} onClick={() => abrir('nuevoTema')}>
            <Plus size={14} aria-hidden="true" /> Nuevo tema
          </Boton>
          <Boton size="sm" variant="primario" disabled={cargando || Boolean(error)} onClick={() => abrir('nueva')}>
            <Plus size={14} aria-hidden="true" /> Nueva clase
          </Boton>
        </div>
      </div>
      {aviso && <Aviso tipo={aviso.tipo} mensaje={aviso.mensaje} onCerrar={() => setAviso(null)} />}
      {archivo.enlace && <AvisoEnlaceArchivo {...archivo.enlace} onCerrar={archivo.cerrarEnlace} />}
      <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />
      {!cargando && !error && clases.length === 0 && temas.length === 0 && (
        <EstadoVacio
          titulo="Sin clases"
          descripcion={`${modulo.title} todavía no tiene clases. Crea la primera; si no eliges tema, queda en "General".`}
        />
      )}
      {!cargando && !error && temas.map(tema => (
        <SeccionTema key={tema.id} tema={tema} esAdmin={esAdmin} userId={user?.id} reportes={reportes} onAbrir={abrir} />
      ))}

      {dialogo?.tipo === 'nueva' && (
        <ModalNombreClase
          nombreModulo={modulo.title}
          temas={temas}
          onGuardar={(nombre, temaId) => ejecutar(() => createSession(modulo.id, nombre, datos.nextPosition, temaId), 'Clase creada.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'nuevoTema' && (
        <ModalNombreTema
          nombreModulo={modulo.title}
          onGuardar={nombre => ejecutar(
            () => createTopic({ courseId: cursoId, moduleId: modulo.id }, nombre, datos.nextTopicPosition),
            'Tema creado.',
          )}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'renombrarTema' && (
        <ModalNombreTema
          tema={dialogo.tema}
          onGuardar={nombre => ejecutar(() => renameTopic(dialogo.tema.id, nombre), 'Tema renombrado.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'renombrar' && (
        <ModalNombreClase
          clase={dialogo.clase}
          onGuardar={nombre => ejecutar(() => renameSession(dialogo.clase.id, nombre), 'Clase renombrada.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'enlace' && (
        <ModalEnlace
          clase={dialogo.clase}
          onGuardar={enlace => ejecutar(() => addLink(dialogo.clase.id, enlace, user.id), 'Enlace publicado.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'editarEnlace' && (
        <ModalEnlace
          material={dialogo.material}
          onGuardar={enlace => ejecutar(() => updateLink(dialogo.material, enlace), 'Enlace actualizado.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'archivo' && (
        <ModalArchivo
          modo="subir"
          clase={dialogo.clase}
          onGuardar={datosArchivo => ejecutar(() => subirArchivo(dialogo.clase.id, datosArchivo), 'Archivo publicado.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'reemplazar' && (
        <ModalArchivo
          modo="reemplazar"
          material={dialogo.material}
          onGuardar={archivo => ejecutar(() => replaceFile(dialogo.material, archivo), 'Archivo reemplazado.')}
          {...propsDialogo}
        />
      )}
      {dialogo?.tipo === 'reintentar' && (
        <ModalArchivo
          modo="reintentar"
          material={dialogo.material}
          onGuardar={archivo => ejecutar(() => retryFile(dialogo.material, archivo), 'Archivo publicado.')}
          {...propsDialogo}
        />
      )}
      <DialogoConfirmacion
        abierto={Boolean(confirmacion)}
        tono="danger"
        titulo={confirmacion?.titulo ?? ''}
        mensaje={confirmacion?.mensaje ?? ''}
        textoConfirmar={confirmacion?.textoConfirmar ?? 'Retirar'}
        onConfirmar={confirmar}
        onCancelar={cerrar}
      />
    </div>
  );
}

function ContenidoCurso({ curso }) {
  const [moduloId, setModuloId] = useState(curso.modules[0]?.id ?? null);

  if (curso.modules.length === 0) {
    return <EstadoVacio titulo="Sin áreas" descripcion="Este curso todavía no tiene módulos. Créalos en Cursos." />;
  }

  return (
    <Pestanas valor={moduloId} onCambio={setModuloId} aria-label="Áreas">
      <div className="flex flex-col gap-7">
        <SelectorAreas modulos={curso.modules} />
        {curso.modules.map(m => (
          <Pestanas.Panel key={m.id} valor={m.id}>
            {m.id === moduloId && <PanelModulo modulo={m} cursoId={curso.id} />}
          </Pestanas.Panel>
        ))}
      </div>
    </Pestanas>
  );
}

export default function MaterialCurso() {
  const { cargando, error, datos: cursos, recargar } = useCarga(listMaterialCourses);
  const [cursoId, setCursoId] = useState('');
  const curso = cursos?.find(c => c.id === cursoId) ?? cursos?.[0];

  return (
    <div className="scrollbar-hide bg-space-void p-4 md:p-10 flex flex-col gap-7 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 4rem)' }}>
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="m-0 font-display font-bold text-3xl md:text-4xl tracking-tight text-white">Material</h1>
        {cursos?.length > 1 && (
          <div className="flex items-center gap-2">
            <label htmlFor="material-curso" className="text-xs font-medium text-white/70">Curso</label>
            <select id="material-curso" className={CLASE_SELECT} value={curso?.id ?? ''} onChange={e => setCursoId(e.target.value)}>
              {cursos.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        )}
      </header>
      <EstadoCarga cargando={cargando} error={error} onReintentar={recargar} />
      {!cargando && !error && !curso && (
        <EstadoVacio titulo="Sin cursos" descripcion="Todavía no tienes cursos activos asignados." />
      )}
      {curso && <ContenidoCurso key={curso.id} curso={curso} />}
    </div>
  );
}
