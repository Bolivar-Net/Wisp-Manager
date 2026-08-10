// lib/utils.ts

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

export function estaAlDia(clienteId: string, pagosDelMes: Pago[]): boolean {
  return pagosDelMes.some((p) => p.cliente_id === clienteId);
}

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

// ============================================
// ✅ ALIAS PARA COMPATIBILIDAD CON EL CÓDIGO EXISTENTE
// ============================================

/**
 * Alias de formatoFecha para compatibilidad con el código que usa formatDate
 */
export function formatDate(fechaISO: string | null | undefined): string {
  if (!fechaISO) return '-';
  try {
    return formatoFecha(fechaISO);
  } catch {
    return '-';
  }
}

/**
 * Alias de estadoPago para compatibilidad con el código que usa getEstadoPago
 * Espera un objeto cliente con pagos incluidos
 */
export function getEstadoPago(cliente: any): string {
  if (!cliente) return 'Sin datos';
  
  const pagosDelMes = cliente.pagos || [];
  const estado = estadoPago(cliente.id, cliente.dia_pago as 15 | 30, pagosDelMes);
  
  const estados = {
    'al_dia': 'Al día ✅',
    'pendiente': 'Pendiente ⏳',
    'por_vencer': 'Por vencer ⚠️',
    'vencido': 'Vencido ❌'
  };
  
  return estados[estado] || estado;
}