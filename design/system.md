# Sistema de diseño — Mi Caja

Capturado de `src/app/globals.css` y `src/app/layout.tsx`. Solo valores presentes en esas
fuentes; nada inventado. Los tokens de tema se definen dos veces: `:root` (claro) y `.dark`.

## Escala de marca

Todo el azul comparte el tono OKLCH 240. El 950 es el color de marca sin redondear.
Fuente: `src/app/globals.css`.

| Token | Valor |
| --- | --- |
| `--blue-50` | `oklch(97.5% 0.012 240)` |
| `--blue-100` | `oklch(94.5% 0.024 240)` |
| `--blue-200` | `oklch(89% 0.042 240)` |
| `--blue-300` | `oklch(80% 0.062 240)` |
| `--blue-400` | `oklch(70% 0.085 240)` |
| `--blue-500` | `oklch(60% 0.1 240)` |
| `--blue-600` | `oklch(51% 0.095 240)` |
| `--blue-700` | `oklch(42% 0.08 240)` |
| `--blue-800` | `oklch(32% 0.058 240)` |
| `--blue-900` | `oklch(22% 0.038 240)` |
| `--blue-950` | `lab(2.47659% -1.11372 -3.59764)` |

## Superficies y texto (claro)

Fuente: `src/app/globals.css`, bloque `:root`.

| Token | Valor | Uso |
| --- | --- | --- |
| `--background` | `var(--blue-50)` | Fondo de la aplicación |
| `--foreground` | `var(--blue-950)` | Texto principal |
| `--card` | `oklch(100% 0 0)` | Tarjetas |
| `--popover` | `oklch(100% 0 0)` | Popover, menús |
| `--primary` | `var(--blue-950)` | Botón principal |
| `--primary-hover` | `var(--blue-800)` | Botón principal, hover |
| `--primary-foreground` | `var(--blue-50)` | Texto sobre el principal |
| `--secondary` | `var(--blue-100)` | Botón secundario |
| `--muted` | `var(--blue-100)` | Fondo apagado |
| `--muted-foreground` | `oklch(45% 0.03 240)` | Texto secundario |
| `--accent` | `var(--blue-100)` | Hover de fila, acento suave |
| `--border` | `oklch(88% 0.012 240)` | Línea que delimita, sin subrayar |
| `--input` | `oklch(80% 0.022 240)` | Borde de campo: más peso que una línea |
| `--ring` | `var(--blue-600)` | Anillo de foco |
| `--link` | `var(--blue-700)` | Enlaces |
| `--radius` | `0.625rem` | Radio base |

## Superficies y texto (oscuro)

Fuente: `src/app/globals.css`, bloque `.dark`.

| Token | Valor |
| --- | --- |
| `--background` | `var(--blue-950)` |
| `--foreground` | `var(--blue-50)` |
| `--card` | `var(--blue-900)` |
| `--primary` | `var(--blue-200)` |
| `--primary-foreground` | `var(--blue-950)` |
| `--muted-foreground` | `oklch(78% 0.03 240)` |
| `--border` | `oklch(34% 0.02 240)` |
| `--input` | `oklch(44% 0.028 240)` |
| `--ring` | `var(--blue-300)` |
| `--link` | `var(--blue-300)` |

## Colores semánticos

