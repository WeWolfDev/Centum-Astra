// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fake = vi.hoisted(() => ({
  listMaterialCourses: vi.fn(),
  getStudentStats: vi.fn(),
  listStudentResults: vi.fn(),
  listStudentModuleQuizStats: vi.fn(),
  getMyStars: vi.fn(),
  getMyGoal: vi.fn(),
  saveMyGoal: vi.fn(),
  clearMyGoal: vi.fn(),
}));

vi.mock('../../lib/supabaseClient', () => ({ isSupabaseConfigured: true, supabase: null }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'al1', role: 'student', name: 'Ana López' } }) }));
vi.mock('../../lib/materialService', async () => {
  const real = await vi.importActual('../../lib/materialService');
  return { ...real, listMaterialCourses: fake.listMaterialCourses };
});
vi.mock('../../lib/estrellasService', () => ({ getMyStars: fake.getMyStars }));
vi.mock('../../lib/metaService', async () => {
  const real = await vi.importActual('../../lib/metaService');
  return { ...real, getMyGoal: fake.getMyGoal, saveMyGoal: fake.saveMyGoal, clearMyGoal: fake.clearMyGoal };
});
vi.mock('../../lib/statsService', () => ({
  getStudentStats: fake.getStudentStats,
  listStudentResults: fake.listStudentResults,
  listStudentModuleQuizStats: fake.listStudentModuleQuizStats,
}));

const { default: StudentDashboard } = await import('./StudentDashboard');

const SIN_RESULTADOS = { quizAvgPercent: null, quizCount: 0, examAvgScore: null, examCount: 0, examScoreLabel: 'Puntaje estimado' };

const RESULTADOS = [
  { evaluationId: 'e1', title: 'Quiz de fracciones', kind: 'quiz', moduleId: 'm1', percent: 60, score: null, correctCount: 6, totalQuestions: 10, finishedAt: '2026-11-10T18:00:00Z' },
  { evaluationId: 'e2', title: 'Simulador EXANI 1', kind: 'simulador', moduleId: null, percent: 75, score: 1080, correctCount: 96, totalQuestions: 128, finishedAt: '2026-11-20T18:00:00Z' },
  { evaluationId: 'e3', title: 'Quiz de lectura', kind: 'quiz', moduleId: 'm2', percent: 90, score: null, correctCount: 9, totalQuestions: 10, finishedAt: '2026-11-15T18:00:00Z' },
];

beforeEach(() => {
  Object.values(fake).forEach(fn => fn.mockReset());
  fake.listMaterialCourses.mockResolvedValue([
    { id: 'c1', name: 'Curso 2027', modules: [{ id: 'm1', title: 'Pensamiento matemático' }, { id: 'm2', title: 'Comprensión lectora' }] },
  ]);
  fake.getStudentStats.mockResolvedValue(SIN_RESULTADOS);
  fake.listStudentResults.mockResolvedValue([]);
  fake.listStudentModuleQuizStats.mockResolvedValue([]);
  fake.getMyStars.mockResolvedValue({ total: 0, racha: 0, ganadaHoy: false });
  fake.getMyGoal.mockResolvedValue(null);
});

function conResultados() {
  fake.getStudentStats.mockResolvedValue({ quizAvgPercent: 74.6, quizCount: 2, examAvgScore: 1080, examCount: 1, examScoreLabel: 'Puntaje estimado' });
  fake.listStudentResults.mockResolvedValue(RESULTADOS);
  fake.listStudentModuleQuizStats.mockResolvedValue([
    { moduleId: 'm2', quizAvgPercent: 90, quizCount: 1 },
    { moduleId: 'm1', quizAvgPercent: 60, quizCount: 1 },
  ]);
}

afterEach(cleanup);

describe('Tu material en Inicio', () => {
  test('con Supabase, las tarjetas son las áreas reales y abren la elegida', async () => {
    const setActiveSection = vi.fn();
    render(<StudentDashboard setActiveSection={setActiveSection} />);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Abrir módulo Comprensión lectora' }));
    expect(setActiveSection).toHaveBeenCalledWith('modules', 'm2');
    expect(screen.queryByRole('button', { name: /Abrir módulo Premedicina/ })).not.toBeInTheDocument();
  });

  test('si no se pueden cargar las áreas, lo dice y permite reintentar', async () => {
    fake.listMaterialCourses.mockRejectedValueOnce(new Error('No pudimos cargar el material. Intenta de nuevo.'));
    render(<StudentDashboard setActiveSection={vi.fn()} />);
    expect(await screen.findByText('No pudimos cargar el material. Intenta de nuevo.')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: 'Abrir módulo Pensamiento matemático' })).toBeInTheDocument();
  });
});

