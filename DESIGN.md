---
version: 1
name: Centum Astra
description: Plataforma de preparación para el EXANI-II. Marca de navy profundo y dorado plano, con modo oscuro ("Espacio") y modo claro ("Marfil, azul y oro"). Títulos en Bricolage Grotesque, cuerpo en Plus Jakarta Sans y logotipo en Orbitron. Superficies sólidas, sin vidrio ni degradados dorados en texto.

modes:
  dark: Espacio (predeterminado). Landing, inicio de sesión y páginas públicas siempre usan este modo.
  light: Marfil, azul y oro. Solo dentro de la plataforma (alumnos, profesores y administradores).

colors:
  dark:
    canvas: "#030a1a"
    canvas-raised: "#04091f"
    surface: "#0c1d45"
    surface-subtle: "rgba(255,255,255,0.05)"
    hairline: "rgba(255,255,255,0.10)"
    border-input: "rgba(255,255,255,0.20)"
    ink: "#ffffff"
    ink-secondary: "#cbd5e1"
    ink-mute: "rgba(255,255,255,0.60)"
    gold: "#f5c842"
    gold-soft: "rgba(245,200,66,0.10)"
    danger: "#f87171"
    success: "#34d399"
    warning: "#fbbf24"
    info: "#93c5fd"
  light:
    canvas: "#faf8f3"
    canvas-raised: "#f4f1e8"
    surface: "#ffffff"
    surface-subtle: "rgba(12,29,69,0.04)"
    hairline: "rgba(12,29,69,0.22)"
    border-input: "#8c8470"
    ink: "#0c1d45"
    ink-secondary: "#3b4766"
    ink-mute: "rgba(12,29,69,0.68)"
    gold: "#1d4ed8"
    gold-soft: "rgba(29,78,216,0.10)"
    danger: "#b91c1c"
    success: "#065f46"
    warning: "#92400e"
    info: "#1d4ed8"
  subjects:
    turquesa: { dark: "#5eead4", light: "#115e59" }
    morado:   { dark: "#d8b4fe", light: "#7e22ce" }
    verde:    { dark: "#6ee7b7", light: "#065f46" }
    cian:     { dark: "#67e8f9", light: "#155e75" }
    clinico:  { dark: "#1de9b6", light: "#115e59" }
  both:
    gold-fill: "#f5c842"
    on-gold: "#030a1a"
    block: "#0c1d45"
    on-block: "#ffffff"
    on-block-secondary: "#cbd5e1"

typography:
  display-xl: { fontFamily: "Bricolage Grotesque", fontSize: 40px, fontWeight: 800, lineHeight: 1.05, letterSpacing: -0.02em }
  display-lg: { fontFamily: "Bricolage Grotesque", fontSize: 28px, fontWeight: 700, lineHeight: 1.15, letterSpacing: -0.01em }
  heading:    { fontFamily: "Bricolage Grotesque", fontSize: 18px, fontWeight: 700, lineHeight: 1.3 }
  stat:       { fontFamily: "Bricolage Grotesque", fontSize: 56px, fontWeight: 800, lineHeight: 1, letterSpacing: -0.03em, fontFeature: tnum }
  body:       { fontFamily: "Plus Jakarta Sans", fontSize: 15px, fontWeight: 400, lineHeight: 1.6 }
  body-sm:    { fontFamily: "Plus Jakarta Sans", fontSize: 13px, fontWeight: 500, lineHeight: 1.5 }
  label:      { fontFamily: "Plus Jakarta Sans", fontSize: 12px, fontWeight: 600, lineHeight: 1.4, letterSpacing: 0.06em, textTransform: uppercase }
  wordmark:   { fontFamily: "Orbitron", fontSize: 12px, fontWeight: 700, letterSpacing: 0.12em }

rounded: { sm: 8px, md: 10px, lg: 12px, xl: 16px, pill: 999px }
spacing: { 1: 4px, 2: 8px, 3: 12px, 4: 16px, 6: 24px, 8: 32px, 10: 40px, 12: 48px }
---

## Overview

Centum Astra prepara a aspirantes a carreras de salud para el EXANI-II. La interfaz tiene que transmitir **método y confianza**, no entretenimiento: superficies sólidas, jerarquía clara y un solo acento de marca, el **dorado**.

La marca vive en dos modos:

