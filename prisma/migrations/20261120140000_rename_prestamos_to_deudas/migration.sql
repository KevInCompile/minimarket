-- Renombrar el módulo de "Préstamos" a "Deudas" (idempotente).
--
-- El módulo no registra plata que la caja prestó: registra las deudas que
-- la caja tiene con una persona o una entidad (a quién se le debe).
--
-- Solo renombra la tabla, la columna y los nombres de FK/índices. No toca
-- ni una fila: es un cambio de metadata.

-- 1) Tabla 'Prestamo' -> 'Deuda' (idempotente)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables
              WHERE table_name = 'Prestamo' AND table_schema = 'public') THEN
    -- Renombrar las FKs
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Prestamo_tiendaId_fkey') THEN
      ALTER TABLE "Prestamo" RENAME CONSTRAINT "Prestamo_tiendaId_fkey" TO "Deuda_tiendaId_fkey";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Prestamo_userId_fkey') THEN
      ALTER TABLE "Prestamo" RENAME CONSTRAINT "Prestamo_userId_fkey" TO "Deuda_userId_fkey";
    END IF;
    -- Renombrar la PK (arrastra su índice)
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Prestamo_pkey') THEN
      ALTER TABLE "Prestamo" RENAME CONSTRAINT "Prestamo_pkey" TO "Deuda_pkey";
    END IF;
    -- Renombrar los índices
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'Prestamo_tiendaId_idx') THEN
      ALTER INDEX "Prestamo_tiendaId_idx" RENAME TO "Deuda_tiendaId_idx";
    END IF;
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'Prestamo_fecha_idx') THEN
      ALTER INDEX "Prestamo_fecha_idx" RENAME TO "Deuda_fecha_idx";
    END IF;
    -- Renombrar la tabla
    ALTER TABLE "Prestamo" RENAME TO "Deuda";
  END IF;
END$$;

-- 2) Columna 'persona' -> 'acreedor' (a quién se le debe) (idempotente)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'Deuda'
      AND column_name = 'persona'
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE "Deuda" RENAME COLUMN "persona" TO "acreedor";
  END IF;
END$$;
