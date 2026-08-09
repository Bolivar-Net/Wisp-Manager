import { createClient } from "@/lib/supabase/server";
import { getEmpresa } from "@/lib/empresa";
import { ConfiguracionView } from "@/components/ConfiguracionView";

export const dynamic = "force-dynamic";

export default async function ConfiguracionPage() {
  const supabase = createClient();

  const empresa = await getEmpresa(supabase);

  const { data: mikrotikConfig } = await supabase
    .from("mikrotik_config_publico")
    .select("*")
    .limit(1)
    .maybeSingle();

  return <ConfiguracionView empresaInicial={empresa} mikrotikConfigInicial={mikrotikConfig} />;
}
