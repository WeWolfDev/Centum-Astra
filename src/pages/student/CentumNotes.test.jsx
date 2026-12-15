// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fake = vi.hoisted(() => ({
  configurado: { current: true },
  listNotes: vi.fn(),
  openFile: vi.fn(),
}));

vi.mock('../../lib/supabaseClient', () => ({
  get isSupabaseConfigured() { return fake.configurado.current; },
  supabase: {},
}));
vi.mock('../../lib/materialService', async () => {
  const real = await vi.importActual('../../lib/materialService');
  return { ...real, listNotes: fake.listNotes, openFile: fake.openFile };
});

const { default: CentumNotes } = await import('./CentumNotes');

const nota = (id, titulo, area, extra = {}) => ({
  id, title: titulo, storagePath: `${id}/tarea.pdf`, fileName: 'tarea.pdf', fileSize: 20 * 1024 * 1024,
  publishedAt: '2026-12-15T18:00:00Z', sessionTitle: 'Clase 1', moduleId: area.id, moduleTitle: area.title, ...extra,
});
const MATE = { id: 'm1', title: 'Pensamiento matemático' };
const LECTORA = { id: 'm2', title: 'Comprensión lectora' };

beforeEach(() => {
  fake.configurado.current = true;
  fake.listNotes.mockReset();
  fake.openFile.mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CentumNotes', () => {
  test('agrupa las notas por área con su clase, tamaño y formato', async () => {
    fake.listNotes.mockResolvedValue([
      nota('n1', 'Tarea de fracciones', MATE),
      nota('n2', 'Tarea de lectura', LECTORA, { fileName: 'lectura.pptx', sessionTitle: 'Clase 3' }),
      nota('n3', 'Tarea de álgebra', MATE),
    ]);
    render(<CentumNotes />);
    const mate = await screen.findByRole('region', { name: 'Pensamiento matemático' });
    expect(within(mate).getAllByRole('listitem').map(li => li.textContent)).toEqual([
      expect.stringContaining('Tarea de fracciones'),
      expect.stringContaining('Tarea de álgebra'),
    ]);
    const lectora = screen.getByRole('region', { name: 'Comprensión lectora' });
    expect(within(lectora).getByText(/PPTX/)).toBeInTheDocument();
    expect(within(lectora).getByText(/Clase 3 · publicada el/)).toBeInTheDocument();
    expect(within(mate).getAllByText(/20\.0 MB/)).toHaveLength(2);
  });

  test('el alumno abre la nota y no puede descargarla', async () => {
    fake.listNotes.mockResolvedValue([nota('n1', 'Tarea de fracciones', MATE)]);
    fake.openFile.mockResolvedValue('https://firmada');
    const pestana = { location: { href: '' }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(pestana);
    const usuario = userEvent.setup();
    render(<CentumNotes />);
    await screen.findByText('Tarea de fracciones');
    expect(screen.queryByRole('button', { name: /Descargar/ })).not.toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: /Ver/ }));
    expect(fake.openFile).toHaveBeenCalledWith('n1');
    expect(pestana.location.href).toBe('https://firmada');
  });

  test('si no se puede abrir, avisa', async () => {
    fake.listNotes.mockResolvedValue([nota('n1', 'Tarea de fracciones', MATE)]);
    fake.openFile.mockRejectedValue(new Error('Este archivo ya no está disponible.'));
    vi.spyOn(window, 'open').mockReturnValue({ location: {}, close: vi.fn() });
    const usuario = userEvent.setup();
    render(<CentumNotes />);
    await usuario.click(await screen.findByRole('button', { name: /Ver/ }));
    expect(await screen.findByText('Este archivo ya no está disponible.')).toBeInTheDocument();
  });

  test('sin notas muestra un estado vacío', async () => {
    fake.listNotes.mockResolvedValue([]);
    render(<CentumNotes />);
    expect(await screen.findByText('Sin Centum Notes')).toBeInTheDocument();
  });

  test('si falla la carga ofrece reintentar', async () => {
    fake.listNotes.mockRejectedValueOnce(new Error('No pudimos cargar el material. Intenta de nuevo.'));
    fake.listNotes.mockResolvedValueOnce([nota('n1', 'Tarea de fracciones', MATE)]);
    const usuario = userEvent.setup();
    render(<CentumNotes />);
    await usuario.click(await screen.findByRole('button', { name: /Reintentar/ }));
    expect(await screen.findByText('Tarea de fracciones')).toBeInTheDocument();
  });

  test('en el modo de ejemplo explica que funciona con la cuenta', () => {
    fake.configurado.current = false;
    render(<CentumNotes />);
    expect(screen.getByText('Centum Notes funciona con tu cuenta de Centum')).toBeInTheDocument();
    expect(fake.listNotes).not.toHaveBeenCalled();
  });
});
