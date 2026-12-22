// @vitest-environment jsdom
// Protege la regla de DESIGN.md › Don't: las pantallas migradas al tema no deben
// volver a escribir blanco, navy de página ni dorado brillante fijos en estilos
// inline o atributos SVG, porque en modo claro quedan ilegibles.
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const usuario = vi.hoisted(() => ({
  current: { name: 'Ana García', role: 'student', avatar: 'AG', email: 'ana@centum.mx' },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: usuario.current, logout: vi.fn() }),
}));
vi.mock('./supabaseClient', () => ({
  supabase: null,
  isSupabaseConfigured: false,
  mockAuthEnabled: true,
}));
vi.mock('./catalogoService', async () => {
  const real = await vi.importActual('./catalogoService');
  return {
    ...real,
    listCatalog: vi.fn(async () => [{
      id: 'c1', name: 'Curso', description: 'Desc', status: 'active', startsOn: '2027-01-11', endsOn: '',
      groups: [{ id: 'g1', name: 'Grupo A', code: 'A', schedule: 'Sabatino', status: 'archived' }],
      modules: [{ id: 'm1', title: 'Módulo', description: '', position: 0, status: 'active' }],
    }]),
  };
});

vi.mock('./pagosService', async () => {
  const real = await vi.importActual('./pagosService');
  const comprobante = estado => ({
    id: `r-${estado}`, opcion: 'Mensualidad de $1,000', pago: 'Pago 1 de 3 (incluye inscripción)', monto: 1000,
    fechaPago: '2026-12-01', referencia: 'REF-1', ruta: 'a/x.pdf', estado, enviadoEl: '2026-12-02T10:00:00Z',
    revisadoEl: estado === 'pending' ? null : '2026-12-03T10:00:00Z', nota: estado === 'rejected' ? 'No se lee' : '',
    alumno: { nombre: 'Ana García', email: 'ana@centum.mx' },
  });
  return {
    ...real,
    getPaymentOptions: vi.fn(async () => [
      { id: 'curso_completo', label: 'Curso completo', monto: 4500, pagos: 1 },
      { id: 'mensualidad_1000', label: 'Mensualidad de $1,000', monto: 1000, pagos: 3 },
    ]),
    listMyReceipts: vi.fn(async () => [comprobante('rejected'), comprobante('approved')]),
    listReceipts: vi.fn(async estado => [comprobante(estado)]),
  };
});

vi.mock('./materialService', async () => {
  const real = await vi.importActual('./materialService');
  return {
    ...real,
    listMaterialCourses: vi.fn(async () => [{ id: 'c1', name: 'Curso', modules: [{ id: 'm1', title: 'Pensamiento matemático' }] }]),
    listModuleSessions: vi.fn(async () => {
      const sessions = [{ id: 's1', title: 'Clase 1', materials: [{ id: 'x', title: 'Video', kind: 'video_link', url: 'https://a.mx' }] }];
      return {
        topics: [{ id: 't1', title: 'Álgebra', sessions }, { id: 't2', title: 'Vacío', sessions: [] }],
        sessions,
        nextPosition: 1,
        nextTopicPosition: 2,
      };
    }),
  };
});

vi.mock('./evaluacionesService', async () => {
  const real = await vi.importActual('./evaluacionesService');
  const intento = { id: 'a1', evaluationId: 'e1', status: 'in_progress', expiresAt: '2099-01-01T00:00:00Z' };
  return {
    ...real,
    listMyEvaluations: vi.fn(async () => [{
      id: 'e1', kind: 'simulador', title: 'Simulador', description: 'Repaso', questionCount: 1, timeLimitMinutes: 90,
      enCurso: null,
      terminados: [{ ...intento, status: 'submitted', totalQuestions: 1, correctCount: 1, percent: 100, score: 1300, durationSeconds: 60, isBest: true }],
    }]),
    startAttempt: vi.fn(async () => intento),
    loadQuestions: vi.fn(async () => [{ id: 'q1', prompt: '¿2+2?', options: [{ id: 'o1', body: '4' }, { id: 'o2', body: '5' }] }]),
    loadAnswers: vi.fn(async () => ({ q1: ['o1'] })),
    reviewAttempt: vi.fn(async () => [{ questionId: 'q1', selected: ['o2'], correct: ['o1'], isCorrect: false, explanation: 'Suma.' }]),
  };
});

