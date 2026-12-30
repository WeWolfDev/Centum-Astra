// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, test } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import Testimonios from './Testimonios';
import { SeccionAreas, SeccionPadres, SeccionTestimonios } from './SeccionesHistoria';

afterEach(cleanup);

const ANDREA = { id: 1, nombre: 'Andrea M.', carrera: 'Medicina', texto: 'Practiqué todos los días.' };

describe('SeccionAreas', () => {
  test('separa lo que viene en todo el examen y muestra la descripción sin tocar nada', () => {
    render(<SeccionAreas />);
    expect(within(screen.getByRole('list', { name: 'En todo el examen' })).getAllByRole('listitem')).toHaveLength(3);
    expect(within(screen.getByRole('list', { name: 'Para carreras de la salud' })).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText(/Aritmética, álgebra/)).toBeVisible();
  });
});

describe('Testimonios', () => {
  test('sin testimonios reales, la sección no aparece', () => {
    const { container } = render(<SeccionTestimonios testimonios={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('con testimonios, muestra cada uno con su nombre y carrera', () => {
    render(<Testimonios testimonios={[ANDREA]} />);
    const tarjeta = within(screen.getByRole('list', { name: 'Testimonios' })).getByRole('listitem');
    expect(tarjeta).toHaveTextContent('Andrea M.');
    expect(tarjeta).toHaveTextContent('Medicina');
  });

  test('muestra el lugar de admisión solo si el testimonio lo trae', () => {
    render(<Testimonios testimonios={[ANDREA, { ...ANDREA, id: 2, logro: 'Lugar 8 de admisión' }]} />);
    const [sinLogro, conLogro] = within(screen.getByRole('list', { name: 'Testimonios' })).getAllByRole('listitem');
    expect(sinLogro).not.toHaveTextContent('Lugar');
    expect(conLogro).toHaveTextContent('Lugar 8 de admisión');
  });

  test('se recorre con botones, además de deslizar', () => {
    render(<Testimonios testimonios={[ANDREA]} />);
    expect(screen.getByRole('button', { name: 'Testimonio anterior' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Testimonio siguiente' })).toBeInTheDocument();
  });
});

describe('SeccionPadres', () => {
  test('dice que es 100 % en línea, con sus horarios, y manda a pedir informes en vez de dar el precio', () => {
    render(<SeccionPadres />);
    expect(screen.getByText(/100 % en línea/)).toBeInTheDocument();
    expect(screen.getByText(/martes y jueves, de 7:00 a 9:00 p\. m\./i)).toBeInTheDocument();
    expect(screen.getByText(/sábados, de 8:00 a\. m\. a 12:00 p\. m\./i)).toBeInTheDocument();
    expect(screen.queryByText(/\$4,500/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /pide informes/i })).toHaveAttribute('href', '#registro');
  });
});
