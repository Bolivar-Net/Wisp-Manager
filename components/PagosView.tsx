"use client";

import { useState } from "react";
import { formatoMoneda, formatoFecha, nombreMes, descargarCSV } from "@/lib/utils";

type PagoConCliente = {
  id: string;
  monto: number;
  fecha_pago: string;
  mes_referencia: string;
  metodo: string | null;
  clientes: { nombre: string } | null;
};

type GananciaMes = {
  mes_referencia: string;
  cantidad_pagos: number;
  total: number;
};

type Props = {
  pagosIniciales: PagoConCliente[];
  gananciasPorMes: GananciaMes[];
};

export function PagosView({ pagosIniciales, gananciasPorMes }: Props) {
  const [pagos] = useState(pagosIniciales);

  function exportarGanancias() {
    descargarCSV(
      "ganancias_por_mes.csv",
      gananciasPorMes.map((g) => ({
        Mes: nombreMes(g.mes_referencia),
        "Cantidad de pagos": g.cantidad_pagos,
        Total: g.total,
      }))
    );
  }

  return (
    <div>
      <header className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-900">Pagos</h1>
          <p className="text-sm text-ink-500 mt-1">Historial completo y ganancias por mes</p>
        </div>
        <button onClick={exportarGanancias} className="btn-secondary">
          Exportar ganancias
        </button>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {gananciasPorMes.slice(0, 3).map((g) => (
          <div key={g.mes_referencia} className="card p-5">
            <div className="text-xs font-medium text-ink-500 capitalize">
              {nombreMes(g.mes_referencia)}
            </div>
            <div className="font-display text-2xl font-semibold text-ink-900 mt-1">
              {formatoMoneda(g.total)}
            </div>
            <div className="text-xs text-ink-300 mt-1">{g.cantidad_pagos} pagos</div>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Monto</th>
              <th className="px-4 py-3 font-medium">Fecha de pago</th>
              <th className="px-4 py-3 font-medium">Mes cubierto</th>
              <th className="px-4 py-3 font-medium">Método</th>
            </tr>
          </thead>
          <tbody>
            {pagos.map((pago) => (
              <tr key={pago.id} className="border-b border-ink-100 last:border-0">
                <td className="px-4 py-3 font-medium text-ink-900">
                  {pago.clientes?.nombre ?? "—"}
                </td>
                <td className="px-4 py-3 font-mono text-ink-700">
                  {formatoMoneda(pago.monto)}
                </td>
                <td className="px-4 py-3 text-ink-500">{formatoFecha(pago.fecha_pago)}</td>
                <td className="px-4 py-3 text-ink-500 capitalize">
                  {nombreMes(pago.mes_referencia)}
                </td>
                <td className="px-4 py-3 text-ink-500 capitalize">{pago.metodo ?? "—"}</td>
              </tr>
            ))}

            {pagos.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-ink-300 text-sm">
                  Aún no hay pagos registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
