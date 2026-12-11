// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fake = vi.hoisted(() => ({
  listUsers: vi.fn(),
  getDirectorySummary: vi.fn(),
  listGroups: vi.fn(),
  runAdminAction: vi.fn(),
  setUserGroups: vi.fn(),
  loadStudentAreas: vi.fn(),
  setStudentAreas: vi.fn(),
  getCurrentTerms: vi.fn(),
  listAccessPending: vi.fn(),
  publishTerms: vi.fn(),
  getStudentConsent: vi.fn(),
  saveStudentConsent: vi.fn(),
}));

vi.mock('../../lib/usersService', async () => {
  const real = await vi.importActual('../../lib/usersService');
  return { ...real, ...fake };
});
vi.mock('../../lib/areasExtraService', () => ({
  loadStudentAreas: fake.loadStudentAreas,
  setStudentAreas: fake.setStudentAreas,
}));
vi.mock('../../lib/terminosService', async () => {
  const real = await vi.importActual('../../lib/terminosService');
  return {
    ...real,
    getCurrentTerms: fake.getCurrentTerms,
    listAccessPending: fake.listAccessPending,
    publishTerms: fake.publishTerms,
    getStudentConsent: fake.getStudentConsent,
    saveStudentConsent: fake.saveStudentConsent,
  };
});
vi.mock('../../lib/supabaseClient', () => ({ supabase: {} }));
vi.mock('../../lib/statsService', () => ({
  getStatsOverview: vi.fn().mockResolvedValue(null),
  listGroupStats: vi.fn().mockResolvedValue([]),
  listGroupStudentStats: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'yo' } }) }));

const { default: AdminUsers, AdminOverview } = await import('./AdminUsers');

const ALUMNA = { id: 'a1', name: 'Ana García', email: 'ana@x.mx', role: 'student', status: 'active', createdAt: '2', groups: [] };
const YO = { id: 'yo', name: 'Admin', email: 'yo@x.mx', role: 'admin', status: 'active', createdAt: '1', groups: [] };
const PROFE = { id: 't1', name: 'Luis Pérez', email: 'luis@x.mx', role: 'teacher', status: 'suspended', createdAt: '3', groups: [{ id: 'g1', name: 'Grupo A' }] };

beforeEach(() => {
  Object.values(fake).forEach(fn => fn.mockReset());
  fake.listUsers.mockResolvedValue({ users: [ALUMNA, YO, PROFE], total: 3 });
  fake.getDirectorySummary.mockResolvedValue({
    totalStudents: 1200, activeStudents: 900, activeTeachers: 30, activeGroups: 12, recent: [ALUMNA],
  });
  fake.listGroups.mockResolvedValue([{ id: 'g1', name: 'Grupo A', code: 'A', course: 'Curso' }]);
  fake.runAdminAction.mockResolvedValue({});
  fake.setUserGroups.mockResolvedValue();
  fake.loadStudentAreas.mockResolvedValue({
    modules: [{ id: 'm1', title: 'Matemático' }, { id: 'm2', title: 'Premedicina' }],
    fromGroup: ['m1'],
    extra: [],
  });
  fake.setStudentAreas.mockResolvedValue();
  fake.getCurrentTerms.mockResolvedValue(null);
  fake.listAccessPending.mockResolvedValue([]);
  fake.publishTerms.mockResolvedValue();
  fake.getStudentConsent.mockResolvedValue({ esMenor: false, firma: null });
  fake.saveStudentConsent.mockResolvedValue();
});

afterEach(cleanup);

function filaDe(nombre) {
  return screen.getByText(nombre).closest('li');
}

