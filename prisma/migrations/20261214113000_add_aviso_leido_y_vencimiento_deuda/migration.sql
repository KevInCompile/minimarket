-- Centro de avisos: solo persiste la lectura, no el aviso.
-- Los avisos se derivan de los datos vigentes en cada consulta.
CREATE TABLE "AvisoLeido" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "leidoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tiendaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvisoLeido_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AvisoLeido_tiendaId_idx" ON "AvisoLeido"("tiendaId");

-- CreateIndex: un usuario lee un aviso una sola vez.
CREATE UNIQUE INDEX "AvisoLeido_userId_clave_key" ON "AvisoLeido"("userId", "clave");

-- AddForeignKey
ALTER TABLE "AvisoLeido" ADD CONSTRAINT "AvisoLeido_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvisoLeido" ADD CONSTRAINT "AvisoLeido_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable: nullable a proposito. Las deudas existentes quedan sin
-- vencimiento y no generan avisos.
ALTER TABLE "Deuda" ADD COLUMN "fechaVencimiento" DATE;
