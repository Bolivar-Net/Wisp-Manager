import { createClient } from "@/lib/supabase/server";
import { PagosView } from "@/components/PagosView";

export const dynamic = "force-dynamic";

export default async function PagosPage() {
  const supabase = createClient();

  const { data: pagos } = await supabase
    .from("pagos")
    .select("*, clientes(nombre)")
    .order("fecha_pago", { ascending: false })
    .limit(200);

  const { data: ganancias } = await supabase
    .from("ganancias_por_mes")
    .select("*")
    .order("mes_referencia", { ascending: false })
    .limit(12);

  return <PagosView pagosIniciales={pagos ?? []} gananciasPorMes={ganancias ?? []} />;
}
