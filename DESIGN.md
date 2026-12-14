# Diseño de Mi Caja

Tokens de la interfaz. La fuente de verdad es `src/app/globals.css`. Los colores de
marca viven en la escala `--blue-*`. El verde queda solo para el éxito.

## Color

El ancla es el azul que ya se usaba, un azul casi negro:

`lab(2.47659% -1.11372 -3.59764)` → `#030a11`

En OKLCH ese color cae en el tono **240** (L ≈ 14%, C ≈ 0.02). Los pasos 50 a 900
comparten ese tono. El **950 no se aproxima**: es el `lab()` de arriba.

El croma sube hacia el medio de la escala para que los pasos claros se lean como
azul y no como gris. El 400 no se usa para texto chico ni para bordes sobre fondo
claro: contra `--blue-50` queda en 2.46:1.

| Token | Valor | Hex aprox. | Uso |
|---|---|---|---|
| `--blue-50` | `oklch(97.5% 0.012 240)` | `#f0f8fe` | Lienzo, texto sobre el azul 950 |
| `--blue-100` | `oklch(94.5% 0.024 240)` | `#dfeffc` | Fondo suave, hover del botón claro |
| `--blue-200` | `oklch(89% 0.042 240)` | `#c3dff4` | Botón primario en oscuro, texto de apoyo sobre 950 |
| `--blue-300` | `oklch(80% 0.062 240)` | `#9ac4e2` | Texto secundario de la barra, acento sobre tinta, enlace en oscuro |
| `--blue-400` | `oklch(70% 0.085 240)` | `#6ca6ce` | Rellenos y gráficos. No para texto chico sobre claro |
| `--blue-500` | `oklch(60% 0.1 240)` | `#4188b6` | Serie de gráfico |
| `--blue-600` | `oklch(51% 0.095 240)` | `#296c97` | Anillo de foco en claro |
| `--blue-700` | `oklch(42% 0.08 240)` | `#1b5274` | Enlaces e info en claro, serie principal de gráfico |
| `--blue-800` | `oklch(32% 0.058 240)` | `#12364d` | Hover del botón oscuro, ítem activo de la barra |
| `--blue-900` | `oklch(22% 0.038 240)` | `#081d2a` | Tarjetas en oscuro, bloques sobre la barra |
| `--blue-950` | `lab(2.47659% -1.11372 -3.59764)` | `#030a11` | Marca: botón primario en claro, barra, tinta, texto de marca |

### Semánticos

