import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Habilita forbidden() / unauthorized() helpers
    authInterrupts: true,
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