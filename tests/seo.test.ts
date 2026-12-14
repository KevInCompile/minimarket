import { describe, expect, it } from "vitest";
import { esArchivoDeIndice } from "../src/lib/archivos-publicos";
import { NAV_SECTIONS } from "../src/lib/nav";
import {
  DESCRIPCION_SITIO,
  PAGINAS_INDEXABLES,
  PALABRAS_CLAVE,
  TITULO_INICIO,
  fichaDelProducto,
  jsonLd,
  rutasQueNoSeIndexan,
  urlDelSitio,
} from "../src/lib/seo";

describe("urlDelSitio", () => {
  it("usa el origen público cuando está definido", () => {
    expect(
      urlDelSitio({ NEXT_PUBLIC_SITE_URL: "https://caja.ejemplo.com/" }).origin,
    ).toBe("https://caja.ejemplo.com");
  });

  it("completa el protocolo de un host de Vercel", () => {
    expect(
      urlDelSitio({ VERCEL_PROJECT_PRODUCTION_URL: "caja.vercel.app" }).href,
    ).toBe("https://caja.vercel.app/");
  });

  it("ignora un origen inválido y sigue con el siguiente", () => {
    expect(
      urlDelSitio({
        NEXT_PUBLIC_SITE_URL: "no es una url",
        VERCEL_URL: "preview.vercel.app",
      }).origin,
    ).toBe("https://preview.vercel.app");
  });

  it("en local cae a localhost", () => {
    expect(urlDelSitio({}).origin).toBe("http://localhost:3000");
  });
});

describe("índice", () => {
  it("publica solo la entrada y el registro", () => {
    expect(PAGINAS_INDEXABLES.map((pagina) => pagina.path)).toEqual([
      "/",
      "/registro",
    ]);
  });

  it("deja fuera del índice cada ruta de la caja", () => {
    const privadas = rutasQueNoSeIndexan();
    const deLaApp = NAV_SECTIONS.flatMap((seccion) =>
      seccion.items.map((item) => item.href),
    ).filter((href) => href !== "/");
    for (const href of deLaApp) {
      expect(privadas).toContain(href);
    }
    expect(privadas).toEqual(
      expect.arrayContaining(["/login", "/forbidden", "/bienvenida", "/api/"]),
    );
    expect(privadas).not.toContain("/");
    for (const pagina of PAGINAS_INDEXABLES) {
      expect(privadas).not.toContain(pagina.path);
    }
  });

  it("deja pasar robots, sitemap y la imagen de enlace", () => {
    expect(esArchivoDeIndice("/robots.txt")).toBe(true);
    expect(esArchivoDeIndice("/sitemap.xml")).toBe(true);
    expect(esArchivoDeIndice("/opengraph-image")).toBe(true);
    expect(esArchivoDeIndice("/gastos")).toBe(false);
  });
});

describe("ficha del producto", () => {
  it("describe la app sin precio ni reseñas", () => {
    const ficha = fichaDelProducto(new URL("https://caja.ejemplo.com"));
    expect(ficha["@type"]).toBe("SoftwareApplication");
    expect(ficha.url).toBe("https://caja.ejemplo.com/");
    expect(ficha).not.toHaveProperty("offers");
    expect(ficha).not.toHaveProperty("aggregateRating");
    expect(jsonLd({ texto: "</script>" })).not.toContain("</");
  });
});

describe("palabras de búsqueda", () => {
  it("nombra el cierre de caja en el título, la descripción y la ficha", () => {
    expect(TITULO_INICIO.toLowerCase()).toContain("cierre de caja");
    expect(DESCRIPCION_SITIO.toLowerCase()).toContain("cuadre");
    expect(DESCRIPCION_SITIO.toLowerCase()).toContain("arqueo");
    expect(PALABRAS_CLAVE).toEqual(
      expect.arrayContaining([
        "cierre de caja",
        "cuadre de caja",
        "arqueo de caja",
        "hoja de caja",
        "descuadre",
      ]),
    );
    const ficha = fichaDelProducto(new URL("https://caja.ejemplo.com"));
    expect(ficha.keywords).toContain("cierre de caja");
  });
});
