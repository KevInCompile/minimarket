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
import { Folio, Sello } from "@/components/cuaderno";
import { DIAS_PRUEBA, VALOR_MENSUAL } from "@/lib/suscripcion";
import { formatCOP } from "@/lib/format";
import { RevelarAlDesplazar } from "@/components/revelar";
import {
  DESCRIPCION_SITIO,
  TITULO_INICIO,
  fichaDelProducto,
  jsonLd,
  metadataPublica,
  urlDelSitio,
} from "@/lib/seo";

export const metadata = metadataPublica({
  title: TITULO_INICIO,
  description: DESCRIPCION_SITIO,
  path: "/",
});

const ENLACE =
  "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]";

const NAV =
  "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-sm font-medium text-[#1c1915] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]";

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
    titulo: "Cierre de caja",
    texto:
      "Cuente la caja. El cierre propone la apertura con el día anterior, muestra el descuadre y deja imprimir o descargar el corte.",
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
      "Diga cuánto hay en la caja. El cierre de caja muestra el descuadre y deja el corte listo para imprimir.",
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
    a: "No. Mi Caja no lleva productos, existencias ni las ventas de mostrador. Lleva el cierre de caja: lo que salió, lo que entró y si el día cuadra. Es el reemplazo de la hoja de caja, no de la caja registradora.",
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

/** Lo que entra en el plan. Un solo nivel: esto es todo. */
const INCLUIDO = [
  "Gastos, retiros, transferencia y cierre del día, sin fórmulas a mano.",
  "Cargue por foto, desde la app o por Telegram, con su confirmación.",
  "Deudas, proveedores, pedidos y usuarios para la administración.",
  "Descarga en CSV y cierre imprimible, cuando usted quiera.",
  "Cajeros con su propio acceso, sin ver lo que no les toca.",
  "Una tienda por cuenta, con su información aparte de las demás.",
] as const;

const PARA_QUE = [
  "La misma cuenta del cuaderno: caja, efectivo y transferencia, sin fórmulas a mano.",
  "Usted tiene la última palabra. Una foto propone; no escribe sola.",
  "El cajero carga el día. El administrador ve retiros, deudas y usuarios.",
  "Cada tienda queda aparte. Lo de un negocio no aparece en el otro.",
] as const;

type IconoModulo =
  | (typeof MODULOS_DIA)[number]["icon"]
  | (typeof MODULOS_ADMIN)[number]["icon"];

