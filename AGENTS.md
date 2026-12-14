# Mi Caja — notas para agentes

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Convenciones del proyecto

- **Next.js 16**: usar `proxy.ts` (NO `middleware.ts`). Función `proxy` exportada. APIs async (`await params`, `await searchParams`).
- **Tailwind 4** con preset **shadcn nova** (Base UI, no Radix). Button NO tiene `asChild` — usar `buttonVariants({ variant: "default" })` con `<Link>` o `render`.
- **NextAuth v5** (Auth.js beta). Config en `src/auth.ts`, route handler en `src/app/api/auth/[...nextauth]/route.ts`, server actions importan `signIn`/`signOut` de `@/auth`.
- **Prisma 6** (no 7/8). Client singleton en `src/lib/db.ts`. Enums: `Role`, `PagadoCon`, `SaleDe`.
- **Fechas siempre en UTC** (`src/lib/dates.ts`) para evitar saltos por zona horaria. Los seriales del Excel se convierten con `excelSerialToDate(serial)`.
- **Server actions** en `src/server/actions/<entidad>.ts`. Exportan funciones `useActionState`-friendly que devuelven `{ ok?: true, error?: string }`.
- **Páginas autenticadas** viven en `src/app/(app)/` con sidebar y theme provider.
- **RBAC**: rutas `/retiros`, `/pedidos`, `/proveedores`, `/usuarios`, `/configuracion` son solo ADMIN. El proxy redirige a `/forbidden` si el cajero intenta entrar. `/registro` es público (alta de tienda).
- **Multi-tenant**: todo registro operativo lleva `tiendaId`. Toda consulta a Prisma filtra por `tiendaId` (sacalo del `where` y el dato se fuga entre tiendas).
- **Textos de la interfaz**: español neutro, con **usted**. Sin voseo (`sacá`, `tocá`, `vos`, `mandame`). Ejemplo: "Tome la foto, complete lo que falte y toque Cargar. Nada entra a la caja hasta que usted lo confirme."

## Comandos frecuentes

```bash
pnpm dev            # dev server (Turbopack, puerto 3000)
pnpm build          # build de producción
pnpm test           # tests Vitest (paridad con el Excel)
pnpm db:seed        # ejecuta prisma/seed.ts
pnpm db:studio      # Prisma Studio
pnpm db:reset       # drop + recreate + seed
pnpm db:backup      # backup de los datos a prisma/backups/ (CSV por tabla)
pnpm db:migrate     # aplica las migraciones pendientes (prisma migrate deploy)
pnpm lint           # ESLint
```

**En producción (Vercel + Neon) las migraciones son un paso aparte del
build.** `postinstall` genera el cliente Prisma, pero la tabla nueva en la
base no aparece hasta que se corre `prisma migrate deploy`. Con la URL
pooled de Neon eso falla (PgBouncer no soporta las migraciones), por eso
`prisma.config.ts` usa `DIRECT_URL` (conexión directa) cuando está definida
y `DATABASE_URL` si no. El Build Command de Vercel debería ser
`prisma migrate deploy && next build`.

**Después de una migración que agrega o cambia un modelo, hay que
reiniciar el dev server.** El cliente Prisma generado se carga en memoria
al arrancar: si el server sigue vivo con el cliente viejo, la propiedad
nueva del modelo no existe y sale
`TypeError: Cannot read properties of undefined (reading 'findMany')`.

## Backups de la base de datos

**SIEMPRE hacer backup antes de cualquier wipe o migrate destructivo.** Los datos son reales y representan el trabajo del usuario.

### Hacer backup

```bash
# Backup en CSV (recomendado, preserva tipos de datos)
./scripts/backup.sh

# Backup en JSON (vía Prisma)
pnpm exec tsx prisma/backup.ts
```

Los archivos se guardan en `prisma/backups/backup-<timestamp>/` con un archivo `.csv` por tabla. El directorio está en `.gitignore` porque los datos son reales y no deben commitearse.

### Restaurar backup

```bash
# Restaurar una tabla específica
psql "$DATABASE_URL" -c "\COPY public.\"<tabla>\" FROM 'prisma/backups/backup-<timestamp>/<tabla>.csv' WITH (FORMAT CSV, HEADER TRUE)"
```

### Time Travel de Neon (último recurso)

Si la DB está vacía o los datos están corruptos, usar el Time Travel de Neon desde la consola web:
- https://console.neon.tech → proyecto → rama `main` → Time Travel
- Seleccionar un punto anterior al wipe (Neon guarda hasta **6 horas** en el plan gratuito)
- Después de restaurar, correr backup inmediatamente

## Datos del seed