describe('Inicio con datos reales', () => {
  test('muestra los dos promedios por separado y no el puntaje de ejemplo', async () => {
    conResultados();
    render(<StudentDashboard setActiveSection={vi.fn()} />);
    const resultados = within(await screen.findByRole('region', { name: 'Tus resultados' }));
    expect(await resultados.findByText('75 %')).toBeInTheDocument();
    expect(resultados.getByText('Promedio de quizzes · 2 quizzes')).toBeInTheDocument();
    expect(resultados.getByText('1,080')).toBeInTheDocument();
    expect(resultados.getByText('Puntaje estimado promedio · 1 simulador o cuestionario')).toBeInTheDocument();
    expect(resultados.getByText(/no es un resultado oficial del EXANI-II/)).toBeInTheDocument();
    expect(screen.queryByText(/todavía no salen de tus simuladores/)).not.toBeInTheDocument();
    expect(screen.queryByText('Geometría analítica')).not.toBeInTheDocument();
  });

  test('sin intentos dice que no hay resultados, no 0 %', async () => {
    const setActiveSection = vi.fn();
    render(<StudentDashboard setActiveSection={setActiveSection} />);
    const resultados = within(await screen.findByRole('region', { name: 'Tus resultados' }));
    expect(await resultados.findAllByText('Sin resultados')).toHaveLength(2);
    expect(screen.queryByText(/0 %/)).not.toBeInTheDocument();
    expect(screen.getByText('Todavía no terminas ninguna evaluación.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Áreas a repasar' })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Iniciar simulador o quiz' }));
    expect(setActiveSection).toHaveBeenCalledWith('exam');
  });

  test('las áreas a repasar van de menor a mayor promedio y abren su módulo', async () => {
    conResultados();
    const setActiveSection = vi.fn();
    render(<StudentDashboard setActiveSection={setActiveSection} />);
    const areas = within(await screen.findByRole('region', { name: 'Áreas a repasar' }));
    const filas = areas.getAllByRole('listitem');
    expect(filas[0]).toHaveTextContent('Pensamiento matemático');
    expect(filas[0]).toHaveTextContent('60 % en 1 quiz');
    expect(filas[1]).toHaveTextContent('Comprensión lectora');
    await userEvent.setup().click(areas.getByRole('button', { name: 'Repasar Pensamiento matemático' }));
    expect(setActiveSection).toHaveBeenCalledWith('modules', 'm1');
  });

  test('las últimas calificaciones van de la más reciente a la más antigua, con puntaje solo si lo tienen', async () => {
    conResultados();
    render(<StudentDashboard setActiveSection={vi.fn()} />);
    const ultimas = within(await screen.findByRole('region', { name: 'Tus últimas calificaciones' }));
    const filas = ultimas.getAllByRole('listitem');
    expect(filas.map(f => within(f).getByRole('heading').textContent)).toEqual(['Simulador EXANI 1', 'Quiz de lectura', 'Quiz de fracciones']);
    expect(filas[0]).toHaveTextContent('96 de 128 aciertos · 75 % · 1,080 puntos');
    expect(filas[0]).toHaveTextContent('Simulador');
    expect(filas[1]).toHaveTextContent('9 de 10 aciertos · 90 %');
    expect(filas[1]).not.toHaveTextContent('puntos');
  });

  test('si las estadísticas fallan, lo dice y permite reintentar; el material sigue', async () => {
    fake.getStudentStats.mockRejectedValueOnce(new Error('No pudimos cargar las estadísticas. Intenta de nuevo.'));
    render(<StudentDashboard setActiveSection={vi.fn()} />);
    expect(await screen.findByText('No pudimos cargar las estadísticas. Intenta de nuevo.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Abrir módulo Pensamiento matemático' })).toBeInTheDocument();
    conResultados();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('75 %')).toBeInTheDocument();
  });
});