export default function BienvenidaPage() {
  return (
    <div className="min-h-screen bg-[#e7e0d4] text-[#1c1915] scheme-light">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(fichaDelProducto(urlDelSitio())),
        }}
      />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:bg-[#f3efe6] focus:px-4 focus:text-[#1c1915] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#1c1915]"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-40 border-b border-[#cfc6b6] bg-[#e7e0d4]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-6 sm:px-10">
          <Link href="/" className={`${NAV} px-0 font-semibold tracking-tight`}>
            Mi Caja
          </Link>
          <nav
            aria-label="Secciones"
            className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1"
          >
            <a href="#modulos" className={`${NAV} px-1 sm:px-2`}>
              Qué incluye
            </a>
            <a href="#precio" className={`${NAV} px-1 sm:px-2`}>
              Precio
            </a>
            <a href="#como-funciona" className={`${NAV} px-1 sm:px-2`}>
              Cómo funciona
            </a>
            <a href="#preguntas" className={`${NAV} px-1 sm:px-2`}>
              Preguntas
            </a>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2 py-1.5">
            <Link
              href="/login"
              className={`${ENLACE} bg-[#1c1915] text-[#f3efe6] hover:bg-[#2c261f]`}
            >
              Entrar
            </Link>
            <Link
              href="/registro"
              className={`${ENLACE} border border-[#1c1915] bg-transparent px-3 text-[#1c1915] hover:bg-[#1c1915]/5`}
            >
              Crear tienda
            </Link>
          </div>
        </div>
      </header>

      <RevelarAlDesplazar />

      <main id="contenido" className="px-6 pt-6 pb-16 sm:px-10">

        <div className="hoja-se-posa relative mx-auto grid max-w-6xl border border-[#cfc6b6] bg-[#f3efe6] text-[#1c1915] shadow-[0_18px_50px_rgba(60,42,20,0.12)] md:grid-cols-2">
          <Lomo />

          <article
            id="como-funciona"
            className="scroll-mt-32 px-6 py-10 sm:px-12 sm:py-14"
          >
            <Folio className="mb-5">Hoja 1 · de qué se trata</Folio>
            <h1 className="max-w-[12ch] font-heading text-[2.5rem] leading-[0.95] font-medium tracking-[-0.03em] sm:text-5xl">
              Suelte la hoja de caja.
            </h1>
            <p className="mt-4 max-w-[38ch] font-heading text-lg leading-snug sm:text-xl">
              Cierre de caja, gastos, retiros y transferencia. Nada queda
              registrado hasta que usted lo confirme.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/registro"
                className={`${ENLACE} bg-[#1c1915] text-[#f3efe6] hover:bg-[#2c261f]`}
              >
                Crear mi tienda
              </Link>
              <Link
                href="/login"
                className={`${ENLACE} border border-[#1c1915] bg-transparent text-[#1c1915] hover:bg-[#1c1915]/5`}
              >
                Entrar
              </Link>
            </div>

            <ol className="mt-8 border-t border-[#d9d0c2]">
              {PASOS.map((paso) => (
                <li
                  key={paso.n}
                  className="renglon-se-escribe grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3.5 border-b border-[#d9d0c2] py-4"
                >
                  <span
                    aria-hidden
                    className="mt-0.5 inline-flex size-7 items-center justify-center rounded-full border border-[#6d6458] font-sans text-xs text-[#6d6458] tabular-nums"
                  >
                    {paso.n}
                  </span>
                  <div>
                    <h3 className="font-heading text-xl font-medium tracking-tight">
                      {paso.titulo}
                    </h3>
                    <p className="mt-1 font-sans text-sm leading-relaxed text-[#6d6458]">
                      {paso.texto}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </article>

          <article className="border-t border-[#d9d0c2] px-6 py-10 sm:px-12 sm:py-14 md:border-t-0">
            <Folio className="mb-6">Hoja 2 · el día, como lo anotaría usted</Folio>

            <table className="w-full border-collapse text-[15px] sm:text-base">
            <caption className="caption-top mb-3 text-left font-sans text-[11px] font-semibold tracking-[0.14em] text-[#6d6458] uppercase">
              Martes 9 de diciembre
            </caption>
            <thead>
              <tr className="font-sans text-[11px] font-semibold tracking-[0.14em] text-[#6d6458] uppercase">
                <th scope="col" className="pr-3 pb-2 text-left font-semibold">
                  Concepto
                </th>
                <th scope="col" className="pr-3 pb-2 text-left font-semibold whitespace-nowrap">
                  Sale de
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Valor
                </th>
              </tr>
            </thead>
            <tbody className="font-heading tabular-nums">
              <tr>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3">
                  Panadería del barrio
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3 whitespace-nowrap">
                  Caja
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 text-right whitespace-nowrap">
                  $48.500
                </td>
              </tr>
              <tr>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3">Aseo</td>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3 whitespace-nowrap">
                  Efectivo
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 text-right whitespace-nowrap">
                  $12.000
                </td>
              </tr>
              <tr>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3">
                  Transferencia recibida
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3 whitespace-nowrap">
                  Día
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 text-right whitespace-nowrap">
                  $126.000
                </td>
              </tr>
              <tr className="text-[#7a4b12]">
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3">
                  Foto de la factura <Sello />
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 pr-3 whitespace-nowrap">
                  Borrador
                </td>
                <td className="border-b border-[#d9d0c2] py-2.5 text-right">—</td>
              </tr>
            </tbody>
          </table>

            <div className="mt-8 border-t border-[#d9d0c2] pt-5">
              <Folio className="mb-3">Cierre de caja</Folio>
              <dl className="font-heading text-[15px] sm:text-base">
                <div className="flex items-baseline justify-between gap-4 py-1.5">
                  <dt className="font-sans text-sm text-[#6d6458]">
                    Efectivo que debería haber
                  </dt>
                  <dd className="tabular-nums whitespace-nowrap">$210.000</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-1.5">
                  <dt className="font-sans text-sm text-[#6d6458]">
                    Efectivo contado
                  </dt>
                  <dd className="tabular-nums whitespace-nowrap">$210.000</dd>
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-4 border-[1.5px] border-[#1c1915] px-3.5 py-3">
                  <dt className="font-sans text-[11px] font-semibold tracking-[0.14em] text-[#6d6458] uppercase">
                    Descuadre
                  </dt>
                  <dd className="font-heading text-2xl font-medium tabular-nums">
                    $0
                  </dd>
                </div>
              </dl>
              <p className="mt-4 border-l-2 border-[#7a4b12] pl-3 font-sans text-sm leading-relaxed text-[#6d6458]">
                Cuando no cuadra, la diferencia se muestra con su signo. El
                cuaderno no tacha: deja ver qué pasó ese día. La imagen de la
                foto no se guarda, y el borrador entra cuando usted toca Cargar.
              </p>
            </div>
          </article>
        </div>

        <article className="hoja-se-posa hoja-se-posa-2 mx-auto mt-12 max-w-6xl border border-[#cfc6b6] bg-[#f3efe6] px-6 py-10 text-[#1c1915] shadow-[0_18px_50px_rgba(60,42,20,0.12)] sm:px-12 sm:py-14">
          <section id="modulos" className="scroll-mt-32">
            <h2 className="font-heading text-3xl font-medium tracking-tight">
              El día de caja
            </h2>
            <ul className="mt-4 border-t border-[#d9d0c2]">
              {MODULOS_DIA.map((item) => (
                <Renglon
                  key={item.titulo}
                  {...item}
                  sello={item.titulo === "Cargar por foto"}
                />
              ))}
            </ul>

            <h2 className="mt-12 font-heading text-3xl font-medium tracking-tight">
              La administración
            </h2>
            <ul className="mt-4 border-t border-[#d9d0c2]">
              {MODULOS_ADMIN.map((item) => (
                <Renglon key={item.titulo} {...item} />
              ))}
            </ul>
            <p className="mt-6 font-sans text-sm leading-relaxed">
              Gastos, retiros, transferencia y el cierre se pueden descargar en
              CSV. El cierre del día, además, se imprime. Hay modo claro y modo
              oscuro.
            </p>
          </section>

          {/*
            El precio sale de la misma constante que cobra el sistema
            (src/lib/suscripcion.ts): si algun dia cambia, la landing no puede
            quedar prometiendo otro numero.
          */}
          <section id="precio" className="mt-14 scroll-mt-32 border-t border-[#d9d0c2] pt-8">
            <Folio>Lo que cuesta</Folio>
            <h2 className="mt-2 font-heading text-3xl font-medium tracking-tight">
              Un solo plan, con todo adentro.
            </h2>

            <div className="mt-6 border border-[#cfc6b6] px-5 py-6 sm:px-7">
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-numeric text-[2.5rem] leading-none font-bold tracking-[-1.5px] tabular-nums sm:text-5xl">
                  {formatCOP(VALOR_MENSUAL)}
                </span>
                <span className="font-sans text-sm text-[#6d6458]">
                  al mes, por tienda
                </span>
              </p>
              <p className="mt-3 font-heading text-lg leading-snug">
                Sin niveles ni funciones recortadas: lo que ve en esta página
                es lo que recibe.
              </p>

              <ul className="mt-5 border-t border-[#d9d0c2]">
                {INCLUIDO.map((texto) => (
                  <li
                    key={texto}
                    className="renglon-se-escribe border-b border-[#d9d0c2] py-2.5 font-sans text-sm leading-relaxed"
                  >
                    {texto}
                  </li>
                ))}
              </ul>

              <p className="mt-5 border-l-2 border-[#7a4b12] pl-3 font-sans text-sm leading-relaxed text-[#6d6458]">
                Los primeros {DIAS_PRUEBA} días no se cobran: cree la tienda y
                pruébela con los datos de su negocio. Si después no sigue, su
                información queda disponible para consultar y descargar.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/registro"
                  className={`${ENLACE} bg-[#1c1915] text-[#f3efe6] hover:bg-[#2c261f]`}
                >
                  Crear mi tienda
                </Link>
                <Link
                  href="/login"
                  className={`${ENLACE} border border-[#1c1915] bg-transparent text-[#1c1915] hover:bg-[#1c1915]/5`}
                >
                  Entrar
                </Link>
              </div>
            </div>
          </section>

          <section className="mt-14 border-t border-[#d9d0c2] pt-8" aria-labelledby="para-que">
            <p className="font-sans text-[11px] font-semibold tracking-[0.14em] text-[#6d6458] uppercase">
              Para qué sirve
            </p>
            <h2 id="para-que" className="mt-2 font-heading text-3xl font-medium tracking-tight">
              Menos duda a la hora de cerrar.
            </h2>
            <ul className="mt-6 border-t border-[#d9d0c2]">
              {PARA_QUE.map((texto) => (
                <li key={texto} className="renglon-se-escribe border-b border-[#d9d0c2] py-4 text-base leading-relaxed">
                  {texto}
                </li>
              ))}
            </ul>
          </section>

          <section id="preguntas" className="mt-14 scroll-mt-32 border-t border-[#d9d0c2] pt-8">
            <h2 className="font-heading text-3xl font-medium tracking-tight">
              Antes de entrar
            </h2>
            <div className="mt-6 border-t border-[#d9d0c2]">
              {PREGUNTAS.map((item) => (
                <details key={item.q} className="renglon-se-escribe group border-b border-[#d9d0c2]">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 font-sans font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915] [&::-webkit-details-marker]:hidden">
                    <span>{item.q}</span>
                    <span aria-hidden className="text-lg leading-none group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-4 font-sans text-sm leading-relaxed">{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <p className="mt-14 border-t-2 border-[#1c1915] pt-4 font-sans text-xs text-[#6d6458]">
            Cierre de caja, cuadre y arqueo. COP, no punto de venta, cada tienda ve solo lo suyo.
          </p>
        </article>
      </main>
    </div>
  );
}

function Lomo() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-16 -translate-x-1/2 bg-[linear-gradient(to_right,rgb(60_42_20/0),rgb(60_42_20/0.10)_45%,rgb(60_42_20/0.14)_50%,rgb(60_42_20/0.10)_55%,rgb(60_42_20/0))] md:block"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-0.5 -translate-x-1/2 flex-col justify-evenly py-14 md:flex"
      >
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="block h-4 w-0.5 bg-[#d9d0c2]" />
        ))}
      </div>
    </>
  );
}

function Renglon({
  icon: Icon,
  titulo,
  texto,
  sello = false,
}: {
  icon: IconoModulo;
  titulo: string;
  texto: string;
  sello?: boolean;
}) {
  return (
    <li className="renglon-se-escribe grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 border-b border-[#d9d0c2] py-4">
      <Icon className="mt-1 size-5 text-[#1c1915]" aria-hidden />
      <div className="min-w-0">
        <h3 className="font-heading text-xl font-medium tracking-tight">
          {titulo}
          {sello ? <Sello /> : null}
        </h3>
        <p className="mt-1 font-sans text-sm leading-relaxed">{texto}</p>
      </div>
    </li>
  );
}
