import type { MetadataRoute } from "next";
import { rutasQueNoSeIndexan, urlDelSitio } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const origen = urlDelSitio();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: rutasQueNoSeIndexan(),
    },
    sitemap: new URL("/sitemap.xml", origen).href,
  };
}
