ALTER TYPE "TipoRegistro" ADD VALUE 'CIERRE';

ALTER TABLE "IngestaLinea" ADD COLUMN "cajaApertura" INTEGER;
ALTER TABLE "IngestaLinea" ADD COLUMN "efectivoGuardado" INTEGER;
