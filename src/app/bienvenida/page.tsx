import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Camera,
  HandCoins,
  Landmark,
  LayoutDashboard,
  ReceiptText,
  Send,
  Settings,
  StickyNote,
  Truck,
  Users,
  Wallet,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Mi Caja · La caja de su tienda, en orden",
  description:
    "Control de caja diaria para minimarkets: gastos, retiros, transferencia, cierre y cargue por foto. Usted confirma antes de que algo quede registrado.",
};

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold";

const MODULOS_DIA = [
  {
    icon: LayoutDashboard,
    titulo: "Balance",
    texto:
      "El resumen del periodo: efectivo guardado, gastos, lo que entró por transferencia y cómo se mueve la caja frente al periodo anterior.",
  },
  {
    icon: ReceiptText,
    titulo: "Gastos",
    texto:
      "Cada compra con fecha, proveedor, valor y de dónde salió: la caja del día, el efectivo o la transferencia. Se filtra, se agrupa por mes y se baja en CSV.",
  },
  {
    icon: ArrowUpRight,
    titulo: "Transferencia",
    texto:
      "Lo que le llega cada día, un renglón por fecha. Sirve para Nequi u otro medio, sin conectar un banco: usted anota lo recibido.",
  },
  {
    icon: Wallet,
    titulo: "Cierre diario",
    texto:
      "Cuenta la caja y el sistema arma el día: propone la apertura con el cierre anterior, muestra el descuadre y deja imprimir o descargar el corte.",
  },
  {
    icon: Camera,
    titulo: "Cargar por foto",
    texto:
      "Una foto de la factura o del recibo arma un borrador. Si falta un dato, pregunta. Nada entra a la caja hasta que usted toca Cargar.",
  },
  {
    icon: Send,
    titulo: "Telegram",
    texto:
      "El mismo cargue desde el chat. En Configuración se genera un código de un solo uso para vincular el bot. La foto no se guarda.",
  },
] as const;

const MODULOS_ADMIN = [
  {
    icon: HandCoins,
    titulo: "Retiros",
    texto:
      "Plata que sale de la tienda: arriendo, nómina, servicios, impuestos, préstamo o retiro personal. Sale del efectivo o de la transferencia. Solo el administrador.",
  },
  {
    icon: Landmark,
    titulo: "Deudas",
    texto:
      "Lo que la caja debe a una persona o a una entidad. Es un control aparte: no crea gastos ni mueve el balance. Se marca pagada completa o sigue pendiente.",
  },
  {
    icon: Truck,
    titulo: "Proveedores",
    texto:
      "El listado de quien le vende, para no escribir el nombre cada vez que carga un gasto.",
  },
  {
    icon: StickyNote,
    titulo: "Pedidos (nota)",
    texto:
      "Encargos de referencia, con proveedor, día y estado. No suman en el balance y no se pueden crear desde esta pantalla: es una nota para consultar.",
  },
  {
    icon: Users,
    titulo: "Usuarios",
    texto:
      "Administrador y cajero. El cajero carga gastos, transferencia y el cierre. No entra a retiros, deudas, proveedores, pedidos, usuarios ni configuración.",
  },
  {
    icon: Settings,
    titulo: "Configuración",
    texto:
      "El día de corte del periodo contable y el vínculo con Telegram. Cada tienda tiene el suyo.",
  },
] as const;

const PASOS = [
  {
    n: "01",
    titulo: "Cree la tienda",
    texto: "Registre el negocio y entre. Si ya tiene usuario, inicie sesión.",
  },
  {
    n: "02",
    titulo: "Anote el día",
    texto:
      "Gastos, lo que entró por transferencia y lo que apartó en efectivo. A mano o con una foto.",
  },
  {
    n: "03",
    titulo: "Cuente y cierre",
    texto:
      "Diga cuánto hay en la caja. Mi Caja le muestra si el día cuadra y deja el corte listo para imprimir.",
  },
  {
    n: "04",
    titulo: "Confirme el borrador",
    texto:
      "Si mandó una foto, revise lo leído. Solo entonces esos movimientos quedan en la caja.",
  },
] as const;

const PREGUNTAS = [
  {
    q: "¿Esto reemplaza el punto de venta o el inventario?",
    a: "No. Mi Caja no lleva productos, existencias ni las ventas de mostrador. Lleva la caja: lo que salió, lo que entró y si el día cuadra. Es el reemplazo de la hoja de control, no de la caja registradora.",
  },
  {
    q: "¿La foto guarda los gastos sola?",
    a: "No. La lectura queda en un borrador, con preguntas si falta un dato. Entra a la caja cuando usted lo confirma. La imagen no se guarda.",
  },
  {
    q: "¿Puedo tener cajeros?",
    a: "Sí. El administrador crea los usuarios. El cajero carga el día. Retiros, deudas, proveedores, pedidos, usuarios y la configuración quedan con el administrador.",
  },
  {
    q: "¿Sirve si tengo más de una tienda?",
    a: "Cada tienda tiene su propia cuenta. Lo de una no se mezcla con la otra. El alta es pública: usted crea la tienda y el primer administrador.",
  },
  {
    q: "¿Las deudas bajan el saldo de la caja?",
    a: "No. Una deuda anota plata que hay que devolver. El balance solo se mueve con gastos, retiros, transferencias y el cierre. No hay pagos parciales: se marca pagada o sigue pendiente.",
  },
  {
    q: "¿Puedo sacar los datos?",
    a: "Sí. Gastos, retiros, transferencia y el cierre se descargan en CSV. El cierre del día también se imprime.",
  },
] as const;

