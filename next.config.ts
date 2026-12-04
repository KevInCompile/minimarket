import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Habilita forbidden() / unauthorized() helpers
    authInterrupts: true,
    serverActions: {
      // Las fotos de /ingesta viajan por una Server Action y el límite por
      // defecto es 1 MB: cualquier foto de celular daba 413 antes de llegar
      // a la validación. El tope real lo pone `subirFotoAction` (8 MB).
      bodySizeLimit: "9mb",
    },
  },
  // Prisma y bcryptjs son dependencias solo de servidor: no las bundlees
  // en el cliente. Evita errores de build tipo "Can't resolve '.prisma/client'"
  // con Turbopack en serverless.
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  // El módulo de "/prestamos" pasó a ser "/deudas": la URL vieja sigue
  // apuntando a la misma lista.
  async redirects() {
    return [
      { source: "/prestamos", destination: "/deudas", permanent: false },
    ];
  },
};

export default nextConfig;