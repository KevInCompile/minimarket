-- CreateEnum
CREATE TYPE "EstadoSuscripcion" AS ENUM ('PRUEBA', 'ACTIVA', 'VENCIDA', 'CANCELADA');

-- CreateTable
CREATE TABLE "Suscripcion" (
    "id" TEXT NOT NULL,
    "tiendaId" TEXT NOT NULL,
    "estado" "EstadoSuscripcion" NOT NULL DEFAULT 'PRUEBA',
    "vigenteHasta" DATE NOT NULL,
    "valorMensual" INTEGER NOT NULL DEFAULT 15000,
    "fuentePagoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PagoSuscripcion" (
    "id" TEXT NOT NULL,
    "suscripcionId" TEXT NOT NULL,
    "transaccionId" TEXT NOT NULL,
    "valor" INTEGER NOT NULL,
    "estado" TEXT NOT NULL,
    "periodoHasta" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PagoSuscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Suscripcion_tiendaId_key" ON "Suscripcion"("tiendaId");

-- CreateIndex
CREATE INDEX "Suscripcion_vigenteHasta_idx" ON "Suscripcion"("vigenteHasta");

-- CreateIndex: un cobro repetido no puede regalar dos meses.
CREATE UNIQUE INDEX "PagoSuscripcion_transaccionId_key" ON "PagoSuscripcion"("transaccionId");

-- CreateIndex
CREATE INDEX "PagoSuscripcion_suscripcionId_idx" ON "PagoSuscripcion"("suscripcionId");

-- AddForeignKey
ALTER TABLE "Suscripcion" ADD CONSTRAINT "Suscripcion_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PagoSuscripcion" ADD CONSTRAINT "PagoSuscripcion_suscripcionId_fkey" FOREIGN KEY ("suscripcionId") REFERENCES "Suscripcion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Las tiendas que ya existen no pueden quedar bloqueadas por una tabla nueva:
-- entran en prueba con 14 dias desde hoy, igual que una tienda recien creada.
INSERT INTO "Suscripcion" ("id", "tiendaId", "estado", "vigenteHasta", "valorMensual", "createdAt", "updatedAt")
SELECT
    md5(random()::text || clock_timestamp()::text),
    t."id",
    'PRUEBA',
    (CURRENT_DATE + INTERVAL '14 days')::date,
    15000,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Tienda" t;