- **Espacio (oscuro):** fondo navy casi negro, texto blanco y dorado `#f5c842`. Es el modo original y el único de la landing y las páginas públicas.
- **Marfil, azul y oro (claro):** fondo blanco cálido, texto navy, acento de texto **azul** `#1d4ed8` y dorado solo como relleno. Lo pidió el cliente el 2026-11-08 (#58) y aplica solo dentro de la plataforma. El inicio de sesión y la landing son públicos y siempre van en oscuro.

El **bloque de firma** (simulador EXANI-II y cifras principales) es navy en oscuro y, en claro, una tarjeta blanca con contorno definido; la gráfica pasa a azul con puntos rellenos. Un bloque navy sobre marfil choca visualmente (revisión del 2026-11-09).

**Rasgos clave:**
- Un solo acento: dorado. Relleno `#f5c842` en botones; como texto, `{colors.<modo>.gold}`.
- Tres superficies por modo: `canvas`, `surface` y `surface-subtle`, más el bloque navy.
- Cifras grandes en Bricolage Grotesque con números tabulares.
- Sin vidrio (`backdrop-filter`), sin estrellas de adorno y sin degradados dorados en texto ni en botones (ver `mockups/HANDOFF.md`).
- La estrella significa una sola cosa: un quiz o simulador terminado (#57). Va en relleno `gold-fill` con contorno `gold-muted` (componente `Estrella`) y no se usa como decoración en ningún otro lugar.

## Colors

### Acento
- **Dorado de relleno** (`{colors.both.gold-fill}` — `#f5c842`): botón primario, indicador de navegación activa, punto final de gráficas. Siempre con texto `{colors.both.on-gold}` (12.5:1).
- **Acento de texto** (`{colors.<modo>.gold}`): dorado `#f5c842` en oscuro (12:1 sobre `#030a1a`) y **azul `#1d4ed8` en claro** (6.3:1 sobre `#faf8f3`). Para cifras, enlaces destacados, iconos y bordes activos. Un dorado con contraste AA sobre blanco se ve café, por eso en claro el acento es azul.
- **Acento suave** (`{colors.<modo>.gold-soft}`): fondo de insignias y del ítem activo: dorado al 10 % en oscuro y azul al 10 % en claro.

### Superficies
| Rol | Oscuro | Claro | Uso |
|---|---|---|---|
| `canvas` | `#030a1a` | `#faf8f3` | Fondo de página |
| `canvas-raised` | `#04091f` | `#f4f1e8` | Sidebar y header |
| `surface` | `#0c1d45` | `#ffffff` | Tarjetas, modales, inputs |
| `surface-subtle` | blanco 5 % | navy 4 % | Filas, chips, botón secundario |
| `block` | `#0c1d45` | `#ffffff` con contorno | Bloque de firma (simulador, cifra principal) |

### Texto
| Rol | Oscuro | Claro | Contraste mínimo |
|---|---|---|---|
| `ink` | `#ffffff` | `#0c1d45` | 15.5:1 |
| `ink-secondary` | `#cbd5e1` | `#3b4766` | 8.7:1 |
| `ink-mute` | blanco 60 % | navy 68 % (`text-white/60`) | 4.5:1 |

`ink-mute` es el texto más tenue permitido. Nada por debajo de eso, ni siquiera en pies de página.

En claro, cada estado y materia también se lee como texto de una `Pastilla` (su fondo es el mismo color al 10 %) con al menos 4.5:1. `src/lib/contraste.test.js` lo comprueba con los valores de `src/index.css`.

### Estados
| Estado | Oscuro | Claro |
|---|---|---|
| Error | `#f87171` | `#b91c1c` (6.1:1) |
| Éxito | `#34d399` | `#065f46` (7.7:1) |
| Aviso | `#fbbf24` | `#92400e` (7.1:1) |
| Información | `#93c5fd` | `#1d4ed8` (6.3:1) |

Los estados siempre llevan icono o texto además del color (RNF-U-20).

### Materias y área médica
Los colores por materia van **solo en etiquetas de texto** (`Pastilla`), nunca en miniaturas ni fondos grandes.

| Token | Oscuro | Claro (contraste sobre blanco) |
|---|---|---|
| `materia-turquesa` | `#5eead4` | `#115e59` (7.6:1) |
| `materia-morado` | `#d8b4fe` | `#7e22ce` (7.0:1) |
| `materia-verde` | `#6ee7b7` | `#065f46` (7.7:1) |
| `materia-cian` | `#67e8f9` | `#155e75` (7.3:1) |
| `clinico` (Pre-medicina) | `#1de9b6` | `#115e59` (7.6:1) |

En el área médica, `clinico-tinta` es el texto (`#e0faf6` / `#042f2e`) y `clinico-fondo` el panel (`#041e1b` / `#f0fdfa`).

### Implementación
Los colores viven como variables CSS en `src/index.css` (`--c-*`, canales RGB) y Tailwind las lee. `white` en Tailwind es la tinta del tema, así que `text-white/70` se adapta solo. **Nunca escribas colores hex o `rgba()` en `style={{}}`**: usa clases de Tailwind o `rgb(var(--c-…))`. En gráficas SVG o Recharts, lee los colores del tema con el hook de colores, no con hex.

## Typography

- **Bricolage Grotesque** (600, 700, 800): títulos y cifras.
- **Plus Jakarta Sans** (400–700): todo el cuerpo y los controles.
- **Orbitron**: solo el logotipo "CENTUM ASTRA".

Reglas:
- Las cifras (puntajes, aciertos, porcentajes) usan `font-variant-numeric: tabular-nums`.
- Mínimo 13 px para texto de interfaz y 12 px solo para etiquetas en mayúsculas.
- Títulos con tracking negativo; etiquetas en mayúsculas con tracking positivo.

## Layout

- Contenedor de página: 40 px × 48 px en escritorio, 20 px × 16 px en móvil (`.rediseno-page`).
- Espaciado en múltiplos de 4 px; separación entre secciones de 32 a 48 px.
- Sidebar de 240 px en escritorio, cajón en móvil.

## Elevation & Depth

- **Oscuro:** la profundidad sale del contraste entre `canvas` y `surface`. Sombras negras suaves solo en modales y menús.
- **Claro:** tarjetas blancas sobre marfil con **contorno navy al 22 %** (`--contorno`, `--borde-superficie`) y sombra `0 1px 2px rgba(12,29,69,0.06), 0 4px 16px rgba(12,29,69,0.06)`. Los bordes sutiles del oscuro se refuerzan en claro: `border-white/10` y los bordes inline usan `--borde-k` (×2.4). Nunca sombras negras intensas.
- El halo de fondo es una sola capa radial arriba: navy en oscuro y dorado al 14 % en claro.

## Shapes

`rounded.md` (10 px) para botones e inputs, `rounded.xl` (16 px) para tarjetas y bloques, `rounded.pill` para insignias y chips. Las fotos de materia usan 16 px.

## Components

### Botones
- **Primario:** relleno `gold-fill`, texto `on-gold`, 44 px de alto, radio 10 px. Un primario por zona.
- **Secundario:** `surface-subtle` con borde `hairline`, texto `ink`.
- **Fantasma:** sin fondo; texto `ink-secondary` y `ink` al pasar el cursor.
- **Peligro:** relleno `danger` con texto `on-peligro` (oscuro en modo oscuro, blanco en claro).
- Foco: anillo de 2 px en `gold` con separación de 2 px (≥ 3:1 en ambos modos).

### Tarjetas
- `surface` con borde `hairline` y radio 16 px. En claro, con la sombra suave.
- El **bloque de firma** lleva la clase `.bloque`: navy en oscuro, tarjeta blanca con contorno en claro.
- **Fotos de materia** (`TarjetaArea`, `SelectorAreas`): en oscuro, foto con velo navy y texto encima; en claro, **foto limpia sin velo** y el nombre en una franja blanca debajo.

### Inputs
- Fondo `surface`, borde `border-input` (≥ 3:1 sobre el fondo), placeholder `ink-mute`, etiqueta `ink-secondary`.
- Al enfocar, el borde pasa a `gold`.

### Navegación
- Sidebar en `canvas-raised`. Ítem activo con fondo `gold-soft`, texto `ink` y una barra dorada de 2 px a la izquierda.
- Header en `canvas-raised` al 72 % con borde inferior `hairline`. Ahí vive el botón de modo claro u oscuro.

### Gráficas
- Línea y puntos en `gold` (dorado en oscuro, azul en claro). Área bajo la línea en `gold` del 28 % al 2 %.
- Ejes y etiquetas en `ink-mute`. Dentro del bloque navy usan los valores del modo oscuro.

## Do's and Don'ts

### Do
- Usa los roles (`ink`, `surface`, `gold`…) y deja que el tema decida el valor.
- Revisa cada pantalla en ambos modos antes de abrir el PR.
- Usa el bloque navy para lo más importante de la pantalla: una cifra o una acción.
- Acompaña el color con icono o texto en cualquier estado.

### Don't
- No uses dorado como texto en modo claro: `#f5c842` da 1.6:1 y los dorados oscuros se ven café. En claro el dorado es solo relleno.
- No pongas degradados dorados en titulares ni cifras (`text-gradient-gold`, `bg-clip-text`).
- No escribas `#ffffff`, `#030a1a` ni `rgba(255,255,255,…)` en estilos inline: en modo claro quedan blanco sobre blanco o navy sobre navy.
- No uses texto con menos de 60 % de opacidad en oscuro, ni más claro que `ink-mute` en claro.
- No agregues colores de acento nuevos. Los colores por materia van solo en etiquetas de texto.
- No apliques el modo claro a la landing, al inicio de sesión ni a las páginas públicas (`useModoOscuroForzado`).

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
