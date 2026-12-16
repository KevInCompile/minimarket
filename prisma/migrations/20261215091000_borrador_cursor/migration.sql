-- El bot necesita recordar a que le esta respondiendo el tendero.
-- Sin esto tenia que adivinar: tomaba el borrador pendiente mas nuevo y
-- exigia el numero de linea escrito a mano en cada respuesta.
ALTER TABLE "IngestaBorrador" ADD COLUMN "lineaActiva" INTEGER;
ALTER TABLE "IngestaBorrador" ADD COLUMN "campoActivo" TEXT;
