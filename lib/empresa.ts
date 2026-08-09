import { SupabaseClient } from "@supabase/supabase-js";

export type Empresa = {
  id: string;
  nombre: string;
  logo_url: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  actualizado_en: string;
};

// Single-tenant: siempre hay como máximo una fila. Se usa server-side
// (layouts, la página de login) para inyectar el nombre de la empresa
// donde haga falta, en vez de tenerlo hardcodeado como "Nodo".
export async function getEmpresa(supabase: SupabaseClient): Promise<Empresa | null> {
  const { data } = await supabase.from("empresa").select("*").limit(1).maybeSingle();
  return data;
}
