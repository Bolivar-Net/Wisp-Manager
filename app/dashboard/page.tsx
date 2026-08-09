import { createClient } from "@/lib/supabase/server";
import { ClientesView } from "@/components/ClientesView";
import { mesActual } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ClientesPage() {
  const supabase = createClient();

  const { data: clientes } = await supabase
    .from("clientes")
    .select("*")
    .order("nombre", { ascending: true });

  const { data: pagosDelMes } = await supabase
    .from("pagos")
    .select("*")
    .eq("mes_referencia", mesActual());

  const { data: routerEstado } = await supabase.from("clientes_router_estado").select("*");

  return (
    <ClientesView
      clientesIniciales={clientes ?? []}
      pagosDelMesIniciales={pagosDelMes ?? []}
      routerEstadoInicial={routerEstado ?? []}
    />
  );
}