describe('AdminUsers', () => {
  test('lista las cuentas y no muestra datos de pagos', async () => {
    render(<AdminUsers />);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Cargando');
    expect(await screen.findByText('Ana García')).toBeInTheDocument();
    expect(screen.queryByText('Aprobar')).not.toBeInTheDocument();
    expect(screen.queryByText(/pago/i)).not.toBeInTheDocument();
  });

  test('muestra el error y permite reintentar', async () => {
    fake.listUsers.mockRejectedValueOnce(new Error('No pudimos cargar la información.'));
    render(<AdminUsers />);
    expect(await screen.findByText('Todas las cuentas activas pueden entrar.')).toBeInTheDocument();
    expect(await screen.findByText('No pudimos cargar la información.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Ana García')).toBeInTheDocument();
  });

  test('busca en el servidor y muestra el estado vacío', async () => {
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    fake.listUsers.mockResolvedValue({ users: [], total: 0 });
    await userEvent.type(screen.getByRole('searchbox'), 'zzz');
    expect(await screen.findByText('Sin resultados')).toBeInTheDocument();
    expect(fake.listUsers).toHaveBeenLastCalledWith({ search: 'zzz', role: 'all', page: 0 });
  });

  test('con más de una página muestra el total real y avanza', async () => {
    fake.listUsers.mockResolvedValue({ users: [ALUMNA], total: 1500 });
    render(<AdminUsers />);
    expect(await screen.findByText('Mostrando 1–25 de 1500')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Mostrando 26–50 de 1500');
    expect(fake.listUsers).toHaveBeenLastCalledWith({ search: '', role: 'all', page: 1 });
  });

  test('el filtro de rol vuelve a la primera página', async () => {
    fake.listUsers.mockResolvedValue({ users: [ALUMNA], total: 1500 });
    render(<AdminUsers />);
    await screen.findByText('Mostrando 1–25 de 1500');
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByText('Mostrando 26–50 de 1500');
    await userEvent.click(screen.getByRole('button', { name: 'Profesores' }));
    await waitFor(() => expect(fake.listUsers).toHaveBeenLastCalledWith({ search: '', role: 'teacher', page: 0 }));
  });

  test('si la página queda fuera de rango vuelve a la primera', async () => {
    fake.listUsers.mockResolvedValue({ users: [ALUMNA], total: 1500 });
    render(<AdminUsers />);
    await screen.findByText('Mostrando 1–25 de 1500');
    fake.listUsers.mockResolvedValueOnce({ users: [], total: 0, outOfRange: true });
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => expect(fake.listUsers).toHaveBeenLastCalledWith({ search: '', role: 'all', page: 0 }));
  });

  test('abrir Módulos por grupo con los grupos en camino termina mostrando el primero', async () => {
    let llegan;
    fake.listGroups.mockReturnValue(new Promise(r => { llegan = r; }));
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    await userEvent.click(screen.getByRole('button', { name: /Módulos por grupo/ }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(dialogo.getByRole('status')).toHaveTextContent('Cargando');
    expect(dialogo.queryByText('Aún no hay grupos activos.')).not.toBeInTheDocument();
    llegan([{ id: 'g1', name: 'Grupo A', code: 'A', course: 'Curso' }]);
    expect(await dialogo.findByLabelText('Grupo')).toHaveValue('g1');
  });

  test('si falla la carga de grupos, los diálogos muestran el error y no "sin grupos"', async () => {
    fake.listGroups.mockRejectedValue(new Error('No pudimos cargar la información. Intenta de nuevo.'));
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    await userEvent.click(screen.getByRole('button', { name: /Módulos por grupo/ }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(await dialogo.findByRole('alert')).toHaveTextContent('No pudimos cargar la información');
    expect(dialogo.queryByText('Aún no hay grupos activos.')).not.toBeInTheDocument();
  });

  test('una respuesta vieja no pisa a la página más reciente', async () => {
    const PEDRO = { ...ALUMNA, id: 'p1', name: 'Pedro Ruiz' };
    let llegaPrimera;
    fake.listUsers
      .mockResolvedValueOnce({ users: [ALUMNA], total: 1500 })
      .mockReturnValueOnce(new Promise(r => { llegaPrimera = r; }))
      .mockResolvedValueOnce({ users: [PEDRO], total: 1500 });
    render(<AdminUsers />);
    await screen.findByText('Mostrando 1–25 de 1500');

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await userEvent.click(screen.getByRole('button', { name: 'Profesores' }));
    expect(await screen.findByText('Pedro Ruiz')).toBeInTheDocument();

    llegaPrimera({ users: [{ ...ALUMNA, id: 'v1', name: 'Respuesta vieja' }], total: 1500 });
    await waitFor(() => expect(fake.listUsers).toHaveBeenCalledTimes(3));
    expect(screen.queryByText('Respuesta vieja')).not.toBeInTheDocument();
    expect(screen.getByText('Pedro Ruiz')).toBeInTheDocument();
  });

  test('no ofrece suspender ni eliminar la cuenta propia', async () => {
    render(<AdminUsers />);
    await screen.findByText('Admin');
    const fila = within(filaDe('Admin'));
    expect(fila.queryByRole('button', { name: 'Suspender' })).not.toBeInTheDocument();
    expect(fila.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument();
    expect(fila.queryByRole('button', { name: 'Grupos' })).not.toBeInTheDocument();
  });

  test('suspende con motivo, confirma y recarga desde el servidor', async () => {
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    await userEvent.click(within(filaDe('Ana García')).getByRole('button', { name: 'Suspender' }));
    const dialogo = within(await screen.findByRole('dialog'));
    await userEvent.type(dialogo.getByLabelText('Motivo'), 'Adeudo');
    await userEvent.click(dialogo.getByRole('button', { name: 'Suspender' }));
    await waitFor(() => expect(fake.runAdminAction).toHaveBeenCalledWith('suspend', { userId: 'a1', reason: 'Adeudo' }));
    expect(await screen.findByText('Cuenta suspendida.')).toBeInTheDocument();
    await waitFor(() => expect(fake.listUsers).toHaveBeenCalledTimes(2));
  });

  test('deja el diálogo abierto con el error y sin confirmar', async () => {
    fake.runAdminAction.mockRejectedValue(new Error('Ya existe una cuenta con ese correo.'));
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    await userEvent.click(screen.getByRole('button', { name: /Nueva cuenta/ }));
    const dialogo = within(await screen.findByRole('dialog'));
    await userEvent.type(dialogo.getByLabelText('Nombre completo'), 'Eva');
    await userEvent.type(dialogo.getByLabelText('Correo electrónico'), 'eva@x.mx');
    await userEvent.click(dialogo.getByRole('button', { name: 'Enviar invitación' }));
    expect(await dialogo.findByRole('alert')).toHaveTextContent('Ya existe');
    expect(screen.queryByText('Invitación enviada.')).not.toBeInTheDocument();
    expect(fake.runAdminAction).toHaveBeenCalledWith('invite', { email: 'eva@x.mx', fullName: 'Eva', role: 'student' });
  });

  test('asigna un grupo al alumno', async () => {
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    await userEvent.click(within(filaDe('Ana García')).getByRole('button', { name: 'Grupos' }));
    const dialogo = within(await screen.findByRole('dialog'));
    await userEvent.selectOptions(dialogo.getByLabelText('Grupo'), 'g1');
    await userEvent.click(dialogo.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(fake.setUserGroups).toHaveBeenCalledWith(ALUMNA, ['g1']));
  });

  test('otorga un área extra al alumno y solo a alumnos', async () => {
    fake.listUsers.mockResolvedValue({ users: [{ ...ALUMNA, groups: [{ id: 'g1', name: 'Grupo A' }] }, PROFE], total: 2 });
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    expect(within(filaDe('Luis Pérez')).queryByRole('button', { name: 'Áreas' })).not.toBeInTheDocument();
    await userEvent.click(within(filaDe('Ana García')).getByRole('button', { name: 'Áreas' }));
    const dialogo = within(await screen.findByRole('dialog'));
    await userEvent.click(await dialogo.findByLabelText(/Premedicina/));
    await userEvent.click(dialogo.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(fake.setStudentAreas).toHaveBeenCalledWith('a1', [], ['m2']));
    expect(await screen.findByText('Áreas actualizadas.')).toBeInTheDocument();
  });

  test('reactiva sin pedir motivo', async () => {
    render(<AdminUsers />);
    await screen.findByText('Luis Pérez');
    await userEvent.click(within(filaDe('Luis Pérez')).getByRole('button', { name: 'Reactivar' }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(dialogo.queryByLabelText('Motivo')).not.toBeInTheDocument();
    await userEvent.click(dialogo.getByRole('button', { name: 'Reactivar' }));
    await waitFor(() => expect(fake.runAdminAction).toHaveBeenCalledWith('reactivate', { userId: 't1' }));
  });
});

describe('AdminUsers: términos y firmas (#62)', () => {
  const ARCHIVO = new File(['%PDF'], 'firma.pdf', { type: 'application/pdf' });

  test('publica la primera versión de los términos', async () => {
    render(<AdminUsers />);
    expect(await screen.findByText(/Aún no hay términos publicados/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar términos' }));
    const dialogo = within(await screen.findByRole('dialog'));
    await userEvent.type(dialogo.getByLabelText('Texto de los términos'), 'Reglas de uso');
    await userEvent.click(dialogo.getByRole('button', { name: 'Publicar' }));
    await waitFor(() => expect(fake.publishTerms).toHaveBeenCalledWith('Reglas de uso'));
    expect(await screen.findByText('Términos publicados.')).toBeInTheDocument();
    expect(fake.listAccessPending).toHaveBeenCalledTimes(2);
  });

  test('una versión nueva parte del texto vigente y no se publica sin cambios', async () => {
    fake.getCurrentTerms.mockResolvedValue({ id: 'v1', version: 1, texto: 'Reglas', publicadaEl: '2026-12-01T12:00:00Z' });
    render(<AdminUsers />);
    expect(await screen.findByText(/Versión 1, publicada el/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Publicar versión nueva' }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(dialogo.getByLabelText('Texto de los términos')).toHaveValue('Reglas');
    expect(dialogo.getByRole('button', { name: 'Publicar' })).toBeDisabled();
  });

  test('lista a quién le falta aceptar o la firma del tutor', async () => {
    fake.listAccessPending.mockResolvedValue([
      { id: 'a1', name: 'Ana García', email: 'ana@x.mx', role: 'student', esMenor: true, terminosPendientes: false, firmaPendiente: true },
      { id: 't1', name: 'Luis Pérez', email: 'luis@x.mx', role: 'teacher', esMenor: false, terminosPendientes: true, firmaPendiente: false },
    ]);
    render(<AdminUsers />);
    const lista = within(await screen.findByRole('list', { name: 'Cuentas con algo pendiente' }));
    const ana = within(lista.getByText('Ana García').closest('li'));
    expect(ana.getByText('Falta la firma del tutor')).toBeInTheDocument();
    const luis = within(lista.getByText('Luis Pérez').closest('li'));
    expect(luis.getByText('Falta aceptar términos')).toBeInTheDocument();
    expect(luis.queryByRole('button', { name: 'Términos' })).not.toBeInTheDocument();
    await userEvent.click(ana.getByRole('button', { name: 'Términos' }));
    expect(await screen.findByRole('dialog', { name: 'Términos de Ana García' })).toBeInTheDocument();
  });

  test('marca al alumno como menor y sube la firma del tutor', async () => {
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    expect(within(filaDe('Luis Pérez')).queryByRole('button', { name: 'Términos' })).not.toBeInTheDocument();
    await userEvent.click(within(filaDe('Ana García')).getByRole('button', { name: 'Términos' }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(dialogo.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await userEvent.click(await dialogo.findByLabelText(/Es menor de edad/));
    expect(dialogo.getByText(/Todavía no hay firma registrada/)).toBeInTheDocument();
    await userEvent.upload(dialogo.getByLabelText(/Subir el documento firmado/), ARCHIVO);
    await userEvent.click(dialogo.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(fake.saveStudentConsent).toHaveBeenCalledWith('a1', {
      antes: { esMenor: false, firma: null },
      esMenor: true,
      archivo: ARCHIVO,
    }));
    expect(await screen.findByText('Términos del alumno actualizados.')).toBeInTheDocument();
  });

  test('rechaza un documento que no es PDF ni imagen', async () => {
    fake.getStudentConsent.mockResolvedValue({ esMenor: true, firma: { ruta: 'a1/1.pdf', registradaEl: '2026-12-01T12:00:00Z' } });
    render(<AdminUsers />);
    await screen.findByText('Ana García');
    await userEvent.click(within(filaDe('Ana García')).getByRole('button', { name: 'Términos' }));
    const dialogo = within(await screen.findByRole('dialog'));
    expect(await dialogo.findByText(/Firma registrada el/)).toBeInTheDocument();
    const texto = new File(['hola'], 'firma.txt', { type: 'text/plain' });
    await userEvent.upload(dialogo.getByLabelText(/Reemplazar el documento firmado/), texto, { applyAccept: false });
    expect(dialogo.getByRole('alert')).toHaveTextContent('El documento debe ser PDF, JPG, PNG o WebP.');
    expect(dialogo.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  });
});

describe('AdminOverview', () => {
  test('muestra las cifras contadas por el servidor', async () => {
    render(<AdminOverview />);
    expect(await screen.findByText('Total alumnos')).toBeInTheDocument();
    expect(screen.getByText('1200')).toBeInTheDocument();
    expect(screen.getByText('Ana García')).toBeInTheDocument();
    expect(screen.getByText('Profesores activos')).toBeInTheDocument();
    expect(screen.getByText('Cuentas recientes')).toBeInTheDocument();
    expect(screen.queryByText('Calificación media')).not.toBeInTheDocument();
  });
});