El seed **no** replica el Excel: genera datos sintéticos deterministas
(`prisma/seed-data.ts`) para los últimos 12 meses. Misma semilla → mismos
números. Flags: `--meses=6`, `--semilla=42`, `--mantener`, `--forzar`.

- Tienda `Tienda Demo` (`tienda-demo`).
- 5 usuarios: `admin@ejemplo.com` / `admin123` (ADMIN), `cajero@ejemplo.com` /
  `cajero123` (CAJERO), `cajero2@`, `cajero3@` (CAJERO), `supervisor@ejemplo.com` (ADMIN).
- 29 proveedores (el último queda inactivo para probar el filtro), ~2.000 gastos,
  ~170 retiros, ~210 días con Transferencia, ~265 cierres, 18 pedidos (nota).

## Paridad con el Excel

`tests/calc.test.ts` (32 tests) reproduce los totales del Excel
`Control_Caja_Septiembre_2026.xlsx` (el `.xlsx` no está en el repo: es el
archivo original que la app reemplaza; la fixture vive en el test) con las
hojas transaccionales como única fuente de verdad: total gastos **$2.750.878**,
retiros efectivo $900.000 · Transferencia $300.000, transferencia recibido
$898.200, punto más bajo del efectivo $210.000 (Miércoles 02/09), descuadre
del Jueves 17/09 **−$93.777**.

Los totales hardcodeados de la hoja "Balance general" del Excel no coinciden:
eran manuales y arrastraban inconsistencias.

## Filtros y agrupación por mes

Las páginas con listas (`/gastos`, `/retiros`, `/transferencia`, `/cierre`)
comparten el mismo patrón de filtros vía URL, server-side:

- **`?mes=YYYY-MM`**: atajo a un mes completo. Si está presente, manda
  sobre `desde`/`hasta`. Si se setea el mes, se borran `desde`/`hasta`.
- **`?desde=YYYY-MM-DD&hasta=YYYY-MM-DD`**: rango manual.
- **Filtros específicos**: cada página acepta sus propios keys (ver abajo).

**Componentes compartidos:**
- `src/components/filtros/month-selector.tsx`: dropdown cliente que
  navega automáticamente al cambiar de mes, preservando otros params.
- `src/components/filtros/filtros-bar.tsx`: `<form method="GET">` con
  datepickers `desde`/`hasta` y slot `children` para filtros específicos.
  Layout responsive: desktop horizontal, mobile wrap.
- `src/components/filtros/multi-select.tsx`: Popover + checkboxes + badges.
  Reemplaza el `<select multiple>` nativo, que es feo y no respeta el
  design system. Emite `<input type="hidden" name=>` por valor para que
  el form GET los recoja como multi-value form fields.
- `src/lib/search-params.ts`: `parseFiltrosComunes()` y `filtrosToQuery()`
  — toda la resolución mes > rango > default vive aquí.

**Páginas y sus filtros específicos:**

| Página | Filtros extra (URL key → UI) |
|---|---|
| `/gastos` | `proveedores` (multi-select), `pagadoCon` (multi), `q` (texto en proveedor/nota), `agrupar=1` (activa agrupación por mes). Ver `gastos-filtros-extra.tsx`. |
| `/retiros` | `tipo` (multi), `saleDe` (multi), `q` (texto en concepto/nota), `agrupar=1`. Ver `retiros-filtros-extra.tsx`. |
| `/transferencia` | Sin filtros extra. Solo mes + fechas (un renglón por día). |
| `/cierre` | Sin filtros extra. Solo mes + fechas (es una serie computada). |
| `/deudas` | `estado` (pendientes / pagadas / todas). No usa el filtro de mes: es un control de deuda, no un flujo de caja. |

**Agrupación por mes:**
Cuando `?agrupar=1` está activo, las páginas `/gastos` y `/retiros`
muestran bloques por mes (con `<section>` + subtotal) en lugar de la
lista plana. La page calcula los grupos a partir del campo `fecha`;
cada grupo se renderiza con su propio `<ResponsiveTable>` (un patrón
aprovechado sin tocar el componente compartido).

**Patrón de filtros específicos por página (controlado):**
Los slots children del FiltrosBar (e.g. `gastos-filtros-extra.tsx`,
`retiros-filtros-extra.tsx`) son **controlados**: exponen callbacks
`onXChange` en vez de estado interno. La view del cliente mantiene
un único `estadoFiltros` (sincronizado con la URL efectiva vía ref)
y propaga los cambios. Esto evita loops de re-render y mantiene
coherencia entre los inputs nativos y el submit del form.

