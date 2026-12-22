/** @param {string} nombre */
const tema = nombre => `rgb(var(--c-${nombre}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    screens: {
      xs: '480px',
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
    },
    extend: {
      // Colores del tema: leen las variables de src/index.css para cambiar
      // con data-theme. `white` es la tinta del tema (blanco en oscuro, navy en claro).
      colors: {
        white: tema('ink'),
        space: {
          void:  tema('void'),
          deep:  tema('deep'),
          navy:  tema('navy'),
          mid:   tema('mid'),
          light: tema('light'),
        },
        gold: {
          dim:    tema('gold-dim'),
          muted:  tema('gold-muted'),
          bright: tema('gold-bright'),
          glow:   tema('gold-glow'),
          fill:   tema('gold-fill'),
        },
        'on-gold':    tema('on-gold'),
        'on-peligro': tema('on-peligro'),
        peligro:     tema('peligro'),
        exito:       tema('exito'),
        advertencia: tema('advertencia'),
        info:        tema('info'),
        violeta:     tema('violeta'),
        clinico:     tema('clinico'),
      },
      fontFamily: {
        display:  ['"Bricolage Grotesque"', 'sans-serif'],
        body:     ['"Plus Jakarta Sans"', 'sans-serif'],
        wordmark: ['"EB Garamond"', 'serif'],
      },
    },
  },
  plugins: [],
}
