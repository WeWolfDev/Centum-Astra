// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '../../context/ThemeContext';
import { TEMA_STORAGE_KEY } from '../../lib/tema';
import BotonTema from './BotonTema';

function renderizar() {
  return render(
    <ThemeProvider>
      <BotonTema />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(cleanup);

describe('BotonTema', () => {
  test('sin elección previa empieza en claro', () => {
    renderizar();
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  test('cambia a modo oscuro y recuerda la elección', async () => {
    renderizar();
    await userEvent.click(screen.getByRole('button', { name: 'Activar modo oscuro' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(TEMA_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('button', { name: 'Activar modo claro' })).toBeInTheDocument();
  });

  test('vuelve a modo claro', async () => {
    localStorage.setItem(TEMA_STORAGE_KEY, 'dark');
    renderizar();
    await userEvent.click(screen.getByRole('button', { name: 'Activar modo claro' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(TEMA_STORAGE_KEY)).toBe('light');
  });

  test('sin elección previa no guarda nada hasta que el usuario cambia', () => {
    renderizar();
    expect(localStorage.getItem(TEMA_STORAGE_KEY)).toBeNull();
  });
});