`--success` es un teal (tono 180), no un verde: el verde saturado peleaba con el azul de
marca. Fuente: `src/app/globals.css`.

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--success` | `oklch(42% 0.055 180)` | `oklch(72% 0.055 180)` | Cuadró, al día, entregado |
| `--success-soft` | `oklch(95.5% 0.02 180)` | `oklch(30% 0.034 182)` | Fondo del anterior |
| `--danger` | `oklch(52% 0.135 31)` | `oklch(78% 0.105 39)` | Falta plata, error |
| `--danger-soft` | `oklch(96.7% 0.021 49)` | `oklch(30% 0.041 35)` | Fondo del anterior |
| `--danger-border` | `oklch(87% 0.055 46)` | `oklch(43% 0.074 35)` | Borde del anterior |
| `--pending` | `oklch(48% 0.092 75)` | `oklch(81% 0.1 82)` | Obligaciones, avisos |
| `--pending-soft` | `oklch(96.7% 0.042 88)` | `oklch(31% 0.038 82)` | Fondo del anterior |
| `--pending-border` | `oklch(88% 0.07 87)` | `oklch(45% 0.052 82)` | Borde del anterior |
| `--mark` | `oklch(42% 0.14 300)` | `oklch(78% 0.09 300)` | Transferencia |
| `--mark-soft` | `oklch(96% 0.02 300)` | `oklch(32% 0.05 300)` | Fondo del anterior |

## Superficies especiales

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--ink-surface` | `var(--blue-950)` | `var(--blue-950)` | Marca: el logo «M.» en login y registro |
| `--ink-text` | `var(--blue-50)` | `var(--blue-50)` | Texto sobre la marca |
| `--ink-accent` | `var(--blue-300)` | `var(--blue-300)` | El punto del logo |
| `--hero-surface` | `var(--blue-100)` | `var(--blue-950)` | Cuadro del total disponible |
| `--hero-text` | `var(--blue-950)` | `var(--blue-50)` | Texto del cuadro |
| `--hero-muted` | `oklch(44% 0.035 245)` | `var(--blue-300)` | Rótulos del cuadro |
| `--sidebar` | `var(--background)` | `var(--blue-950)` | Menú lateral |
| `--sidebar-muted` | `oklch(46% 0.028 250)` | `var(--blue-300)` | Ítems inactivos |
| `--sidebar-accent` | `var(--blue-200)` | `var(--blue-800)` | Ítem activo |

## Paleta cuaderno (landing pública)

La portada `/bienvenida` no usa el tema azul: corre una paleta propia de papel,
escrita a mano en `src/app/bienvenida/page.tsx` (no son tokens). Es deliberado — la
landing imita la hoja de caja que la aplicación reemplaza — y es el único lugar del
proyecto con `scheme-light` forzado, sin modo oscuro.

| Color | Valor | Uso | Veces |
| --- | --- | --- | --- |
| Escritorio | `#e7e0d4` | Fondo de la página y de la cabecera pegajosa | 24 usos de línea junto a `#d9d0c2` |
| Hoja | `#f3efe6` | La hoja de papel: `<article>` central y texto sobre tinta | 4 |
| Tinta | `#1c1915` | Texto, botón principal, línea de cierre | 21 |
| Tinta hover | `#2c261f` | Hover del botón principal | 2 |
| Renglón | `#d9d0c2` | Línea bajo cada fila y cada módulo | 24 |
| Borde de hoja | `#cfc6b6` | Contorno de la hoja y de la cabecera | 2 |
| Lápiz | `#6d6458` | Rótulos en versalita, nota al pie | 4 |
| Sello | `#7a4b12` | «Sin confirmar»: el único acento de color | 3 |

Sombra de la hoja: `0 18px 50px rgba(60,42,20,0.12)` — proyecta el papel sobre el
escritorio y es la única sombra con color del proyecto.

Recursos de la metáfora ya presentes: la hoja sobre el escritorio, los renglones como
borde inferior de fila, los rótulos en versalita con `tracking-[0.14em]`, el sello
rotado `-rotate-2` con borde de 1.5px, los titulares en Newsreader y la tabla «Ejemplo»
con cifras tabulares.

## Tipografía

Fuente: `src/app/layout.tsx` y `src/app/globals.css`.