vi.mock('./evaluacionesGestionService', async () => {
  const real = await vi.importActual('./evaluacionesGestionService');
  const evaluacion = {
    id: 'e1', courseId: 'c1', moduleId: null, kind: 'simulador', title: 'Simulador', description: 'Repaso',
    timeLimitMinutes: 90, status: 'draft', createdBy: 'a1', questionCount: 1, attemptCount: 0,
  };
  return {
    ...real,
    listCourseEvaluations: vi.fn(async () => [evaluacion]),
    loadEvaluation: vi.fn(async () => ({
      ...evaluacion,
      nextPosition: 1,
      questions: [{ id: 'q1', prompt: '¿2+2?', explanation: 'Suma.', correctOptionIds: ['o1'], options: [{ id: 'o1', body: '4' }, { id: 'o2', body: '5' }] }],
    })),
  };
});

const { default: Header } = await import('../components/layout/Header');
const { default: Sidebar } = await import('../components/layout/Sidebar');
const { default: PublicNav } = await import('../components/layout/PublicNav');
const { default: LandingPage } = await import('../pages/landing/LandingPage');
const { default: StudentDashboard } = await import('../pages/student/StudentDashboard');
const { default: TeacherDashboard } = await import('../pages/teacher/TeacherDashboard');
const { default: Modulos } = await import('../pages/modules/Modulos');
const { default: Material } = await import('../pages/modules/Material');
const { default: VideoLibrary } = await import('../pages/video/VideoLibrary');
const { default: SimuladoresQuizzes } = await import('../pages/exam/SimuladoresQuizzes');
const { default: MaestroQuizzes } = await import('../pages/exam/MaestroQuizzes');
const { BandejaPagos } = await import('../pages/admin/PagosAdmin');
const { PagosConectado } = await import('../pages/student/PagosAlumno');
const { default: MaterialCurso } = await import('../pages/modules/MaterialCurso');
const { MaterialProvider } = await import('../context/MaterialContext');
const { CatalogoConectado } = await import('../pages/admin/AdminCursos');
const { ThemeProvider } = await import('../context/ThemeContext');
const { default: SimuladoresAlumno } = await import('../pages/exam/SimuladoresAlumno');
const { default: EvaluacionesCurso } = await import('../pages/exam/EvaluacionesCurso');

// jsdom normaliza los hex de `style` a rgb(r, g, b), así que se buscan ambas formas.
const COLORES_FIJOS = new RegExp(
  [
    '#fff\\b', '#ffffff', '#030a1a', '#0c1d45', '#f5c842', '#0c1829', '#c9a44c',
    'rgba?\\(\\s*255\\s*,\\s*255\\s*,\\s*255\\b',
    'rgba?\\(\\s*3\\s*,\\s*10\\s*,\\s*26\\b',
    'rgba?\\(\\s*12\\s*,\\s*29\\s*,\\s*69\\b',
    'rgba?\\(\\s*245\\s*,\\s*200\\s*,\\s*66\\b',
  ].join('|'),
  'i',
);

function coloresFijos(contenedor) {
  const hallazgos = [];
  for (const el of contenedor.querySelectorAll('*')) {
    for (const atributo of ['style', 'fill', 'stroke', 'stop-color', 'color']) {
      const valor = el.getAttribute(atributo);
      if (valor && COLORES_FIJOS.test(valor)) hallazgos.push(`<${el.tagName.toLowerCase()} ${atributo}="${valor}">`);
    }
  }
  return hallazgos;
}

function renderizar(ui) {
  return render(
    <ThemeProvider>
      <MaterialProvider>{ui}</MaterialProvider>
    </ThemeProvider>,
  );
}

const ALUMNO = { name: 'Ana García', role: 'student', avatar: 'AG' };
const PROFESOR = { name: 'Sofía Ramírez', role: 'teacher', avatar: 'SR' };

async function expandirClases() {
  for (const boton of screen.queryAllByRole('button', { expanded: false })) {
    await userEvent.click(boton);
  }
}

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', query => ({
    matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  }));
  window.scrollTo = () => {};
});
afterEach(cleanup);

