-- Ingesta de fotos: borradores propuestos por la lectura de una imagen y
-- vínculo entre un chat de Telegram y un usuario+tienda.
--
-- Migración PURAMENTE ADITIVA: no toca ninguna tabla existente. Prisma quería
-- además "reparar" diferencias viejas (DEFAULTs y nombres de constraints que
-- dejaron los renames NequiDelDia->TransferenciaDia y Prestamo->Deuda); esas
-- reparaciones se quitaron a propósito: una de ellas generaba SQL inválido y
-- ninguna aporta nada al módulo nuevo.

-- CreateEnum
CREATE TYPE "OrigenIngesta" AS ENUM ('TELEGRAM', 'APP');

-- CreateEnum
CREATE TYPE "EstadoIngesta" AS ENUM ('PENDIENTE', 'NECESITA_DATOS', 'CONFIRMADO', 'DESCARTADO', 'ERROR');

-- CreateEnum
CREATE TYPE "TipoRegistro" AS ENUM ('GASTO', 'RETIRO', 'TRANSFERENCIA');

-- CreateTable
CREATE TABLE "IngestaBorrador" (
    "id" TEXT NOT NULL,
    "origen" "OrigenIngesta" NOT NULL,
    "estado" "EstadoIngesta" NOT NULL DEFAULT 'PENDIENTE',
    "resumen" TEXT NOT NULL,
    "preguntas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "respuestas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modelo" TEXT NOT NULL,
    "chatId" TEXT,
    "error" TEXT,
    "tiendaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "confirmadoAt" TIMESTAMP(3),

    CONSTRAINT "IngestaBorrador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngestaLinea" (
    "id" TEXT NOT NULL,
    "borradorId" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "tipo" "TipoRegistro" NOT NULL,
    "fecha" DATE,
    "descripcion" TEXT NOT NULL,
    "valor" INTEGER,
    "pagadoCon" "PagadoCon",
    "saleDe" "SaleDe",
    "tipoRetiro" "TipoRetiro",
    "nota" TEXT,
    "confianza" INTEGER NOT NULL DEFAULT 0,
    "incluir" BOOLEAN NOT NULL DEFAULT true,
    "registroId" TEXT,

    CONSTRAINT "IngestaLinea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelegramVinculo" (
    "id" TEXT NOT NULL,
    "chatId" TEXT,
    "codigo" TEXT,
    "codigoExpiraAt" TIMESTAMP(3),
    "vinculadoAt" TIMESTAMP(3),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "tiendaId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TelegramVinculo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IngestaBorrador_tiendaId_estado_idx" ON "IngestaBorrador"("tiendaId", "estado");

-- CreateIndex
CREATE INDEX "IngestaBorrador_createdAt_idx" ON "IngestaBorrador"("createdAt");

-- CreateIndex
CREATE INDEX "IngestaLinea_borradorId_idx" ON "IngestaLinea"("borradorId");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramVinculo_chatId_key" ON "TelegramVinculo"("chatId");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramVinculo_codigo_key" ON "TelegramVinculo"("codigo");

-- CreateIndex
CREATE INDEX "TelegramVinculo_tiendaId_idx" ON "TelegramVinculo"("tiendaId");

-- CreateIndex
CREATE INDEX "TelegramVinculo_userId_idx" ON "TelegramVinculo"("userId");

-- AddForeignKey
ALTER TABLE "IngestaBorrador" ADD CONSTRAINT "IngestaBorrador_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngestaBorrador" ADD CONSTRAINT "IngestaBorrador_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngestaLinea" ADD CONSTRAINT "IngestaLinea_borradorId_fkey" FOREIGN KEY ("borradorId") REFERENCES "IngestaBorrador"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TelegramVinculo" ADD CONSTRAINT "TelegramVinculo_tiendaId_fkey" FOREIGN KEY ("tiendaId") REFERENCES "Tienda"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TelegramVinculo" ADD CONSTRAINT "TelegramVinculo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
