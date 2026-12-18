-- Constancia del descuadre: por que no cuadro y quien conto la plata.
-- Ambas columnas son opcionales: los cierres que ya existen no tienen esta
-- informacion y no por eso dejan de ser validos.
ALTER TABLE "CierreDiario" ADD COLUMN "motivoDescuadre" TEXT;
ALTER TABLE "CierreDiario" ADD COLUMN "revisadoPor" TEXT;
