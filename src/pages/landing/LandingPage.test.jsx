// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { testimonios } from '../../data/testimonios';

const contacto = vi.hoisted(() => ({ canal: null }));

vi.mock('../../config/contacto', async () => {
  const real = await vi.importActual('../../config/contacto');
  const config = () => (contacto.canal === 'whatsapp'
    ? { whatsapp: '5213312345678', correo: '' }
    : { whatsapp: '', correo: '' });
  return {
    ...real,
    canalDeRegistro: () => real.canalDeRegistro(config()),
    enlaceRegistro: (form) => real.enlaceRegistro(form, config()),
  };
});

const { default: LandingPage } = await import('./LandingPage');
const { ThemeProvider } = await import('../../context/ThemeContext');

beforeAll(() => {
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  contacto.canal = null;
});

function renderizar() {
  return render(<ThemeProvider><LandingPage onLoginClick={() => {}} /></ThemeProvider>);
}

async function llenarFormulario() {
  await userEvent.type(screen.getByLabelText('Nombre(s)'), 'María');
  await userEvent.type(screen.getByLabelText('Apellidos'), 'López');
  await userEvent.type(screen.getByLabelText('Celular'), '5512345678');
  await userEvent.selectOptions(screen.getByLabelText('Estado donde vives'), 'Jalisco');
  await userEvent.type(screen.getByLabelText('Correo electrónico'), 'maria@correo.com');
}

describe('LandingPage', () => {
  test('muestra los testimonios autorizados y enlaza a ellos', () => {
    renderizar();
    const tarjetas = within(screen.getByRole('list', { name: 'Testimonios' })).getAllByRole('listitem');
    expect(tarjetas).toHaveLength(testimonios.length);
    expect(screen.getByRole('link', { name: /quienes ya se prepararon/i })).toHaveAttribute('href', '#testimonios');
  });

  test('los testimonios llevan carrera y universidad, y no dan puntajes', () => {
    for (const t of testimonios) {
      expect(t).toMatchObject({ nombre: expect.any(String), carrera: expect.any(String), universidad: expect.any(String), texto: expect.any(String) });
      expect(JSON.stringify(t)).not.toMatch(/puntos|puntaje|\b1,?\d{3}\b/i);
    }
  });

  test('no muestra cifras promocionales sin verificar', () => {
    renderizar();
    expect(screen.queryByText(/^ejemplo$/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/tasa de aprobación/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/alumnos admitidos/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/1,200/)).not.toBeInTheDocument();
  });

  test('la pregunta de práctica explica cada respuesta y marca la correcta', async () => {
    renderizar();
    await userEvent.click(screen.getByRole('button', { name: /4,500/ }));
    expect(screen.getByRole('button', { name: /4,500/ })).toHaveTextContent('Revisa');
    expect(screen.getByText(/latidos de una sola hora/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /36,000/ }));
    expect(screen.getByRole('button', { name: /36,000/ })).toHaveTextContent('Correcta');
    expect(screen.getByRole('button', { name: /36,000/ })).toHaveClass('text-on-gold');
    expect(screen.getByRole('button', { name: /36,000/ })).not.toHaveClass('text-white');
    expect(screen.getByRole('button', { name: /4,500/ })).toHaveAttribute('aria-pressed', 'false');
  });

  test('sin canal de contacto, el registro queda deshabilitado y lo dice', () => {
    renderizar();
    expect(screen.getByRole('button', { name: /enviar mis datos/i })).toBeDisabled();
    expect(screen.getByText('El registro en línea todavía no está disponible.')).toBeInTheDocument();
  });

  test('con WhatsApp, abre el chat con los datos y no dice que ya se recibió', async () => {
    contacto.canal = 'whatsapp';
    const abrir = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderizar();

    await llenarFormulario();
    await userEvent.click(screen.getByRole('button', { name: 'Enviar mis datos por WhatsApp' }));

    expect(abrir).toHaveBeenCalledTimes(1);
    const [url, destino] = abrir.mock.calls[0];
    expect(url).toMatch(/^https:\/\/wa\.me\/5213312345678\?text=/);
    expect(decodeURIComponent(url)).toContain('Nombre: María López');
    expect(destino).toBe('_blank');
    expect(screen.getByRole('heading', { name: 'Ya casi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Si no se abrió, toca aquí' })).toHaveAttribute('href', url);
    expect(screen.queryByText(/solicitud recibida/i)).not.toBeInTheDocument();
  });

  test('el botón de iniciar sesión del menú tiene una versión corta para el celular', () => {
    renderizar();
    const boton = within(screen.getByRole('navigation')).getByRole('button', { name: 'Iniciar sesión' });
    expect(boton).toHaveTextContent('Entrar');
  });

  test('el precio es el registrado con el cliente, sin promesas que no se acordaron', () => {
    renderizar();
    expect(screen.getByText('$4,500')).toBeInTheDocument();
    expect(screen.getAllByText(/inscripción de \$500 incluida/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/pago único|sin mensualidades/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/garantía|te devolvemos/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/6 meses/i)).not.toBeInTheDocument();
  });

  test('el pie de página muestra el año actual', () => {
    vi.spyOn(Date.prototype, 'getFullYear').mockReturnValue(2027);
    renderizar();
    expect(screen.getByText(/© 2027 Centum Astra/)).toBeInTheDocument();
  });
});