describe('Estrellas en Inicio (#57)', () => {
  test('muestra una estrella con el total y la racha que calcula la base', async () => {
    fake.getMyStars.mockResolvedValue({ total: 12, racha: 4, ganadaHoy: false });
    render(<StudentDashboard setActiveSection={() => {}} />);
    const estrellas = await screen.findByRole('region', { name: 'Tus estrellas' });
    expect(estrellas).toHaveTextContent('×12');
    expect(estrellas).toHaveTextContent('Racha de 4 días');
    expect(estrellas).toHaveTextContent('Practica hoy para no perderla.');
  });

  test('si no se pueden cargar, permite reintentar', async () => {
    fake.getMyStars.mockRejectedValueOnce(new Error('No pudimos cargar tus estrellas. Intenta de nuevo.'));
    render(<StudentDashboard setActiveSection={() => {}} />);
    expect(await screen.findByText('No pudimos cargar tus estrellas. Intenta de nuevo.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('region', { name: 'Tus estrellas' })).toHaveTextContent('×0');
  });
});

describe('Meta en Inicio (#56)', () => {
  async function verMeta() {
    const user = userEvent.setup();
    render(<StudentDashboard setActiveSection={() => {}} />);
    const boton = await screen.findByRole('button', { name: /Ver mi meta/ });
    expect(boton).toHaveAttribute('aria-pressed', 'false');
    await user.click(boton);
    return { user, seccion: screen.getByRole('region', { name: 'Tu meta' }) };
  }

  test('la meta está oculta hasta que el alumno la pide', async () => {
    render(<StudentDashboard setActiveSection={() => {}} />);
    await screen.findByRole('button', { name: /Ver mi meta/ });
    expect(screen.queryByText(/Propón la facultad/)).not.toBeInTheDocument();
  });

  test('compara el puntaje estimado con la meta, sin decir que aprueba', async () => {
    conResultados();
    fake.getMyGoal.mockResolvedValue({ facultad: 'Medicina UADY', puntaje: 1180 });
    const { seccion } = await verMeta();
    expect(await within(seccion).findByText('Medicina UADY')).toBeInTheDocument();
    expect(seccion).toHaveTextContent('Meta 1,180');
    expect(seccion).toHaveTextContent('Tu puntaje estimado promedio es 1,080: te faltan 100 puntos para tu meta.');
    expect(seccion).toHaveTextContent('no indica si apruebas o repruebas el EXANI-II');
    expect(seccion).not.toHaveTextContent(/aprobaste|reprobaste/i);
  });

  test('si ya llega a su meta lo dice; sin simuladores pide terminar uno', async () => {
    conResultados();
    fake.getMyGoal.mockResolvedValue({ facultad: 'Derecho', puntaje: 1000 });
    const { seccion } = await verMeta();
    expect(await within(seccion).findByText(/ya alcanza tu meta/)).toBeInTheDocument();
    cleanup();

    fake.getStudentStats.mockResolvedValue(SIN_RESULTADOS);
    const otra = await verMeta();
    expect(await within(otra.seccion).findByText(/Termina un simulador o cuestionario/)).toBeInTheDocument();
  });

  test('el alumno propone su meta y la ve al guardar', async () => {
    fake.saveMyGoal.mockResolvedValue({ facultad: 'Medicina UADY', puntaje: 1180 });
    const { user, seccion } = await verMeta();
    await user.click(await within(seccion).findByRole('button', { name: 'Proponer mi meta' }));
    const dialogo = screen.getByRole('dialog', { name: 'Proponer mi meta' });
    await user.type(within(dialogo).getByLabelText('Facultad o carrera a la que aspiras'), 'Medicina UADY');
    await user.type(within(dialogo).getByLabelText(/Puntaje meta/), '1180');
    fake.getMyGoal.mockResolvedValue({ facultad: 'Medicina UADY', puntaje: 1180 });
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }));

    expect(fake.saveMyGoal).toHaveBeenCalledWith({ facultad: 'Medicina UADY', puntaje: 1180 });
    expect(await within(seccion).findByText('Medicina UADY')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('una meta fuera de la escala no se manda', async () => {
    const { user, seccion } = await verMeta();
    await user.click(await within(seccion).findByRole('button', { name: 'Proponer mi meta' }));
    const dialogo = screen.getByRole('dialog');
    await user.type(within(dialogo).getByLabelText('Facultad o carrera a la que aspiras'), 'Medicina');
    await user.type(within(dialogo).getByLabelText(/Puntaje meta/), '1500');
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }));
    // El navegador lo detiene con el rango del campo; validarMeta cubre lo demás (metaService.test.js).
    expect(within(dialogo).getByLabelText(/Puntaje meta/)).toBeInvalid();
    expect(fake.saveMyGoal).not.toHaveBeenCalled();
  });

  test('edita o quita su meta; si la base falla, el diálogo sigue abierto', async () => {
    fake.getMyGoal.mockResolvedValue({ facultad: 'Derecho', puntaje: 1000 });
    fake.saveMyGoal.mockRejectedValueOnce(new Error('No se pudo guardar tu meta. Intenta de nuevo.'));
    const { user, seccion } = await verMeta();
    await user.click(await within(seccion).findByRole('button', { name: 'Editar meta' }));
    const dialogo = screen.getByRole('dialog', { name: 'Editar mi meta' });
    expect(within(dialogo).getByLabelText('Facultad o carrera a la que aspiras')).toHaveValue('Derecho');
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('No se pudo guardar');

    fake.getMyGoal.mockResolvedValue(null);
    await user.click(within(dialogo).getByRole('button', { name: 'Quitar meta' }));
    expect(fake.clearMyGoal).toHaveBeenCalled();
    expect(await within(seccion).findByRole('button', { name: 'Proponer mi meta' })).toBeInTheDocument();
  });
});
