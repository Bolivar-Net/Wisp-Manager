// app/dashboard/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, getEstadoPago } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const supabase = createClient();
  const router = useRouter();
  const [clientes, setClientes] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [filterDia, setFilterDia] = useState<string>('todos');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<any>(null);

  useEffect(() => {
    loadClientes();
  }, []);

  async function loadClientes() {
    setLoading(true);
    const { data } = await supabase
      .from('clientes')
      .select('*, pagos(*)')
      .order('nombre');
    setClientes(data || []);
    setLoading(false);
  }

  const filteredClientes = clientes
    .filter(c => 
      c.nombre.toLowerCase().includes(search.toLowerCase()) ||
      c.ip_address?.includes(search)
    )
    .filter(c => filterDia === 'todos' || c.dia_pago === parseInt(filterDia));

  return (
    <div>
      <h1 className="text-2xl lg:text-3xl font-bold mb-6">📊 Clientes</h1>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <button
          onClick={() => {
            setEditingClient(null);
            setShowModal(true);
          }}
          className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
        >
          + Nuevo Cliente
        </button>

        <div className="flex-1 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="🔍 Buscar por nombre o IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />

          <div className="flex gap-2 overflow-x-auto pb-1">
            {['todos', '15', '30'].map((dia) => (
              <button
                key={dia}
                onClick={() => setFilterDia(dia)}
                className={`
                  px-3 py-1 rounded-lg text-sm font-medium transition-colors whitespace-nowrap
                  ${filterDia === dia
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }
                `}
              >
                {dia === 'todos' ? '📅 Todos' : `Día ${dia}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">Cargando...</div>
      ) : filteredClientes.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No hay clientes</div>
      ) : (
        <>
          {/* ✅ VISTA MÓVIL: Tarjetas */}
          <div className="block md:hidden space-y-4">
            {filteredClientes.map((cliente) => (
              <div key={cliente.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-semibold text-lg">{cliente.nombre}</h3>
                    <p className="text-sm text-gray-400">{cliente.ip_address || 'Sin IP'}</p>
                  </div>
                  <span className={`
                    text-xs px-2 py-1 rounded-full
                    ${cliente.status === 'activo' ? 'bg-green-600' :
                      cliente.status === 'suspendido' ? 'bg-red-600' :
                      'bg-yellow-600'}
                  `}>
                    {cliente.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-400">📞 Teléfono</span>
                    <p className="font-medium">{cliente.telefono || '-'}</p>
                  </div>
                  <div>
                    <span className="text-gray-400">📅 Corte</span>
                    <p className="font-medium">Día {cliente.dia_pago}</p>
                  </div>
                  <div>
                    <span className="text-gray-400">💰 Plan</span>
                    <p className="font-medium">${cliente.plan_price}</p>
                  </div>
                  <div>
                    <span className="text-gray-400">📆 Estado</span>
                    <p className="font-medium">{getEstadoPago(cliente)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-gray-700">
                  <button className="flex-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 rounded-lg text-sm transition-colors">
                    💰 Pagar
                  </button>
                  <button className="flex-1 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors">
                    ✏️ Editar
                  </button>
                  <button className="flex-1 px-3 py-1.5 bg-red-700 hover:bg-red-600 rounded-lg text-sm transition-colors">
                    ⛔ Suspender
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* ✅ VISTA ESCRITORIO: Tabla */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-800">
                <tr>
                  <th className="px-4 py-3 text-left">Cliente</th>
                  <th className="px-4 py-3 text-left">IP</th>
                  <th className="px-4 py-3 text-left">Teléfono</th>
                  <th className="px-4 py-3 text-left">Plan</th>
                  <th className="px-4 py-3 text-left">Corte</th>
                  <th className="px-4 py-3 text-left">Estado</th>
                  <th className="px-4 py-3 text-left">Este mes</th>
                  <th className="px-4 py-3 text-left">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredClientes.map((cliente) => (
                  <tr key={cliente.id} className="border-b border-gray-800 hover:bg-gray-800/50">
                    <td className="px-4 py-3 font-medium">{cliente.nombre}</td>
                    <td className="px-4 py-3 text-gray-400">{cliente.ip_address || '-'}</td>
                    <td className="px-4 py-3">{cliente.telefono || '-'}</td>
                    <td className="px-4 py-3">${cliente.plan_price}</td>
                    <td className="px-4 py-3">Día {cliente.dia_pago}</td>
                    <td className="px-4 py-3">
                      <span className={`
                        text-xs px-2 py-1 rounded-full
                        ${cliente.status === 'activo' ? 'bg-green-600' :
                          cliente.status === 'suspendido' ? 'bg-red-600' :
                          'bg-yellow-600'}
                      `}>
                        {cliente.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">{getEstadoPago(cliente)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        <button className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs transition-colors">
                          ✏️
                        </button>
                        <button className="px-2 py-1 bg-green-700 hover:bg-green-600 rounded text-xs transition-colors">
                          💰
                        </button>
                        <button className="px-2 py-1 bg-red-700 hover:bg-red-600 rounded text-xs transition-colors">
                          ⛔
                        </button>
                      </div>
                    </td>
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