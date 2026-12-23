// @vitest-environment jsdom
// Un área con sus pestañas en el modo demo (#138). El contenido real de cada una
// se prueba en ClasesArea, VideosArea, NotasArea y SimuladoresAlumno.
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const sesion = vi.hoisted(() => ({ user: null }));
vi.mock('../../lib/supabaseClient', () => ({ isSupabaseConfigured: false, supabase: null }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => sesion }));

const { AreasProvider } = await import('../../context/AreasContext');
const { MaterialProvider } = await import('../../context/MaterialContext');
const { default: Area } = await import('./Area');

const abrir = props => render(<MaterialProvider><AreasProvider><Area {...props} /></AreasProvider></MaterialProvider>);
const pestana = name => screen.getByRole('tab', { name });

beforeEach(() => {
  window.localStorage.clear();
  sesion.user = { id: 4, email: 'ana@centum.mx', role: 'student' };
});
afterEach(cleanup);

describe('pantalla de un área', () => {
  test('reúne clases, videos, Centum Notes y quizzes de esa área', async () => {
    abrir({ areaId: 1 });
    expect(await screen.findByRole('heading', { name: 'Pensamiento Matemático', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map(t => t.textContent)).toEqual(['Clases', 'Videos', 'Centum Notes', 'Quizzes']);
    expect(pestana('Clases')).toHaveAttribute('aria-selected', 'true');

    await userEvent.click(pestana('Videos'));
    expect(screen.getByText('Álgebra Lineal: Matrices y Determinantes')).toBeInTheDocument();
    expect(screen.queryByText('Epidemiología y Salud Pública')).not.toBeInTheDocument();
    expect(screen.queryByText('1:45:30')).not.toBeInTheDocument(); // Drive no da la duración (#29)

    await userEvent.click(pestana('Quizzes'));
    expect(screen.getByRole('button', { name: /^Geometría analítica/ })).toBeInTheDocument();
    expect(screen.queryByText('Biología celular')).not.toBeInTheDocument();
  });

  test('las pestañas se recorren con las flechas', async () => {
    abrir({ areaId: 1 });
    await screen.findByRole('heading', { level: 1 });
    pestana('Clases').focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(pestana('Centum Notes')).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Centum Notes' })).toHaveTextContent('Sin Centum Notes');
    await userEvent.keyboard('{End}');
    expect(pestana('Quizzes')).toHaveAttribute('aria-selected', 'true');
  });

  test('una pestaña sin contenido lo dice', async () => {
    abrir({ areaId: 5, inicial: 'quizzes' });
    expect(await screen.findByText('Ciencias de la Salud aún no tiene quizzes publicados.')).toBeInTheDocument();
  });

  test('al contestar un quiz se quitan el título y las pestañas, y al salir regresan', async () => {
    abrir({ areaId: 1, inicial: 'quizzes' });
    await userEvent.click(await screen.findByRole('button', { name: /^Geometría analítica/ }));
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: /Salir/ }));
    expect(pestana('Quizzes')).toHaveAttribute('aria-selected', 'true');
  });

  test('un área a la que no tiene acceso no se muestra', async () => {
    abrir({ areaId: 99 });
    expect(await screen.findByText('Área no disponible')).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });
});
