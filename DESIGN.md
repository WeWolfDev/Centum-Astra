---
version: 1
name: Centum Astra
description: Plataforma de preparación para el EXANI-II. Marca con el navy y el dorado del logo. Modo principal claro ("Marfil") y segundo modo oscuro ("Navy"). Títulos en Bricolage Grotesque, cuerpo en Plus Jakarta Sans y logotipo en EB Garamond. Superficies sólidas, sin vidrio ni degradados dorados en texto.

modes:
  light: Marfil. Predeterminado en todo el sitio, también en la landing y el inicio de sesión.
  dark: Navy. Segundo modo; solo se usa si la persona lo elige con el botón de tema.

colors:
  light:
    canvas: "#faf8f3"
    canvas-raised: "#f3efe5"
    surface: "#ffffff"
    surface-subtle: "rgba(12,24,41,0.05)"
    hairline: "rgba(12,24,41,0.18)"
    border-input: "rgba(12,24,41,0.50)"
    ink: "#0c1829"
    ink-mute: "rgba(12,24,41,0.68)"
    accent: "#234a86"
    danger: "#b91c1c"
    success: "#065f46"
    warning: "#92400e"
    info: "#234a86"
  dark:
    canvas: "#0c1829"
    canvas-raised: "#08111f"
    surface: "#172840"
    surface-subtle: "rgba(255,255,255,0.05)"
    hairline: "rgba(255,255,255,0.12)"
    border-input: "rgba(255,255,255,0.50)"
    ink: "#ffffff"
    ink-mute: "rgba(255,255,255,0.60)"
    accent: "#d4b25e"
    danger: "#f88787"
    success: "#34d399"
    warning: "#fbbf24"
    info: "#93c5fd"
  subjects:
    turquesa: { dark: "#5eead4", light: "#115e59" }
    morado:   { dark: "#d8b4fe", light: "#7e22ce" }
    verde:    { dark: "#6ee7b7", light: "#065f46" }
    cian:     { dark: "#67e8f9", light: "#155e75" }
    clinico:  { dark: "#5eead4", light: "#115e59" }
  both:
    gold-fill: "#c9a44c"
    on-gold: "#0c1829"

typography:
  display-xl: { fontFamily: "Bricolage Grotesque", fontSize: 40px, fontWeight: 800, lineHeight: 1.05, letterSpacing: -0.02em }
  display-lg: { fontFamily: "Bricolage Grotesque", fontSize: 28px, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.01em }
  heading:    { fontFamily: "Bricolage Grotesque", fontSize: 18px, fontWeight: 700, lineHeight: 1.3 }
  stat:       { fontFamily: "Bricolage Grotesque", fontSize: 56px, fontWeight: 800, lineHeight: 1, letterSpacing: -0.03em, fontFeature: tnum }
  body:       { fontFamily: "Plus Jakarta Sans", fontSize: 15px, fontWeight: 400, lineHeight: 1.6 }
  body-sm:    { fontFamily: "Plus Jakarta Sans", fontSize: 13px, fontWeight: 500, lineHeight: 1.5 }
  label:      { fontFamily: "Plus Jakarta Sans", fontSize: 12px, fontWeight: 600, lineHeight: 1.4, letterSpacing: 0.06em, textTransform: uppercase }
  wordmark:   { fontFamily: "EB Garamond", fontSize: 16px, fontWeight: 500, lineHeight: 1.05, letterSpacing: 0.08em }

rounded: { sm: 8px, md: 10px, lg: 12px, xl: 16px, pill: 999px }
spacing: { 1: 4px, 2: 8px, 3: 12px, 4: 16px, 6: 24px, 8: 32px, 10: 40px, 12: 48px }
---

## Overview

Centum Astra prepara a aspirantes a carreras de salud para el EXANI-II. La interfaz tiene que transmitir **método y confianza**, no entretenimiento: superficies sólidas, jerarquía clara y los colores del logo.

La marca vive en dos modos:

- **Marfil (claro):** el principal. Fondo blanco cálido, texto navy, acento de texto azul y dorado solo como relleno.
- **Navy (oscuro):** el segundo. Fondo con el navy del logo, texto blanco y acento dorado.

El sitio empieza siempre en Marfil, sin seguir la preferencia del sistema. El botón de tema está en el menú público y en el encabezado de la plataforma, y la elección se recuerda. Decisión del 2026-12-21: antes la landing y el inicio de sesión iban siempre en oscuro.

