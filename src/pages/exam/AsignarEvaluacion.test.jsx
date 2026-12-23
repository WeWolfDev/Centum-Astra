// @vitest-environment jsdom
// Quizzes y simuladores asignados: quien los asigna y el alumno (#136).
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fake = vi.hoisted(() => ({ listMyEvaluations: vi.fn(), startAttempt: vi.fn(), loadQuestions: vi.fn(), loadAnswers: vi.fn() }));
const calendario = vi.hoisted(() => ({ valor: null, pausar: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'alumno', role: 'student' } }) }));
vi.mock('../../context/CalendarioContext', () => ({ useCalendario: () => calendario.valor, usePausarCalendario: calendario.pausar }));
vi.mock('../../lib/estrellasService', () => ({ getMyStars: vi.fn().mockResolvedValue({ total: 3, racha: 1, ganadaHoy: true }) }));
vi.mock('../../lib/evaluacionesService', async () => ({ ...(await vi.importActual('../../lib/evaluacionesService')), ...fake }));

const { AvisoProvider } = await import('../../components/rediseno/Aviso');
const { default: BotonAsignar } = await import('../../components/calendario/BotonAsignar');
const { default: SimuladoresAlumno } = await import('./SimuladoresAlumno');

const HORA = 60 * 60 * 1000;
const en = horas => new Date(Date.now() + horas * HORA);
const QUIZ = {
  id: 'e2', kind: 'quiz', title: 'Fracciones', description: '', questionCount: 1,
  timeLimitMinutes: null, moduleId: 'm1', enCurso: null, terminados: [],
};
const AREA = { id: 'm1', title: 'Matemáticas' };
const conVentana = (inicio, fin) => {
  calendario.valor = { marcas: [{ evento: { evaluacionId: 'e2', inicio, fin } }] };
};

beforeEach(() => {
  Object.values(fake).forEach(f => f.mockReset());
  calendario.pausar.mockReset();
  fake.listMyEvaluations.mockResolvedValue([QUIZ]);
  fake.loadQuestions.mockResolvedValue([{ id: 'q1', position: 0, prompt: '¿1/2 + 1/2?', mediaKind: null, mediaUrl: null, options: [{ id: 'o1', body: '1' }] }]);
  fake.loadAnswers.mockResolvedValue({});
});
afterEach(cleanup);

describe('asignar', () => {
  const guardar = vi.fn();
  const grupos = [{ id: 'g1', codigo: 'A1', cursoId: 'c1' }, { id: 'g2', codigo: 'B1', cursoId: 'c2' }];
  const quiz = { id: 'e2', tipo: 'quiz', titulo: 'Fracciones', cursoId: 'c1' };
  const montar = evaluacion => render(<AvisoProvider><BotonAsignar evaluacion={evaluacion} /></AvisoProvider>);

  beforeEach(() => {
    guardar.mockReset().mockResolvedValue();
    calendario.valor = { disponible: true, quien: { rol: 'teacher', grupos }, guardar };
  });

  test('pide apertura, cierre y grupos del curso, y guarda la asignación', async () => {
    montar(quiz);
    await userEvent.click(screen.getByRole('button', { name: 'Asignar Fracciones' }));
    const dialogo = within(screen.getByRole('dialog', { name: 'Asignar quiz' }));
    expect(dialogo.getByLabelText('Grupo A1')).toBeChecked();
    expect(dialogo.queryByLabelText('Grupo B1')).not.toBeInTheDocument();

    await userEvent.click(dialogo.getByRole('button', { name: 'Asignar' }));
    expect(dialogo.getByText('Elige la fecha de cierre.')).toBeInTheDocument();
    expect(guardar).not.toHaveBeenCalled();

    const anio = new Date().getFullYear() + 1;
    const pon = (campo, value) => fireEvent.change(dialogo.getByLabelText(campo), { target: { value } });
    pon('Abre el día', `${anio}-01-10`);
    pon('Hora de apertura', '08:00');
    pon('Cierra el día', `${anio}-01-12`);
    pon('Hora de cierre', '20:00');
    await userEvent.click(dialogo.getByRole('button', { name: 'Asignar' }));
    expect(await screen.findByText('Asignado a Grupo A1. Ya está en su calendario.')).toBeInTheDocument();
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'quiz', evaluacionId: 'e2', inicio: new Date(anio, 0, 10, 8), fin: new Date(anio, 0, 12, 20), audiencia: { grupos: [grupos[0]] },
    }));
  });

  test('un cuestionario no se asigna, ni nada si no hay calendario', () => {
    montar({ ...quiz, tipo: 'cuestionario' });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    cleanup();
    calendario.valor = { ...calendario.valor, disponible: false };
    montar(quiz);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('el alumno', () => {
  test('ve cuándo abre y no la inicia antes', async () => {
    conVentana(en(24), en(48));
    render(<SimuladoresAlumno modulo={AREA} />);
    expect(await screen.findByText(/^Abre el/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar: Fracciones' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Fracciones: abre el/);
    expect(fake.startAttempt).not.toHaveBeenCalled();
  });

  test('sin límite de tiempo ve la fecha de cierre, no una cuenta de días, y el calendario se oculta', async () => {
    conVentana(en(-1), en(48));
    fake.startAttempt.mockResolvedValue({ id: 'a1', evaluationId: 'e2', status: 'in_progress', expiresAt: en(48).toISOString() });
    render(<SimuladoresAlumno modulo={AREA} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Iniciar: Fracciones' }));
    expect(await screen.findByText(/^Cierra el/)).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(calendario.pausar).toHaveBeenCalled();
  });

  test('en la última hora aparece el reloj', async () => {
    conVentana(en(-1), en(0.5));
    fake.startAttempt.mockResolvedValue({ id: 'a1', evaluationId: 'e2', status: 'in_progress', expiresAt: en(0.5).toISOString() });
    render(<SimuladoresAlumno modulo={AREA} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Iniciar: Fracciones' }));
    expect(await screen.findByRole('timer')).toBeInTheDocument();
  });

  test('un simulador que cierra antes de su límite lo avisa', async () => {
    fake.listMyEvaluations.mockResolvedValue([{ ...QUIZ, kind: 'simulador', timeLimitMinutes: 90 }]);
    conVentana(en(-1), en(0.5));
    render(<SimuladoresAlumno />);
    await userEvent.click(await screen.findByRole('button', { name: 'Iniciar: Fracciones' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Tienes hasta que cierre');
  });

  test('al llegar desde el calendario se señala la suya', async () => {
    conVentana(en(-1), en(48));
    render(<SimuladoresAlumno modulo={AREA} evaluacionInicial="e2" />);
    await waitFor(() => expect(document.activeElement).toHaveTextContent('Fracciones'));
  });
});
