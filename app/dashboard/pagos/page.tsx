// app/dashboard/pagos/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatDate } from '@/lib/utils';

export default function PagosPage() {
  const supabase = createClient();
  const [pagos, setPagos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, totalUSD: 0 });

  useEffect(() => {
    loadPagos();
  }, []);

  async function loadPagos() {
    setLoading(true);
    const { data } = await supabase
      .from('pagos')
      .select('*, clientes(nombre)')
      .order('fecha_pago', { ascending: false });
    setPagos(data || []);
    
    const total = data?.reduce((acc, p) => acc + p.monto, 0) || 0;
    setStats({ total, totalUSD: total });
    setLoading(false);
  }

  return (
    <div>
      <h1 className="text-2xl lg:text-3xl font-bold mb-6">💰 Pagos</h1>

      {/* Tarjetas de estadísticas - responsive */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
          <p className="text-sm text-gray-400">Total Pagos</p>
          <p className="text-2xl font-bold">{pagos.length}</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
          <p className="text-sm text-gray-400">Total Recaudado</p>
          <p className="text-2xl font-bold text-green-400">${stats.totalUSD.toFixed(2)}</p>
        </div>
        <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
          <p className="text-sm text-gray-400">Este Mes</p>
          <p className="text-2xl font-bold text-blue-400">
            ${pagos.filter(p => new Date(p.fecha_pago).getMonth() === new Date().getMonth())
              .reduce((acc, p) => acc + p.monto, 0).toFixed(2)}
          </p>
        </div>
        <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
          <p className="text-sm text-gray-400">Promedio</p>
          <p className="text-2xl font-bold text-purple-400">
            ${pagos.length > 0 ? (stats.totalUSD / pagos.length).toFixed(2) : '0.00'}
          </p>
        </div>
      </div>

      {/* Tabla responsive */}
      {loading ? (
        <div className="text-center py-12 text-gray-500">Cargando...</div>
      ) : pagos.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No hay pagos registrados</div>
      ) : (
        <>
          {/* Vista móvil: Tarjetas */}
          <div className="block md:hidden space-y-3">
            {pagos.slice(0, 20).map((pago) => (
              <div key={pago.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold">{pago.clientes?.nombre || 'N/A'}</p>
                    <p className="text-sm text-gray-400">{formatDate(pago.fecha_pago)}</p>
                  </div>
                  <p className="text-lg font-bold text-green-400">${pago.monto.toFixed(2)}</p>
                </div>
                <div className="text-sm text-gray-400 mt-2">
                  <span>📅 {pago.mes_referencia}</span>
                  <span className="mx-2">•</span>
                  <span>💳 {pago.metodo_pago || 'Efectivo'}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Vista escritorio: Tabla */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left">Cliente</th>
                  <th className="px-4 py-3 text-left">Monto</th>
                  <th className="px-4 py-3 text-left">Fecha</th>
                  <th className="px-4 py-3 text-left">Mes</th>
                  <th className="px-4 py-3 text-left">Método</th>
                </tr>
              </thead>
              <tbody>
                {pagos.slice(0, 50).map((pago) => (
                  <tr key={pago.id} className="border-b border-gray-800 hover:bg-gray-800/50">
                    <td className="px-4 py-3">{pago.clientes?.nombre || 'N/A'}</td>
                    <td className="px-4 py-3 font-medium text-green-400">${pago.monto.toFixed(2)}</td>
                    <td className="px-4 py-3">{formatDate(pago.fecha_pago)}</td>
                    <td className="px-4 py-3">{pago.mes_referencia}</td>
                    <td className="px-4 py-3">{pago.metodo_pago || 'Efectivo'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}