import { requireTienda, requireValidUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { codigoVigente } from "@/lib/telegram";
import { TelegramCard, type VinculoView } from "./telegram-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Settings } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DiaCorteForm } from "./configuracion-view";
import { etiquetaPeriodo, periodoKeyDe } from "@/lib/dates";

const PESTANA =
  "h-auto! flex-none rounded-none border-0 bg-transparent! px-4 py-3 text-sm shadow-none! after:inset-x-0! after:-bottom-px! after:z-10 after:h-0.5! after:opacity-0 data-active:bg-transparent! data-active:shadow-none! data-active:after:opacity-100 dark:data-active:border-transparent dark:data-active:bg-transparent!";

export default async function ConfiguracionPage() {
  const [tienda, user] = await Promise.all([requireTienda(), requireValidUser()]);
  const { diaCorte } = tienda;

  const filas = await prisma.telegramVinculo.findMany({
    where: { tiendaId: tienda.id },
    orderBy: { createdAt: "desc" },
  });

  const ahora = new Date();
  const pendiente = filas.find(
    (v) => v.userId === user.id && v.chatId === null && codigoVigente(v.codigoExpiraAt, ahora),
  );
  const vinculos: VinculoView[] = filas
    .filter((v) => v.chatId !== null)
    .map((v) => ({
      id: v.id,
      chatId: v.chatId as string,
      vinculado: (v.vinculadoAt ?? v.createdAt).toLocaleDateString("es-CO"),
    }));

  // Un ejemplo de cómo queda el período actual con este corte.
  const hoy = new Date();
  const claveActual = periodoKeyDe(hoy, diaCorte);
  const ejemplo = etiquetaPeriodo(claveActual, diaCorte);

  return (
    <div className="p-4 md:p-10 max-w-3xl space-y-6">
      <header className="flex items-center gap-2">
        <Settings className="size-7 text-slate-600 dark:text-slate-400" />
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            Configuración
          </h1>
          <p className="text-sm text-muted-foreground">
            Ajustes de {tienda.nombre}
          </p>
        </div>
      </header>

      <Card className="gap-0 overflow-hidden py-0 shadow-sm">
        <Tabs defaultValue={pendiente ? "telegram" : "periodo"} className="gap-0">
          <TabsList className="h-auto! w-full justify-start gap-0 rounded-none border-b border-border bg-transparent! p-0">
            <TabsTrigger value="periodo" className={PESTANA}>
              Período
            </TabsTrigger>
            <TabsTrigger value="telegram" className={PESTANA}>
              Telegram
            </TabsTrigger>
          </TabsList>

          <TabsContent value="periodo" className="pt-3 pb-3">
            <CardHeader>
              <CardTitle>Período contable</CardTitle>
              <CardDescription>
                El día en que se reinician los datos que se ven en el balance.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <DiaCorteForm diaCorteActual={diaCorte} />

              <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
                <span className="text-muted-foreground">Con el corte actual, el período en curso es </span>
                <span className="font-medium">{ejemplo ?? "—"}</span>
                <span className="text-muted-foreground">.</span>
              </div>
            </CardContent>
          </TabsContent>

          <TabsContent value="telegram" className="pt-3 pb-3">
            <CardHeader>
              <CardTitle>Bot de Telegram</CardTitle>
              <CardDescription>
                Envíe la foto al chat. El bot solo atiende teléfonos vinculados, y
                nada entra a la caja hasta que lo confirme en la app.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TelegramCard
                codigo={pendiente?.codigo ?? null}
                vinculos={vinculos}
                botUsername={process.env.TELEGRAM_BOT_USERNAME ?? null}
              />
            </CardContent>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