**Rasgos clave:**
- El navy `#0c1829` y el dorado salen del logo (`public/logo-astra.jpeg`).
- El contraste viene de pocos bloques azules sobre marfil, no de oscurecer toda la página.
- Cifras grandes en Bricolage Grotesque con números tabulares.
- Sin vidrio (`backdrop-filter`), sin brillos ni halos, sin grano y sin degradados en texto ni en botones.
- La estrella significa una sola cosa: un quiz o simulador terminado (#57). Va en relleno `gold-fill` (componente `Estrella`) y no se usa como decoración en ningún otro lugar.
- La estrella la trae el ovni en los quizzes, sin tapar el resultado, y el cohete en los simuladores o al juntar 7 días de práctica. El resultado siempre se muestra primero. El cohete es la única animación a pantalla completa, se puede saltar y ninguna aparece con "reducir movimiento".
- El ovni, el cohete y la estrella son dibujos propios del mismo estilo: contorno grueso, sombra en dos tonos y los colores del logo.

## Marca

El componente `Marca` dibuja el cerebro del logo y el nombre en EB Garamond. El cerebro toma el color del modo: navy en claro y dorado en oscuro. El logo completo no se usa a tamaño de icono porque sus letras no se leen.

## Bloques de contraste

| Clase | Marfil | Navy | Uso |
|---|---|---|---|
| `.bloque` | Azul medio `#2f4f7c` | Tarjeta `#172840` | Dentro de la plataforma: simulador EXANI-II, resultado y racha |
| `.inverso` | Navy `#0c1829` | Marfil `#faf8f3` | Páginas públicas: pregunta del hero, precio y panel del inicio de sesión |

El azul medio lleva la mirada a cómo va el alumno sin pesar tanto como el navy en una pantalla de uso diario.

Los dos redefinen los tokens de adentro, así que el contenido usa las mismas clases de siempre. Máximo uno por zona de la pantalla.

## Colors

### Acento
- **Dorado de relleno** (`#c9a44c`): botón primario, indicador de navegación activa. Siempre con texto `on-gold` `#0c1829`.
- **Acento de texto** (`accent`, token `gold-bright`): azul `#234a86` en claro y dorado `#d4b25e` en oscuro. Para cifras, enlaces destacados, iconos y bordes activos. Un dorado con contraste AA sobre blanco se ve café, por eso en claro el acento es azul.

### Superficies y texto
Los valores de cada modo están en el encabezado de este archivo. `ink-mute` (`text-white/60`) es el texto más tenue permitido. Nada por debajo de eso, ni siquiera en pies de página.

`src/lib/contraste.test.js` comprueba, en los dos modos y con los valores de `src/index.css`, que el texto tenue y las `Pastilla` lleguen a 4.5:1 sobre cada fondo.

### Estados
Los estados (`danger`, `success`, `warning`, `info`) siempre llevan icono o texto además del color (RNF-U-20).

### Materias y área médica
Los colores por materia van **solo en etiquetas de texto** (`Pastilla`), nunca en miniaturas ni fondos grandes.

| Token | Oscuro | Claro (contraste sobre blanco) |
|---|---|---|
| `materia-turquesa` | `#5eead4` | `#115e59` (7.6:1) |
| `materia-morado` | `#d8b4fe` | `#7e22ce` (7.0:1) |
| `materia-verde` | `#6ee7b7` | `#065f46` (7.7:1) |
| `materia-cian` | `#67e8f9` | `#155e75` (7.3:1) |
| `clinico` (Pre-medicina) | `#5eead4` | `#115e59` (7.6:1) |

En el área médica, `clinico-tinta` es el texto (`#e0faf6` / `#042f2e`) y `clinico-fondo` el panel (`#0e2e34` / `#f0fdfa`).

### Implementación
Los colores viven como variables CSS en `src/index.css` (`--c-*`, canales RGB) y Tailwind las lee. `white` en Tailwind es la tinta del tema, así que `text-white/70` se adapta solo. **Nunca escribas colores hex o `rgba()` en `style={{}}`**: usa clases de Tailwind o `rgb(var(--c-…))`. En gráficas SVG o Recharts, lee los colores del tema con el hook de colores, no con hex.

## Typography

- **Bricolage Grotesque** (600, 700, 800): títulos y cifras.
- **Plus Jakarta Sans** (400–700): todo el cuerpo y los controles.
- **EB Garamond** (500): solo el logotipo "CENTUM ASTRA".

Reglas:
- Las cifras (puntajes, aciertos, porcentajes) usan `font-variant-numeric: tabular-nums`.
- Mínimo 13 px para texto de interfaz y 12 px solo para etiquetas en mayúsculas.
- Títulos con tracking negativo; etiquetas en mayúsculas con tracking positivo.

## Layout

- Contenedor de página: 40 px × 48 px en escritorio, 20 px × 16 px en móvil (`.rediseno-page`).
- Espaciado en múltiplos de 4 px; separación entre secciones de 32 a 48 px.
- Sidebar de 240 px en escritorio, cajón en móvil.

## Elevation & Depth

- La profundidad sale del contraste entre `canvas`, `surface` y los bloques, no de sombras. Solo los modales y menús llevan sombra.
- Las tarjetas llevan un contorno `hairline`. En claro los bordes sutiles se refuerzan: `border-white/10` y los bordes inline usan `--borde-k`.

## Shapes

`rounded.md` (10 px) para botones e inputs, `rounded.xl` (16 px) para tarjetas y bloques, `rounded.pill` para insignias y chips. Las fotos de materia usan 16 px.

## Components

### Botones
- **Primario:** relleno `gold-fill`, texto `on-gold`, 44 px de alto, radio 10 px. Un primario por zona.
- **Secundario:** `surface-subtle` con borde `hairline`, texto `ink`.
- **Fantasma:** sin fondo; texto `ink-secondary` y `ink` al pasar el cursor.
- **Peligro:** relleno `danger` con texto `on-peligro` (oscuro en modo oscuro, blanco en claro).
- Foco: anillo de 2 px en `accent` con separación de 2 px (≥ 3:1 en ambos modos).

### Tarjetas
- `surface` con borde `hairline` y radio 16 px (`.tarjeta`).
- **Fotos de materia** (`TarjetaArea`, `SelectorAreas`): en oscuro, foto con velo navy y texto encima; en claro, **foto limpia sin velo** y el nombre en una franja blanca debajo.

### Inputs
- Fondo `surface`, borde `border-input` (`border-white/50`), placeholder `ink-mute`, etiqueta `ink-secondary`.
- Al enfocar, el borde pasa a `accent`.

### Navegación
- Sidebar en `canvas-raised`. Ítem activo con fondo `surface-subtle`, texto `ink` y una barra dorada de 2 px a la izquierda.
- El menú del alumno termina con "Mis áreas". Cada área es una página con pestañas (Clases, Videos, Centum Notes, Quizzes), con una línea dorada de 3 px en la activa; en celular se deslizan. Al contestar un quiz solo queda el quiz.
- Header sólido en `canvas` con borde inferior `hairline`. Ahí vive el botón de modo claro u oscuro.
- El calendario es un panel de 340 px al lado de la página, nunca encima: al abrirlo, el contenido se acomoda. Se oculta con el botón de la barra superior, recuerda la elección y no aparece durante un quiz o simulador. En celular ocupa toda la pantalla.
- El calendario completo es una página: el mes en una `tarjeta` y al lado lo del día elegido. El simulador va en `bloque`, el quiz con contorno, y avisos y eventos en gris; todos llevan icono. En celular el mes usa puntos.

### Gráficas
- Línea y puntos en `accent` (dorado en oscuro y dentro de un bloque, azul en claro).
- Ejes y etiquetas en `ink-mute`. Dentro del bloque navy usan los valores del modo oscuro.

## Do's and Don'ts

### Do
- Usa los roles (`ink`, `surface`, `accent`…) y deja que el tema decida el valor.
- Revisa cada pantalla en ambos modos antes de abrir el PR.
- Usa un bloque de contraste para lo más importante de la pantalla: una cifra o una acción.
- Acompaña el color con icono o texto en cualquier estado.

### Don't
- No uses dorado como texto en modo claro: no llega a AA y los dorados oscuros se ven café. En claro el dorado es solo relleno.
- No pongas degradados dorados en titulares ni cifras (`bg-clip-text`).
- No escribas `#ffffff`, `#0c1829` ni `rgba(255,255,255,…)` en estilos inline: en modo claro quedan blanco sobre blanco o navy sobre navy.
- No uses texto con menos de 60 % de opacidad en oscuro, ni más claro que `ink-mute` en claro.
- No agregues colores de acento nuevos. Los colores por materia van solo en etiquetas de texto.
- No muestres en la landing testimonios, cifras o fotos que no sean reales de Centum.

## Responsive Behavior

| Nombre | Ancho | Cambios |
|---|---|---|
| Escritorio | ≥ 1024 px | Sidebar fija, cuadrículas de 3 a 5 columnas |
| Tableta | 768–1023 px | Sidebar en cajón, cuadrículas de 2 columnas |
| Móvil | < 768 px | Una columna, header con logo y menú, `stat` baja de 56 a 40 px |

Áreas táctiles de 44 × 44 px como mínimo y botones `<button>` o enlaces `<a>` reales.

## Iteration Guide

1. Lee este archivo y `mockups/HANDOFF.md` antes de tocar una pantalla.
2. Migra una pantalla a la vez: quita los colores inline y usa roles.
3. Verifica el contraste con los valores de las tablas; si agregas un color, calcula su contraste y anótalo aquí.
4. Revisa la pantalla en ambos modos y en 375 px y 1440 px.
5. Si una decisión de este archivo cambia, actualízalo en el mismo PR.
