// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const usuario = vi.hoisted(() => ({ current: null }));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: usuario.current, logout: vi.fn() }),
}));

const areas = vi.hoisted(() => ({ current: null }));
vi.mock('../../context/AreasContext', () => ({ useAreas: () => areas.current }));

const { default: Sidebar } = await import('./Sidebar');

const AREAS = [{ id: 'm1', title: 'Pensamiento matemático', curso: '' }, { id: 'm2', title: 'Pre-medicina', curso: '' }];
beforeEach(() => { areas.current = { areas: AREAS, cargando: false, error: '', recargar: vi.fn() }; });
afterEach(cleanup);

function menuDe(role, props = {}) {
  usuario.current = { name: 'Persona de Prueba', role, avatar: 'PP' };
  render(<Sidebar activeSection="dashboard" setActiveSection={() => {}} {...props} />);
  const nav = screen.getByRole('navigation', { name: 'Secciones' });
  return within(nav).getAllByRole('button').map((b) => b.textContent);
}

// Matriz de permisos aprobada: docs/RESPUESTAS_Y_PREGUNTAS_PENDIENTES_CLIENTE.md
describe('Sidebar: menú por rol', () => {
  test('el administrador ve cuentas, cursos, material, evaluaciones y pagos', () => {
    expect(menuDe('admin')).toEqual(['Cuentas', 'Cursos', 'Material', 'Simuladores y quizzes', 'Pagos']);
  });

  test('el profesor ve sus alumnos, material y solo quizzes (no crea simuladores)', () => {
    expect(menuDe('teacher')).toEqual(['Mis alumnos', 'Material', 'Quizzes']);
  });

  test('el alumno ve inicio, simuladores, pagos y sus áreas', () => {
    expect(menuDe('student')).toEqual(['Inicio', 'Simuladores', 'Pagos', 'Pensamiento matemático', 'Pre-medicina']);
  });

  test('un clic abre el área, y la actual se anuncia con aria-current, no solo con color', async () => {
    const setActiveSection = vi.fn();
    menuDe('student', { activeSection: 'area', activeModuleId: 'm2', setActiveSection });
    expect(screen.getByRole('button', { name: 'Pre-medicina' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
    await userEvent.click(screen.getByRole('button', { name: 'Pensamiento matemático' }));
    expect(setActiveSection).toHaveBeenCalledWith('area', 'm1');
  });

  test('con más de un curso dice de cuál es cada área; sin áreas o con error lo explica', async () => {
    areas.current = { ...areas.current, areas: [{ ...AREAS[0], curso: 'Curso de verano' }] };
    expect(menuDe('student')).toContain('Pensamiento matemáticoCurso de verano');
    cleanup();
    areas.current = { ...areas.current, areas: [] };
    menuDe('student');
    expect(screen.getByText('Tu grupo todavía no tiene áreas.')).toBeInTheDocument();
    cleanup();
    areas.current = { ...areas.current, error: 'x' };
    menuDe('student');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(areas.current.recargar).toHaveBeenCalled();
  });

  test('se navega con el teclado', async () => {
    const setActiveSection = vi.fn();
    menuDe('teacher', { setActiveSection });
    await userEvent.tab();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Material' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(setActiveSection).toHaveBeenCalledWith('modules');
  });

  test('en móvil el botón de cerrar tiene nombre accesible', async () => {
    const onClose = vi.fn();
    menuDe('student', { isMobile: true, isOpen: true, onClose });
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(onClose).toHaveBeenCalled();
  });
});