| Token | Valor | Uso |
| --- | --- | --- |
| `--font-sans` | `var(--font-ui), sans-serif` | Interfaz. `--font-ui` es **Inter** |
| `--font-heading` | `var(--font-display), serif` | Títulos. `--font-display` es **Newsreader** |
| `--font-numeric` | `var(--font-ui), ui-sans-serif, system-ui, sans-serif` | Cifras: misma Inter |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` | Código |

Las cifras llevan `font-variant-numeric: tabular-nums lining-nums` y
`font-feature-settings: "tnum" 1, "zero" 1, "cv01" 1`. El `body` lleva
`letter-spacing: -0.011em`.

Escala: `--text-xs` 0.75rem/1rem · `--text-sm` 0.875rem/1.25rem · `--text-base` 1rem/1.5rem ·
`--text-lg` 1.125rem/1.75rem · `--text-xl` 1.25rem/1.75rem · `--text-2xl` 1.5rem/2rem ·
`--text-3xl` 1.875rem/2.25rem · `--text-4xl` 2.25rem/2.5rem · `--text-5xl` 3rem/1.15 ·
`--text-6xl` 3.75rem/1.1.

## Radios

Derivados de `--radius: 0.625rem`. Fuente: `src/app/globals.css`.

| Token | Valor |
| --- | --- |
| `--radius-sm` | `calc(var(--radius) * 0.6)` |
| `--radius-md` | `calc(var(--radius) * 0.8)` |
| `--radius-lg` | `var(--radius)` |
| `--radius-xl` | `calc(var(--radius) * 1.4)` |
| `--radius-2xl` | `calc(var(--radius) * 1.8)` |
| `--radius-3xl` | `calc(var(--radius) * 2.2)` |
| `--radius-4xl` | `calc(var(--radius) * 2.6)` |

## Sombras

Las fuentes no declaran tokens de sombra propios. El popover usa
`shadow-md` de Tailwind más `ring-1 ring-foreground/10`
(`src/components/ui/popover.tsx`). No hay escala de sombra en `globals.css`.

## Movimiento

Dentro de la aplicación, el popover usa `duration-100` de Tailwind con las animaciones de
`tw-animate-css` (`data-open:animate-in`, `data-closed:animate-out`, `fade-in-0`,
`zoom-in-95`, `slide-in-from-*`).

Las pantallas de cuaderno tienen sus propios tokens y dos gestos, declarados en
`src/app/globals.css`:

| Token | Valor | Uso |
| --- | --- | --- |
| `--duracion-hoja` | `420ms` | La hoja que se posa al cargar |
| `--curva-hoja` | `cubic-bezier(0.2, 0.7, 0.3, 1)` | Desacelera al final, como algo que se apoya |

| Clase | Gesto |
| --- | --- |
| `.hoja-se-posa` | La hoja aparece desde 10px abajo al cargar. Una vez. |
| `.hoja-se-posa-2` | Retrasa 90ms la segunda hoja, para que no caigan en bloque. |
| `.renglon-se-escribe` | Marca un renglón para que se revele al entrar en vista. |
| `.renglon-oculto` / `.renglon-visible` | Las pone y las saca `RevelarAlDesplazar`, nunca el marcado. |
| `.tinta-girando` | Círculo de carga en el botón que está enviando. |

Reglas que cumplen, y que cualquier movimiento nuevo tiene que cumplir:

- **El contenido nunca arranca invisible.** El HTML llega con todo a la vista y
  `RevelarAlDesplazar` (`src/components/revelar.tsx`) oculta solo lo que comprueba que está
  fuera de la pantalla. Si el JavaScript no corre o falta `IntersectionObserver`, la página
  se lee completa. Se descartó `animation-timeline: view()` (CSS puro, sin JS) porque hoy
  solo anda en Chrome y Edge: en Safari y Firefox no se vería ningún movimiento.
- **Nada desaparece delante del usuario**: lo que ya está en pantalla al cargar no se
  oculta ni se anima. El reveal corre una sola vez por renglón.
- **`prefers-reduced-motion: reduce` quita el viaje, no el estado.** Las animaciones viven
  dentro de `@media (prefers-reduced-motion: no-preference)`; con movimiento reducido el
  contenido aparece en su estado final, con la misma información y el mismo orden.
- **El movimiento nunca es la única señal.** El botón que envía cambia su texto además de
  mostrar el círculo.
- Solo se animan `opacity` y `transform`, nunca propiedades de layout.

## Reglas de componentes

- **Foco**: `:where(a, summary):focus-visible` usa `outline: 2px solid var(--ring)` con
  `outline-offset: 2px` (`src/app/globals.css`). El resto hereda `outline-ring/50`.
- **Altura mínima táctil**: los controles de la aplicación usan `min-h-11` (44px).
- **Botón principal**: fondo `--primary`, texto `--primary-foreground`, alto `h-11` en
  formularios.
- **Campo**: borde `--input`, radio `--radius-md`.
- **Badge de estado**: fondo tenue más texto del color fuerte del mismo tono; los tonos
  `alerta` y `peligro` agregan borde (`src/components/status-badge.tsx`).
- **Textos**: español neutro, con usted. Sin voseo (`AGENTS.md`).
