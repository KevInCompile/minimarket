import type { MetadataRoute } from "next";
import { PAGINAS_INDEXABLES, urlDelSitio } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const origen = urlDelSitio();
  return PAGINAS_INDEXABLES.map((pagina) => ({
    url: new URL(pagina.path, origen).href,
    changeFrequency: pagina.changeFrequency,
    priority: pagina.priority,
  }));
}