**Patrón de page nueva con filtros:**
1. Importar `parseFiltrosComunes` y leerlo en la page (server component).
2. Pasar a la view: `desde`, `hasta`, `mes`, filtros específicos efectivos.
3. Renderizar `<MonthSelector>` arriba y `<FiltrosBar>` debajo.
4. Si la página tiene filtros específicos propios, pasarlos como
   `children` del `<FiltrosBar>`. El form los recoge por nombre.
5. Si la página agrega agrupación por mes: calcular grupos y renderizar
   un bloque por mes.

**Importante:** los inputs nativos del slot usan `name=` para mantener
la convención del form GET. Los multi-select emiten una clave repetida
(ej. `?proveedores=id1&proveedores=id2`), y la page la parsea con
`parseMultiParam()` (tolerante a `string` y `string[]`).

## Motor de cálculo

`src/lib/calc.ts` es la fuente de verdad para todos los totales mostrados. NO
calcular totales en las páginas — siempre pasar por las funciones del módulo.
Todas las columnas "computadas" (efectivo acumulado, Transferencia acumulado, total
gastos del día, entrada estimada, descuadre) salen de
`computeCierreDiario`/`serieCierres`/`balanceGeneral`.

## Cierre diario (`/cierre`)

Reglas que no viven en `src/lib/calc.ts` sino en `src/lib/cierre.ts` (helpers
puros, con tests en `tests/cierre.test.ts`):

- **Caja de apertura por defecto**: la plata de la caja no se reinicia sola.
  Un día que todavía NO está cerrado propone como apertura la `cajaCierre` del
  último cierre anterior que el usuario llenó (`cajaAperturaPorDefecto`).
  - Es un **default editable**: se propone en el input de la tarjeta y el
    usuario lo confirma al guardar.
  - **No se persiste solo.** La fila que crea "Crear cierre" queda vacía; si
    se guardara el default sin contar la caja, el resumen del período
    mostraría una "entrada estimada" negativa.
  - Un cierre **vacío** (recién creado, `cajaCierre`/`efectivoGuardado` en 0 y
    sin conteo físico) no sirve de antecedente: todavía no dice cuánto había
    en caja. `cajaApertura` tampoco cuenta para esa definición.
- **Orden del listado**: las tarjetas se muestran del más nuevo al más viejo
  (`ordenarPorFechaDescendente`). Solo cambia la presentación: la serie que
  usan los cálculos sigue siendo ascendente, porque `ResumenPeriodo` usa
  `serie[serie.length - 1]` como último día.

## Deudas (`/deudas`)

Módulo nuevo, patrón para los que vengan. Es un **control**, no un flujo de
caja: **no toca el balance** (no crea gastos ni retiros ni movimientos).

Lo que registra es la plata que la **caja debe**: a una persona o a una
entidad (un banco, un socio). Ojo con el nombre: no es "plata prestada a
alguien", es "plata que hay que devolver".

- **Reglas puras** en `src/lib/deudas.ts` (tests en
  `tests/deudas.test.ts`): `validaDeuda`, `parseEstadoDeuda`,
  `filtraDeudas`, `totalesDeudas`, `ordenaDeudas`.
- **Modelo** `Deuda` en `prisma/schema.prisma`: `fecha`, `acreedor`
  (texto libre: una persona o una entidad, no es un `User`), `valor`,
  `nota`, `pagado`, `fechaPago`, `tiendaId` y `userId` (quién la registró).
- **Solo ADMIN**: la ruta va en `ADMIN_ONLY_PREFIXES` de `src/proxy.ts` y
  las actions de `src/server/actions/deudas.ts` vuelven a pedir
  `requireAdmin()`.
- **Aislamiento**: se lee y se escribe con el `tiendaId` de la sesión; antes
  de mutar se comprueba que la deuda es de esa tienda.
- **Pago de todo o nada**: marcar pagada guarda `fechaPago`; volver a
  pendiente la borra. No hay pagos parciales (por ahora).
- **Orden de la lista**: las pendientes primero y, dentro de cada grupo, de
  la más reciente a la más vieja (`ordenaDeudas`).
- **Vencimiento opcional**: `fechaVencimiento` es nullable. Una deuda sin
  vencimiento no genera avisos; una con vencimiento avisa en la campanita
  cuando está vencida o faltan 3 días o menos. El vencimiento puede estar en
  el pasado (una deuda vencida es justamente la que hay que avisar), pero no
  antes de la fecha en que se contrajo la deuda.
- La URL vieja `/prestamos` redirige a `/deudas` (`redirects()` en
  `next.config.ts`).

## Ingesta por foto (`/ingesta`) y bot de Telegram

Cargue asistido por IA. La regla que manda sobre todo lo demás: **una foto
nunca escribe un registro real**. Produce un `IngestaBorrador` con sus
`IngestaLinea`, y los `Gasto`/`Retiro`/`TransferenciaDia` se crean recién al
confirmar.

