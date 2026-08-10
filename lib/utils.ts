export type Cliente = {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  ip_address: string | null;
  plan: string | null;
  monto_mensual: number;
  dia_pago: 15 | 30;
  estado: "activo" | "suspendido";
  notas: string | null;
  notificaciones_activas: boolean;
  creado_en: string;
  actualizado_en: string;
};

export type Pago = {
  id: string;
  cliente_id: string;
  monto: number;
  fecha_pago: string;
  mes_referencia: string;
  metodo: string | null;
  creado_en: string;
};

export function formatoMoneda(valor: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(valor);
}

export function formatoFecha(fechaISO: string) {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(fechaISO));
}

// 'YYYY-MM' del mes actual, usado como mes_referencia por defecto
export function mesActual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function nombreMes(mesReferencia: string): string {
  const [anio, mes] = mesReferencia.split("-").map(Number);
  const d = new Date(anio, mes - 1, 1);
  return new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(d);
}

export type EstadoPago = "al_dia" | "pendiente" | "por_vencer" | "vencido";

// Enfoque A: estado calculado en el momento (sin cron), a partir de si
// existe un pago con mes_referencia = mes actual y de la cercanía al
// día de corte (15 o 30). Estos mismos umbrales son los que usaría
// más adelante un cron de notificaciones (ver clientes_a_notificar_hoy
// en supabase/schema.sql), así que si cambias el criterio aquí,
// cámbialo también allá.
export function estadoPago(
  clienteId: string,
  diaPago: 15 | 30,
  pagosDelMes: Pago[]
): EstadoPago {
  const pagado = pagosDelMes.some((p) => p.cliente_id === clienteId);
  if (pagado) return "al_dia";

  const hoy = new Date().getDate();
  if (hoy > diaPago) return "vencido";
  if (diaPago - hoy <= 3) return "por_vencer";
  return "pendiente";
}

// Mantiene compatibilidad simple para exportaciones CSV.
export function estaAlDia(clienteId: string, pagosDelMes: Pago[]): boolean {
  return pagosDelMes.some((p) => p.cliente_id === clienteId);
}

// Convierte un arreglo de objetos a un archivo CSV y dispara la descarga en el navegador.
export function descargarCSV(nombreArchivo: string, filas: Record<string, string | number>[]) {
  if (filas.length === 0) return;

  const encabezados = Object.keys(filas[0]);
  const escapar = (valor: string | number) => {
    const texto = String(valor).replace(/"/g, '""');
    return `"${texto}"`;
  };

  const contenido = [
    encabezados.map(escapar).join(","),
    ...filas.map((fila) => encabezados.map((h) => escapar(fila[h] ?? "")).join(",")),
  ].join("\n");

  const blob = new Blob(["\uFEFF" + contenido], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}