No forman parte de la marca.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--success` / `--success-soft` | `oklch(44% 0.09 155)` / `oklch(95% 0.026 153)` | `oklch(77% 0.1 150)` / `oklch(32% 0.05 154)` | Cuadre a favor, estado entregado o pagado |
| `--danger` y suaves | `oklch(52% 0.135 31)` | `oklch(78% 0.105 39)` | Faltante, retiro personal, error |
| `--pending` y suaves | `oklch(48% 0.092 75)` | `oklch(81% 0.1 82)` | Por confirmar, obligaciones |
| `--mark` / `--mark-soft` | `oklch(42% 0.14 300)` / `oklch(96% 0.02 300)` | `oklch(78% 0.09 300)` / `oklch(32% 0.05 300)` | Transferencia, para no confundirla con el éxito |

### Alias de interfaz

| Token | Claro | Oscuro |
|---|---|---|
| `--background` | `--blue-50` | `--blue-950` |
| `--foreground` | `--blue-950` | `--blue-50` |
| `--card`, `--popover` | blanco | `--blue-900` |
| `--primary` | `--blue-950` | `--blue-200` |
| `--primary-hover` | `--blue-800` | `--blue-100` |
| `--primary-foreground` | `--blue-50` | `--blue-950` |
| `--muted-foreground` | `oklch(45% 0.03 240)` | `oklch(78% 0.03 240)` |
| `--link`, `--info` | `--blue-700` | `--blue-300` |
| `--border`, `--input` | `oklch(65% 0.028 240)` | `oklch(52% 0.05 240)` |
| `--ring` | `--blue-600` | `--blue-300` |
| `--sidebar` | `--blue-950` | `--blue-950` |
| `--ink-surface` | `--blue-950` | `--blue-950` |
| `--ink-accent` | `--blue-300` | `--blue-300` |

En oscuro el botón no puede ser el 950: el fondo ya es ese color. El botón pasa
al 200, con texto 950. La barra y la tarjeta de saldo siguen en el 950.

## Contraste verificado

WCAG AA: 4.5:1 texto normal, 3:1 texto grande y componentes. Medido con la
luminancia relativa de sRGB a partir de estos mismos valores.

| Par | Ratio | Umbral |
|---|---|---|
| Texto 950 sobre azul 50 | 18.55:1 | 4.5 |
| Texto 950 sobre blanco | 19.90:1 | 4.5 |
| Texto secundario sobre azul 50 | 6.89:1 | 4.5 |
| Texto secundario sobre blanco | 7.40:1 | 4.5 |
| Enlace 700 sobre azul 50 | 7.80:1 | 4.5 |
| Enlace 700 sobre blanco | 8.36:1 | 4.5 |
| Texto 50 sobre botón 950 | 18.55:1 | 4.5 |
| Texto 50 sobre hover 800 | 11.74:1 | 4.5 |
| Texto 300 de la barra sobre 950 | 10.75:1 | 4.5 |
| Texto 50 sobre ítem activo 800 | 11.74:1 | 4.5 |
| Texto 200 del hero sobre 950 | 14.40:1 | 4.5 |
| Borde sobre azul 50 | 3.00:1 | 3 |
| Borde sobre blanco | 3.22:1 | 3 |
| Foco 600 sobre azul 50 | 5.28:1 | 3 |
| Foco 600 sobre 950 | 3.51:1 | 3 |
| Info 700 sobre acento 100 | 7.15:1 | 4.5 |
| Éxito sobre su fondo suave | 6.48:1 | 4.5 |
| Peligro sobre su fondo suave | 5.30:1 | 4.5 |
| Pendiente sobre su fondo suave | 6.03:1 | 4.5 |
| Marca violeta sobre su fondo suave | 8.00:1 | 4.5 |
| Oscuro: texto 50 sobre 950 | 18.55:1 | 4.5 |
| Oscuro: texto 50 sobre tarjeta 900 | 16.08:1 | 4.5 |
| Oscuro: secundario sobre 950 / 900 | 9.99:1 / 8.67:1 | 4.5 |
| Oscuro: enlace 300 sobre 950 / 900 | 10.75:1 / 9.33:1 | 4.5 |
| Oscuro: texto 950 sobre botón 200 | 14.40:1 | 4.5 |
| Oscuro: borde sobre 950 / 900 | 3.65:1 / 3.16:1 | 3 |
| Oscuro: foco 300 sobre 950 / 900 | 10.75:1 / 9.33:1 | 3 |
| Oscuro: éxito, peligro, pendiente y violeta sobre su suave | 6.23 a 7.26:1 | 4.5 |

El estado deshabilitado baja la opacidad a la mitad. WCAG no le exige el mismo
ratio al control inactivo.

## Tipografía

Antes había dos familias de pantalla: **DM Sans** para texto y **Manrope** para
títulos. En la rama principal, todo era **Inter**.

Quedaron dos:

| Rol | Familia | Dónde |
|---|---|---|
| Títulos | [Fraunces](https://fonts.google.com/specimen/Fraunces) | `--font-heading`. Títulos, marca y cifras grandes |
| Texto y UI | [Source Sans 3](https://fonts.google.com/specimen/Source+Sans+3) | `--font-sans`. Formularios, tablas, botones |
| Código | Pila del sistema (`ui-monospace`) | Solo el código de Telegram. No es una tercera fuente web |

Fraunces da el tono de un letrero de tienda sin perder la lectura de un número
grande. Source Sans 3 se queda quieta en tablas y formularios, que es donde se
pasa el día. Precios y cantidades usan `tabular-nums` (cifras de ancho fijo).

### Escala

| Paso | Tamaño | Interlineado | Uso |
|---|---|---|---|
| xs | 0.75rem | 1rem | Etiquetas, ayuda, pie |
| sm | 0.875rem | 1.25rem | Tablas, botones, texto de apoyo |
| base | 1rem | 1.5rem | Párrafos |
| lg | 1.125rem | 1.75rem | Introducciones |
| xl | 1.25rem | 1.75rem | Subtítulos de tarjeta |
| 2xl | 1.5rem | 2rem | Títulos de grupo |
| 3xl | 1.875rem | 2.25rem | Título de página en el teléfono |
| 4xl | 2.25rem | 2.5rem | Título de página en escritorio |
| 5xl | 3rem | 1.15 | — |
| 6xl | 3.75rem | 1.1 | Título de la portada en escritorio |

La barra y algunas celdas todavía usan 13px en el rótulo del ítem, heredado de
la maqueta. El piso de la escala, para etiquetas nuevas, es `xs` (12px).

## Espaciado

Base de 4px, la escala de Tailwind (`1` = 0.25rem).

| Uso | Valor |
|---|---|
| Hueco mínimo entre icono y texto | 8px (`gap-2`) |
| Relleno de tarjeta | 20px (`p-5`) |
| Relleno de página | 16px en teléfono, 40px en escritorio |
| Alto mínimo de un control tocable en la portada y en la barra | 44px (`min-h-11`) |

## Radios

`--radius` es `0.625rem` (10px).

| Token | Cálculo | Uso |
|---|---|---|
| `sm` | × 0.6 | Controles chicos |
| `md` | × 0.8 | |
| `lg` | × 1 | Botones, campos |
| `xl` | × 1.4 | Tarjetas |
| `2xl` | × 1.8 | Marca, portada |
| `3xl`, `4xl` | × 2.2, × 2.6 | Reservados |

## Sombras

Sombras cortas, teñidas con la tinta `#030a11`, no con negro puro.

| Uso | Valor |
|---|---|
| Tarjeta | `shadow-sm` |
| Botón flotante | `shadow-lg` |
| Vista de la portada | `0 24px 60px rgb(3 10 17 / 0.35)` |

## Estados de componentes

| Estado | Cómo se ve |
|---|---|
| Reposo | Botón primario en `--primary`. Campo con borde `--input` (3:1 contra el lienzo) |
| Hover | `--primary-hover`. En claro es el 800, para que el botón oscuro deje ver el azul |
| Foco | Borde `--ring` y anillo del mismo color. Enlaces y `<summary>` llevan un contorno sólido de 2px |
| Activo | El ítem de la barra usa `--sidebar-accent` (azul 800) con texto `--blue-50` |
| Deshabilitado | Opacidad 50%, sin puntero |
| Inválido | Borde y anillo `--destructive` |
| Éxito / alerta / error | Fondos suaves `--success-soft`, `--pending-soft`, `--danger-soft` con su texto. No usan la escala de marca |

La barra lateral es el azul 950 en claro y en oscuro. El área de trabajo cambia:
papel azul 50 de día, 950 de noche, con tarjetas 900.