- **Capas**:
  - `src/lib/ingesta.ts`: reglas puras (parseo de valores COP y fechas,
    mapeo a los enums, generación de preguntas, `faltantesDeLinea`,
    `validaConfirmacion`). Testeado en `tests/ingesta.test.ts`.
  - `src/lib/vision/`: seam del proveedor (`LectorDeFotos`, prompt,
    adaptador Grok por `fetch`, sin SDK). `lectorActivo()` es el único
    punto de entrada; nadie importa el adaptador directo.
  - `src/server/ingesta-core.ts`: núcleo **sin sesión HTTP**, usado por las
    server actions y por el webhook. Acá vive la transacción de
    confirmación (todo o nada).
  - `src/server/actions/ingesta.ts`: capa delgada con `requireValidUser()` +
    `requireTiendaId()`.
  - `src/app/api/telegram/route.ts`: webhook. Está **excluido del matcher de
    `src/proxy.ts`** (no tiene cookie de sesión) y se autentica con el header
    `x-telegram-bot-api-secret-token` contra `TELEGRAM_WEBHOOK_SECRET`.
    Siempre responde 200: un error haría que Telegram reintente el update y
    la foto se leería dos veces.
- **Nunca inventar**: si el modelo no leyó un dato, el campo queda `null` y
  se agrega una pregunta. La única suposición permitida es
  `pagadoCon = CAJA` en gastos, y genera pregunta igual.
- **La imagen no se persiste** (decisión del usuario): se usa en memoria.
- **Vinculación**: `TelegramVinculo` con código de un solo uso de 6
  caracteres, 15 minutos de vigencia, generado en `/configuracion`. Sin
  vínculo activo el bot no acepta fotos.
- **Aislamiento**: todo filtra por `tiendaId`; el webhook saca la tienda del
  vínculo del chat, nunca del update.
- Variables: `GROK_API_KEY`, `GROK_MODEL` (opcional, default `grok-4.6`), `GROK_REASONING_EFFORT` (opcional, default `low`),
  `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`.

## Centro de avisos (campanita)

La campanita de la barra superior muestra lo que la tienda tiene pendiente.
La regla que manda: **los avisos no se guardan**. Se derivan de los datos
vigentes en cada consulta, así que un aviso desaparece solo cuando el hecho
deja de ser cierto (se cierra la caja, se confirma el borrador, se paga la
deuda). Nadie tiene que borrarlos y no hay trabajo de fondo que los genere.

- **Capas**:
  - `src/lib/avisos.ts`: reglas puras (clave estable por hecho, filtro por
    rol, ventana de vencimiento, orden, conteo). Tests en `tests/avisos.test.ts`.
  - `src/server/avisos.ts`: `avisosDeTienda(tiendaId, userId, role, diaCorte)`
    arma la lista consultando Prisma. Único punto que decide qué se ve.
  - `src/components/campanita.tsx`: solo presentación. Recibe los avisos ya
    filtrados; no decide qué puede ver cada rol.
  - `src/server/actions/avisos.ts`: `marcarAvisosLeidos(claves)`.
- **Lo único que persiste es la lectura**: modelo `AvisoLeido`, con
  `@@unique([userId, clave])`. La `clave` es determinista por hecho
  (`TIPO:id`); si cambiara entre consultas, un aviso leído volvería a
  aparecer como nuevo.
- **RBAC**: el cajero recibe solo los borradores sin confirmar. El resto son
  datos de páginas que `ADMIN_ONLY_PREFIXES` ya le prohíbe abrir; mostrárselos
  en la campanita sería filtrarlos por la puerta de atrás. El filtro corre en
  el servidor, antes de serializar.
- **Aislamiento**: todo filtra por el `tiendaId` de la sesión, y
  `marcarAvisosLeidos` lo saca de la sesión, nunca de sus argumentos.
- **Qué avisa**: caja sin cerrar o descuadrada (`detalleAlertaCierre`),
  borradores de foto sin confirmar, y deudas vencidas o por vencer.

## Próximas fases

- **Pendiente**: export a Excel/CSV, PWA instalable + offline, API REST + JWT
  (ver `docs/fase-mobile-flutter.md`), reportes imprimibles, Transferencia API,
  auditoría de cambios, paginación real en `/gastos` y `/retiros`.
- **No existe** un importador `.xlsx` en el repo (el schema `ImportLog` se
  dropeó en la migración `20260924192844_drop_import_log`). Si se agrega, la
  ruta `/importar` debe ir en `ADMIN_ONLY_PREFIXES` de `src/proxy.ts`.