export default function BienvenidaPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <Marca />
            <span className="font-heading text-xl font-semibold tracking-tight">
              Mi Caja
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Secciones">
            <a href="#modulos" className={`${ENLACE} text-foreground`}>
              Qué incluye
            </a>
            <a href="#como-funciona" className={`${ENLACE} text-foreground`}>
              Cómo funciona
            </a>
            <a href="#preguntas" className={`${ENLACE} text-foreground`}>
              Preguntas
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={`${ENLACE} bg-primary text-primary-foreground hover:bg-primary-hover`}>
              Entrar
            </Link>
            <Link
              href="/registro"
              className={`${ENLACE} hidden border border-border bg-card hover:bg-accent sm:inline-flex`}
            >
              Crear tienda
            </Link>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto border-t border-border px-4 py-1 md:hidden" aria-label="Secciones">
          <a href="#modulos" className={`${ENLACE} shrink-0 text-sm text-foreground`}>
            Qué incluye
          </a>
          <a href="#como-funciona" className={`${ENLACE} shrink-0 text-sm text-foreground`}>
            Cómo funciona
          </a>
          <a href="#preguntas" className={`${ENLACE} shrink-0 text-sm text-foreground`}>
            Preguntas
          </a>
        </nav>
      </header>

      <main id="contenido">
        <section className="bg-blue-950 text-blue-50">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:px-8 md:py-20">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-blue-300 uppercase">
                Para la caja del minimarket
              </p>
              <h1 className="mt-4 max-w-xl font-heading text-4xl leading-[1.05] font-semibold tracking-tight md:text-6xl">
                Cuadre la caja del día sin volver al Excel.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-blue-200">
                Mi Caja anota los gastos, los retiros, lo que entra por
                transferencia y el cierre. Usted ve si el día cuadra, y nada
                queda registrado hasta que lo confirme.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/login"
                  className={`${ENLACE} bg-blue-50 text-blue-950 hover:bg-blue-100`}
                >
                  Entrar
                </Link>
                <Link
                  href="/registro"
                  className={`${ENLACE} border border-blue-300 text-blue-50 hover:bg-blue-900`}
                >
                  Crear mi tienda
                </Link>
              </div>
              <p className="mt-6 text-sm text-blue-300">
                Montos en pesos colombianos. Cada tienda ve solo lo suyo.
              </p>
            </div>
            <VistaCaja />
          </div>
        </section>

        <section id="modulos" className="scroll-mt-24 mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Qué incluye
            </p>
            <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Todo lo que hoy vive en la hoja de caja.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Ni un módulo de más. Esto es lo que la aplicación hace hoy:
              el día de caja, y al lado lo que maneja el administrador.
            </p>
          </div>

          <h3 className="mt-12 font-heading text-2xl font-semibold">El día de caja</h3>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {MODULOS_DIA.map((item) => (
              <Modulo key={item.titulo} {...item} />
            ))}
          </ul>

          <h3 className="mt-14 font-heading text-2xl font-semibold">La administración</h3>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {MODULOS_ADMIN.map((item) => (
              <Modulo key={item.titulo} {...item} />
            ))}
          </ul>

          <p className="mt-8 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Gastos, retiros, transferencia y el cierre se pueden descargar en
            CSV. El cierre del día, además, se imprime. Hay modo claro y modo
            oscuro.
          </p>
        </section>

        <section id="como-funciona" className="scroll-mt-24 border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
            <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Cómo funciona
            </p>
            <h2 className="mt-3 max-w-2xl font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Cuatro pasos, los mismos de un cierre en la tienda.
            </h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-4">
              {PASOS.map((paso) => (
                <li key={paso.n} className="border-t-2 border-primary pt-4">
                  <p className="text-3xl font-semibold font-numeric tabular-nums text-link">
                    {paso.n}
                  </p>
                  <h3 className="mt-3 font-heading text-xl font-semibold">{paso.titulo}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {paso.texto}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 md:px-8 md:py-20">
          <div className="grid gap-10 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-start">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
                Para qué sirve
              </p>
              <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight md:text-4xl">
                Menos duda a la hora de cerrar.
              </h2>
            </div>
            <ul className="divide-y divide-border border-y border-border">
              {[
                "La misma cuenta del cuaderno: caja, efectivo y transferencia, sin fórmulas a mano.",
                "Usted tiene la última palabra. Una foto propone; no escribe sola.",
                "El cajero carga el día. El administrador ve retiros, deudas y usuarios.",
                "Cada tienda queda aparte. Lo de un negocio no aparece en el otro.",
              ].map((texto) => (
                <li key={texto} className="py-4 text-base leading-relaxed">
                  {texto}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="preguntas" className="scroll-mt-24 border-t border-border bg-card">
          <div className="mx-auto max-w-3xl px-4 py-16 md:px-8 md:py-20">
            <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Preguntas
            </p>
            <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight md:text-4xl">
              Antes de entrar
            </h2>
            <div className="mt-8 divide-y divide-border border-y border-border">
              {PREGUNTAS.map((item) => (
                <details key={item.q} className="group py-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <span aria-hidden className="text-link group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-blue-950 text-blue-100">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[1.2fr_1fr_1fr] md:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <Marca clara />
              <span className="font-heading text-xl font-semibold">Mi Caja</span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-blue-300">
              La tienda, en orden. Hecho para la caja del día, en pesos
              colombianos.
            </p>
          </div>
          <nav aria-label="Pie" className="flex flex-col">
            <p className="text-xs font-semibold tracking-[0.18em] text-blue-300 uppercase">
              Empezar
            </p>
            <Link href="/login" className="mt-3 inline-flex min-h-11 items-center">
              Entrar
            </Link>
            <Link href="/registro" className="inline-flex min-h-11 items-center">
              Crear mi tienda
            </Link>
          </nav>
          <nav aria-label="En la página" className="flex flex-col">
            <p className="text-xs font-semibold tracking-[0.18em] text-blue-300 uppercase">
              En esta página
            </p>
            <a href="#modulos" className="mt-3 inline-flex min-h-11 items-center">
              Qué incluye
            </a>
            <a href="#como-funciona" className="inline-flex min-h-11 items-center">
              Cómo funciona
            </a>
            <a href="#preguntas" className="inline-flex min-h-11 items-center">
              Preguntas
            </a>
          </nav>
        </div>
        <div className="border-t border-blue-800 px-4 py-4 text-xs text-blue-300 md:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2">
            <p>Mi Caja</p>
            <p>COP · control de caja, no punto de venta</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Marca({ clara = false }: { clara?: boolean }) {
  return (
    <span
      className={
        clara
          ? "flex size-10 items-center justify-center rounded-lg bg-blue-100 font-heading text-2xl font-semibold tracking-tight text-blue-950"
          : "flex size-10 items-center justify-center rounded-lg bg-blue-950 font-heading text-2xl font-semibold tracking-tight text-blue-50"
      }
      aria-hidden
    >
      M<span className={clara ? "text-blue-700" : "text-blue-300"}>.</span>
    </span>
  );
}

function Modulo({
  icon: Icon,
  titulo,
  texto,
}: {
  icon: typeof Wallet;
  titulo: string;
  texto: string;
}) {
  return (
    <li className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-lg bg-accent text-info">
          <Icon className="size-5" aria-hidden />
        </span>
        <h3 className="font-heading text-xl font-semibold">{titulo}</h3>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{texto}</p>
    </li>
  );
}

function VistaCaja() {
  return (
    <figure className="rounded-2xl border border-blue-800 bg-blue-900 p-3 shadow-[0_24px_60px_rgb(3_10_17/0.35)]">
      <div
        className="overflow-hidden rounded-xl bg-blue-50 text-blue-950"
        aria-hidden
      >
        <div className="flex items-center justify-between border-b border-blue-200 px-4 py-3 text-xs text-blue-700">
          <span>Balance · este mes</span>
          <span className="rounded-full bg-success-soft px-2 py-1 font-medium text-success">
            Al día
          </span>
        </div>
        <div className="bg-blue-950 px-5 py-6 text-blue-50">
          <p className="text-xs text-blue-300">Efectivo en caja</p>
          <p className="mt-2 text-4xl font-semibold tracking-tight font-numeric tabular-nums">
            $842.300
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-blue-300">Transferencia</p>
              <p className="mt-1 font-semibold font-numeric tabular-nums">$126.000</p>
            </div>
            <div>
              <p className="text-xs text-blue-300">Gastos del día</p>
              <p className="mt-1 font-semibold font-numeric tabular-nums">$48.500</p>
            </div>
          </div>
        </div>
        <ul className="divide-y divide-blue-200 px-4 text-sm">
          <li className="flex items-center justify-between gap-3 py-3">
            <span>Panadería del barrio</span>
            <span className="font-numeric tabular-nums font-semibold">$48.500</span>
          </li>
          <li className="flex items-center justify-between gap-3 py-3">
            <span>Cierre · descuadre</span>
            <span className="font-numeric tabular-nums font-semibold text-danger">−$12.400</span>
          </li>
        </ul>
      </div>
      <figcaption className="px-2 pt-3 text-xs text-blue-300">
        Vista de ejemplo del balance. No son datos de una tienda.
      </figcaption>
    </figure>
  );
}
