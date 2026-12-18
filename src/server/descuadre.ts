import { prisma } from "@/lib/db";
import { computeCierreDiario } from "@/lib/calc";
import { saldosInicialesHasta } from "@/lib/saldos";

/**
 * Cuánto falta o sobra en la caja de un día, calculado por el servidor.
 *
 * Esto existe por una razón concreta: la constancia del descuadre es un
 * control. Si el servidor decidiera si hace falta explicación a partir de un
 * número que le manda el navegador, el control se podría esquivar borrando o
 * cambiando ese campo. El dato tiene que salir de la base.
 *
 * Usa `computeCierreDiario`, la misma función que dibuja la pantalla, en vez
 * de repetir la fórmula acá. Dos copias de la misma cuenta terminan
 * separándose, y entonces el servidor rechaza cierres que la pantalla
 * considera correctos.
 *
 * El efectivo acumulado arrastra saldo desde el principio del historial
 * (`saldosInicialesHasta`), así que no depende del mes que el usuario esté
 * mirando.
 *
 * Se calcula con los valores que el usuario **está por guardar**, no con los
 * que ya están en la base: el efectivo guardado del día entra en la cuenta.
 */
export async function descuadreDelDia(args: {
  tiendaId: string;
  fecha: Date;
  cajaApertura: number;
  cajaCierre: number;
  efectivoGuardado: number;
  efectivoRealContado: number | null;
}): Promise<number | null> {
  // Sin conteo físico no hay con qué comparar: el día todavía no se sabe si
  // cuadra.
  if (args.efectivoRealContado == null) return null;

  const [saldo, gastosDelDia, retirosDelDia, transferencias] =
    await Promise.all([
      saldosInicialesHasta(args.tiendaId, args.fecha),
      prisma.gasto.findMany({
        where: { tiendaId: args.tiendaId, fecha: args.fecha },
        include: { proveedor: { select: { nombre: true } } },
      }),
      prisma.retiro.findMany({
        where: { tiendaId: args.tiendaId, fecha: args.fecha },
      }),
      prisma.transferenciaDia.findMany({
        where: { tiendaId: args.tiendaId, fecha: args.fecha },
      }),
    ]);

  const computed = computeCierreDiario({
    cierre: {
      fecha: args.fecha,
      cajaApertura: args.cajaApertura,
      cajaCierre: args.cajaCierre,
      efectivoGuardado: args.efectivoGuardado,
      efectivoRealContado: args.efectivoRealContado,
    },
    // El cálculo solo mira el monto y la forma de pago, pero el tipo pide el
    // nombre del proveedor.
    gastosDelDia: gastosDelDia.map((g) => ({
      ...g,
      proveedor: g.proveedor.nombre,
    })),
    retirosDelDia,
    transferenciaDia: transferencias.reduce((s, n) => s + n.total, 0),
    prevEfectivoAcumulado: saldo.efectivo,
    prevTransferenciaAcumulado: saldo.transferencia,
  });

  return computed.descuadre;
}
