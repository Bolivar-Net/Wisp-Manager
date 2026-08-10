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

  // ✅ FUNCIONES PARA LOS BOTONES
  async function handleDelete(id: string) {
    if (!confirm('¿Eliminar este cliente?')) return;
    await supabase.from('clientes').delete().eq('id', id);
    loadClientes();
  }

  async function handleToggleStatus(id: string, currentStatus: string) {
    const newStatus = currentStatus === 'activo' ? 'suspendido' : 'activo';
    await supabase.from('clientes').update({ estado: newStatus }).eq('id', id);
    loadClientes();
  }

  function handleEdit(cliente: any) {
    setEditingClient(cliente);
    setShowModal(true);
  }

  function handlePagar(cliente: any) {
    router.push(`/dashboard/pagos?cliente=${cliente.id}`);
  }

  return (
    <div>
      <h1 className="text-2xl lg:text-3xl font-bold mb-6">📊 Clientes</h1>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <button
          onClick={() => {
            setEditingClient(null);
            setShowModal(true);
          }}
          className="w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors text-white"
        >
          + Nuevo Cliente
        </button>

        <div className="flex-1 flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="🔍 Buscar por nombre o IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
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
                    <h3 className="font-semibold text-lg text-white">{cliente.nombre}</h3>
                    <p className="text-sm text-gray-400">{cliente.ip_address || 'Sin IP'}</p>
                  </div>
                  <span className={`
                    text-xs px-2 py-1 rounded-full
                    ${cliente.estado === 'activo' ? 'bg-green-600' :
                      cliente.estado === 'suspendido' ? 'bg-red-600' :
                      'bg-yellow-600'}
                  `}>
                    {cliente.estado || 'activo'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-400">📞 Teléfono</span>
                    <p className="font-medium text-white">{cliente.telefono || '-'}</p>
                  </div>
                  <div>
                    <span className="text-gray-400">📅 Corte</span>
                    <p className="font-medium text-white">Día {cliente.dia_pago}</p>
                  </div>
                  <div>
                    <span className="text-gray-400">💰 Plan</span>
                    <p className="font-medium text-white">${cliente.monto_mensual}</p>
                  </div>
                  <div>
                    <span className="text-gray-400">📆 Estado</span>
                    <p className="font-medium text-white">{getEstadoPago(cliente)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-gray-700">
                  <button
                    onClick={() => handlePagar(cliente)}
                    className="flex-1 px-3 py-1.5 bg-green-600 hover:bg-green-500 rounded-lg text-sm transition-colors text-white"
                  >
                    💰 Pagar
                  </button>
                  <button
                    onClick={() => handleEdit(cliente)}
                    className="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-sm transition-colors text-white"
                  >
                    ✏️ Editar
                  </button>
                  <button
                    onClick={() => handleToggleStatus(cliente.id, cliente.estado)}
                    className={`flex-1 px-3 py-1.5 rounded-lg text-sm transition-colors text-white ${
                      cliente.estado === 'activo' 
                        ? 'bg-yellow-600 hover:bg-yellow-500' 
                        : 'bg-green-600 hover:bg-green-500'
                    }`}
                  >
                    {cliente.estado === 'activo' ? '⛔ Suspender' : '✅ Activar'}
                  </button>
                  <button
                    onClick={() => handleDelete(cliente.id)}
                    className="flex-1 px-3 py-1.5 bg-red-600 hover:bg-red-500 rounded-lg text-sm transition-colors text-white"
                  >
                    🗑️ Eliminar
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
                  <th className="px-4 py-3 text-left text-gray-400">Cliente</th>
                  <th className="px-4 py-3 text-left text-gray-400">IP</th>
                  <th className="px-4 py-3 text-left text-gray-400">Teléfono</th>
                  <th className="px-4 py-3 text-left text-gray-400">Plan</th>
                  <th className="px-4 py-3 text-left text-gray-400">Corte</th>
                  <th className="px-4 py-3 text-left text-gray-400">Estado</th>
                  <th className="px-4 py-3 text-left text-gray-400">Este mes</th>
                  <th className="px-4 py-3 text-left text-gray-400">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredClientes.map((cliente) => (
                  <tr key={cliente.id} className="border-b border-gray-800 hover:bg-gray-800/50">
                    <td className="px-4 py-3 font-medium text-white">{cliente.nombre}</td>
                    <td className="px-4 py-3 text-gray-400">{cliente.ip_address || '-'}</td>
                    <td className="px-4 py-3 text-gray-300">{cliente.telefono || '-'}</td>
                    <td className="px-4 py-3 text-gray-300">${cliente.monto_mensual}</td>
                    <td className="px-4 py-3 text-gray-300">Día {cliente.dia_pago}</td>
                    <td className="px-4 py-3">
                      <span className={`
                        text-xs px-2 py-1 rounded-full
                        ${cliente.estado === 'activo' ? 'bg-green-600' :
                          cliente.estado === 'suspendido' ? 'bg-red-600' :
                          'bg-yellow-600'}
                      `}>
                        {cliente.estado || 'activo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-300">{getEstadoPago(cliente)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        <button
                          onClick={() => handlePagar(cliente)}
                          className="px-2 py-1 bg-green-600 hover:bg-green-500 rounded text-xs transition-colors text-white"
                          title="Pagar"
                        >
                          💰
                        </button>
                        <button
                          onClick={() => handleEdit(cliente)}
                          className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs transition-colors text-white"
                          title="Editar"
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => handleToggleStatus(cliente.id, cliente.estado)}
                          className={`px-2 py-1 rounded text-xs transition-colors text-white ${
                            cliente.estado === 'activo' 
                              ? 'bg-yellow-600 hover:bg-yellow-500' 
                              : 'bg-green-600 hover:bg-green-500'
                          }`}
                          title={cliente.estado === 'activo' ? 'Suspender' : 'Activar'}
                        >
                          {cliente.estado === 'activo' ? '⛔' : '✅'}
                        </button>
                        <button
                          onClick={() => handleDelete(cliente.id)}
                          className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs transition-colors text-white"
                          title="Eliminar"
                        >
                          🗑️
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

      {/* Modal de cliente */}
      {showModal && (
        <ClientModal
          cliente={editingClient}
          onClose={() => {
            setShowModal(false);
            setEditingClient(null);
          }}
          onSave={() => {
            setShowModal(false);
            setEditingClient(null);
            loadClientes();
          }}
        />
      )}
    </div>
  );
}

// ✅ COMPONENTE MODAL
function ClientModal({ cliente, onClose, onSave }: any) {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const form = e.target as HTMLFormElement;
    const data = {
      nombre: (form.nombre as any).value,
      telefono: (form.telefono as any).value || null,
      ip_address: (form.ip_address as any).value || null,
      plan: (form.plan as any).value || 'Residencial',
      monto_mensual: parseFloat((form.monto_mensual as any).value) || 40,
      dia_pago: parseInt((form.dia_pago as any).value) || 30,
      estado: 'activo',
    };

    if (cliente) {
      await supabase.from('clientes').update(data).eq('id', cliente.id);
    } else {
      await supabase.from('clientes').insert(data);
    }
    setLoading(false);
    onSave();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="bg-gray-800 rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-white">
              {cliente ? '✏️ Editar Cliente' : '➕ Nuevo Cliente'}
            </h2>
            <button onClick={onClose} className="text-2xl text-gray-400 hover:text-white">
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Nombre *</label>
              <input
                name="nombre"
                defaultValue={cliente?.nombre || ''}
                required
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Teléfono</label>
              <input
                name="telefono"
                defaultValue={cliente?.telefono || ''}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">IP Asignada</label>
              <input
                name="ip_address"
                defaultValue={cliente?.ip_address || ''}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Plan</label>
                <input
                  name="plan"
                  defaultValue={cliente?.plan || 'Residencial'}
                  className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Monto ($)</label>
                <input
                  name="monto_mensual"
                  type="number"
                  step="0.01"
                  defaultValue={cliente?.monto_mensual || 40}
                  className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Día Corte</label>
              <select
                name="dia_pago"
                defaultValue={cliente?.dia_pago || 30}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-white"
              >
                <option value="15">Día 15</option>
                <option value="30">Día 30</option>
              </select>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors disabled:opacity-50 text-white"
              >
                {loading ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}