describe('pantallas migradas al tema no usan colores fijos', () => {
  test('Header y Sidebar', () => {
    const { container } = renderizar(
      <>
        <Header activeSection="dashboard" onMenuToggle={() => {}} isMobile />
        <Sidebar activeSection="dashboard" setActiveSection={() => {}} isOpen onClose={() => {}} isMobile={false} />
      </>,
    );
    expect(screen.getByRole('button', { name: /activar modo/i })).toBeInTheDocument();
    expect(coloresFijos(container)).toEqual([]);
  });

  test.each(['Pensamiento Matemático', 'Pre-medicina'])(
    'PublicNav: selector de cursos y simulador de prueba de %s',
    async curso => {
      const { baseElement } = renderizar(<PublicNav onLoginClick={() => {}} />);
      await userEvent.click(screen.getByRole('button', { name: /cursos/i }));
      await userEvent.click(screen.getByRole('button', { name: new RegExp(curso) }));
      // AnimatePresence termina la salida del selector antes de montar el simulador.
      await screen.findByRole('button', { name: /anterior/i }, { timeout: 3000 });

      // Responde cada pregunta con la primera opción hasta ver el resultado.
      for (let i = 0; i < 20; i += 1) {
        const opcion = screen.queryAllByRole('button').find(b => /^A/.test(b.textContent.trim()) && !b.disabled);
        if (opcion) await userEvent.click(opcion);
        const final = screen.queryByRole('button', { name: /ver resultado/i });
        if (final) { await userEvent.click(final); break; }
        const siguiente = screen.queryByRole('button', { name: /siguiente/i });
        if (!siguiente) break;
        await userEvent.click(siguiente);
      }
      expect(coloresFijos(baseElement)).toEqual([]);
    },
    // Contesta todo el simulador de prueba con clics reales: con cobertura
    // rebasaba a veces los 5 s por defecto.
    15000,
  );

  test('landing', () => {
    const { baseElement } = renderizar(<LandingPage onLoginClick={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Medicina');
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('inicio del alumno', () => {
    usuario.current = { name: 'Ana García', role: 'student', avatar: 'AG' };
    const { container } = renderizar(<StudentDashboard setActiveSection={() => {}} />);
    expect(screen.getByText(/Hola, Ana/)).toBeInTheDocument();
    expect(coloresFijos(container)).toEqual([]);
  });

  test('inicio del profesor', () => {
    usuario.current = { name: 'Sofía Ramírez', role: 'teacher', avatar: 'SR' };
    const { container } = renderizar(<TeacherDashboard />);
    expect(screen.getAllByText('Mis alumnos').length).toBeGreaterThan(0);
    expect(coloresFijos(container)).toEqual([]);
  });

  test('Módulos del alumno con las clases abiertas', async () => {
    usuario.current = ALUMNO;
    const { baseElement } = renderizar(<Modulos />);
    await expandirClases();
    expect(screen.getByRole('heading', { name: 'Módulos' })).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Videoteca', () => {
    usuario.current = ALUMNO;
    const { baseElement } = renderizar(<VideoLibrary />);
    expect(screen.getByRole('heading', { name: 'Videoteca' })).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Videoteca del personal con el modal para subir una sesión', async () => {
    usuario.current = PROFESOR;
    const { baseElement } = renderizar(<VideoLibrary />);
    await userEvent.click(screen.getByRole('button', { name: /subir sesión/i }));
    // El modal ya no pide duración: Drive no la informa (#29).
    expect(screen.getByRole('dialog', { name: 'Subir sesión' })).toBeInTheDocument();
    expect(screen.queryByText('Duración')).not.toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Simuladores y quizzes del alumno', () => {
    usuario.current = ALUMNO;
    const { baseElement } = renderizar(<SimuladoresQuizzes />);
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('el alumno edita su meta en el demo (#56)', async () => {
    usuario.current = ALUMNO;
    window.localStorage.removeItem('centum:meta-demo');
    const { baseElement } = renderizar(<StudentDashboard setActiveSection={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /Ver mi meta/ }));
    expect(screen.getByText(/Meta 1,240 · Medicina/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Editar mi meta' }));
    const dialogo = screen.getByRole('dialog', { name: 'Editar mi meta' });
    expect(coloresFijos(baseElement)).toEqual([]);

    const facultad = within(dialogo).getByLabelText('Facultad o carrera a la que aspiras');
    await userEvent.clear(facultad);
    await userEvent.type(facultad, 'Odontología');
    const puntaje = within(dialogo).getByLabelText(/Puntaje meta/);
    await userEvent.clear(puntaje);
    await userEvent.type(puntaje, '1150');
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Guardar' }));

    expect(screen.getByText(/Meta 1,150 · Odontología/)).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem('centum:meta-demo'))).toEqual({ facultad: 'Odontología', puntaje: 1150 });
    cleanup();

    // Simuladores lee la misma meta y también la deja editar.
    renderizar(<SimuladoresQuizzes />);
    await userEvent.click(screen.getByRole('button', { name: /Ver mi meta/ }));
    expect(screen.getByText(/Meta 1,150 · Odontología/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Editar mi meta' })).toBeInTheDocument();
    window.localStorage.removeItem('centum:meta-demo');
  });

  test('Simuladores conectados: lista, intento con reloj, entrega y resultado', async () => {
    usuario.current = { ...ALUMNO, id: 'alumno' };
    const { baseElement } = renderizar(<SimuladoresAlumno />);
    await userEvent.click(await screen.findByRole('button', { name: 'Volver a intentar: Simulador' }));
    expect(coloresFijos(baseElement)).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Iniciar ahora' }));
    await screen.findByRole('timer');
    expect(coloresFijos(baseElement)).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: /Salir/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ver respuestas de Simulador' }));
    await screen.findByText('Suma.');
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Material del profesor con sus modales de clase y recurso', async () => {
    usuario.current = PROFESOR;
    const { baseElement } = renderizar(<Material />);
    await expandirClases();
    expect(coloresFijos(baseElement)).toEqual([]);

    await userEvent.click(screen.getAllByRole('button', { name: /subir recurso/i })[0]);
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Agregar nueva clase' }));
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Material conectado del administrador con sus diálogos', async () => {
    usuario.current = { ...PROFESOR, id: 'a1', role: 'admin' };
    const { baseElement } = renderizar(<MaterialCurso />);
    await userEvent.click(await screen.findByRole('button', { name: /^Clase 1/ }));
    expect(coloresFijos(baseElement)).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: /Agregar enlace/ }));
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Retirar' }));
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: /Nuevo tema/ }));
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Archivar tema Vacío' }));
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Quizzes del profesor con el modal de nueva evaluación', async () => {
    usuario.current = PROFESOR;
    const { baseElement } = renderizar(<MaestroQuizzes />);
    await userEvent.click(screen.getAllByRole('button', { name: /crear|nuevo/i })[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Simuladores y quizzes del administrador', () => {
    const { baseElement } = renderizar(<MaestroQuizzes conSimuladores />);
    expect(screen.getByRole('tab', { name: 'Simuladores' })).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Simuladores y quizzes conectados del administrador: lista, editor y diálogos', async () => {
    usuario.current = { ...PROFESOR, id: 'a1', role: 'admin' };
    const { baseElement } = renderizar(<EvaluacionesCurso />);
    await userEvent.click(await screen.findByRole('button', { name: 'Abrir Simulador' }));
    await screen.findByText('Suma.');
    expect(coloresFijos(baseElement)).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: /Agregar pregunta/ }));
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: /Editar datos/ }));
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: /Volver a la lista/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Nueva evaluación/ }));
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Pagos del administrador con el diálogo de revisión', async () => {
    const { baseElement } = renderizar(<BandejaPagos />);
    await userEvent.click(await screen.findByRole('button', { name: 'Revisar' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Pagos del alumno con el formulario y sus comprobantes', async () => {
    const { baseElement } = renderizar(<PagosConectado />);
    await screen.findByRole('heading', { name: 'Tus comprobantes' });
    expect(coloresFijos(baseElement)).toEqual([]);
  });

  test('Cursos del administrador con sus diálogos', async () => {
    const { baseElement } = renderizar(<CatalogoConectado />);
    await screen.findByRole('heading', { name: /Curso/, level: 3 });
    expect(coloresFijos(baseElement)).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Agregar grupo a Curso' }));
    expect(coloresFijos(baseElement)).toEqual([]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Archivar módulo Módulo' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(coloresFijos(baseElement)).toEqual([]);
  });
});
