import { SupabaseClient } from "@supabase/supabase-js";

export type MikrotikConfigPublico = {
  id: string;
  nombre: string;
  host: string;
  api_user: string;
  api_port: number;
  activo: boolean;
  actualizado_en: string;
};

export type TipoAccionMikrotik = "agregar" | "eliminar" | "suspender" | "activar";

// Encola una acción para el Mikrotik. No toca el router directamente:
// solo inserta una fila que el agente local (ver /agente) recogerá y
// aplicará. Si el cliente no tiene ip_address, no hay nada que encolar
// (aún puede existir en el sistema sin estar controlado por el router).
export async function encolarAccionMikrotik(
  supabase: SupabaseClient,
  params: {
    clienteId: string;
    tipo: TipoAccionMikrotik;
    ipAddress: string | null;
    nombre: string;
  }
) {
  const { clienteId, tipo, ipAddress, nombre } = params;
  if (!ipAddress) return; // sin IP asignada, no hay acción que tomar en el router

  await supabase.from("mikrotik_acciones").insert({
    cliente_id: clienteId,
    tipo,
    ip_address: ipAddress,
    nombre,
  });
}

export type RouterEstado = {
  cliente_id: string;
  tipo: TipoAccionMikrotik;
  estado: "pendiente" | "aplicado" | "fallido";
  error: string | null;
  creado_en: string;
  aplicado_en: string | null;
};
