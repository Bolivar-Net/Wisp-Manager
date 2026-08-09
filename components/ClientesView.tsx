"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Cliente,
  Pago,
  EstadoPago,
  formatoMoneda,
  mesActual,
  estadoPago,
  descargarCSV,
} from "@/lib/utils";
import { ClienteFormModal } from "./ClienteFormModal";
import { PagoModal } from "./PagoModal";
import { ConfirmDialog } from "./ConfirmDialog";
import { encolarAccionMikrotik, RouterEstado } from "@/lib/mikrotik";

type Props = {
  clientesIniciales: Cliente[];
  pagosDelMesIniciales: Pago[];
  routerEstadoInicial: RouterEstado[];
};

type FiltroDia = "todos" | "15" | "30";

export function ClientesView({
  clientesIniciales,
  pagosDelMesIniciales,
  routerEstadoInicial,
}: Props) {
  const supabase = createClient();

  const [clientes, setClientes] = useState<Cliente[]>(clientesIniciales);
  const [pagosDelMes, setPagosDelMes] = useState<Pago[]>(pagosDelMesIniciales);
  const [routerEstado, setRouterEstado] = useState<RouterEstado[]>(routerEstadoInicial);
  const [busqueda, setBusqueda] = useState("");
  const [filtroDia, setFiltroDia] = useState<FiltroDia>("todos");

  const [modalForm, setModalForm] = useState<{ abierto: boolean; cliente: Cliente | null }>({
    abierto: false,
    cliente: null,
  });
  const [modalPago, setModalPago] = useState<Cliente | null>(null);
  const [confirmar, setConfirmar] = useState<{
    tipo: "suspender" | "reactivar" | "eliminar";
    cliente: Cliente;
  } | null>(null);

  const clientesFiltrados = useMemo(() => {
    return clientes.filter((c) => {
      const coincideBusqueda = c.nombre.toLowerCase().includes(busqueda.toLowerCase());
      const coincideDia = filtroDia === "todos" || c.dia_pago === Number(filtroDia);
      return coincideBusqueda && coincideDia;
    });
  }, [clientes, busqueda, filtroDia]);

  async function refrescarClientes() {
    const { data } = await supabase.from("clientes").select("*").order("nombre");
    setClientes(data ?? []);
  }

  async function refrescarPagosDelMes() {
    const { data } = await supabase
      .from("pagos")
      .select("*")
      .eq("mes_referencia", mesActual());
    setPagosDelMes(data ?? []);
  }

  async function refrescarRouterEstado() {
    const { data } = await supabase.from("clientes_router_estado").select("*");
    setRouterEstado(data ?? []);
  }

  async function cambiarEstado(cliente: Cliente, nuevoEstado: "activo" | "suspendido") {
    await supabase.from("clientes").update({ estado: nuevoEstado }).eq("id", cliente.id);
    if (cliente.ip_address) {
      await encolarAccionMikrotik(supabase, {
        clienteId: cliente.id,
        tipo: nuevoEstado === "suspendido" ? "suspender" : "activar",
        ipAddress: cliente.ip_address,
        nombre: cliente.nombre,
      });
    }
    setConfirmar(null);
    refrescarClientes();
    refrescarRouterEstado();
  }

  async function eliminarCliente(cliente: Cliente) {
    if (cliente.ip_address) {
      // Encolar ANTES de borrar: la fila queda con cliente_id en null
      // por el on delete set null, pero el agente ya sabe qué IP limpiar.
      await encolarAccionMikrotik(supabase, {
        clienteId: cliente.id,
        tipo: "eliminar",
        ipAddress: cliente.ip_address,
        nombre: cliente.nombre,
      });
    }
    await supabase.from("clientes").delete().eq("id", cliente.id);
    setConfirmar(null);
    refrescarClientes();
  }

  function exportarClientes() {
    descargarCSV(
      `clientes_${mesActual()}.csv`,
      clientesFiltrados.map((c) => ({
        Nombre: c.nombre,
        Teléfono: c.telefono ?? "",
        Email: c.email ?? "",
        Plan: c.plan ?? "",
        "Monto mensual": c.monto_mensual,
        "Día de pago": c.dia_pago,
        Estado: c.estado,
        "Estado de pago este mes": {
          al_dia: "Al día",
          pendiente: "Pendiente",
          por_vencer: "Por vencer",
          vencido: "Vencido",
        }[estadoPago(c.id, c.dia_pago, pagosDelMes)],
      }))
    );
  }

  async function exportarGanancias() {
    const { data } = await supabase
      .from("ganancias_por_mes")
      .select("*")
      .order("mes_referencia", { ascending: false });

    descargarCSV(
      "ganancias_por_mes.csv",
      (data ?? []).map((g) => ({
        Mes: g.mes_referencia,
        "Cantidad de pagos": g.cantidad_pagos,
        Total: g.total,
      }))
    );
  }

  return (
    <div>
      <header className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-900">Clientes</h1>
          <p className="text-sm text-ink-500 mt-1">
            {clientes.length} clientes registrados · {clientesFiltrados.length} mostrados
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportarClientes} className="btn-secondary">
            Exportar clientes
          </button>
          <button onClick={exportarGanancias} className="btn-secondary">
            Exportar ganancias
          </button>
          <button
            onClick={() => setModalForm({ abierto: true, cliente: null })}
            className="btn-primary"
          >
            + Nuevo cliente
          </button>
        </div>
      </header>

      <div className="flex gap-3 mb-4 flex-wrap">
        <input
          type="search"
          placeholder="Buscar cliente por nombre…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="input max-w-xs"
        />
        <div className="flex rounded-lg border border-ink-200 overflow-hidden">
          {(["todos", "15", "30"] as FiltroDia[]).map((opcion) => (
            <button
              key={opcion}
              onClick={() => setFiltroDia(opcion)}
              className={`px-3 py-2 text-sm font-medium transition-colors ${
                filtroDia === opcion
                  ? "bg-ink-900 text-white"
                  : "bg-surface text-ink-500 hover:bg-ink-100"
              }`}
            >
              {opcion === "todos" ? "Todos" : `Día ${opcion}`}
            </button>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-100 text-left text-xs text-ink-500">
              <th className="px-4 py-3 font-medium">Cliente</th>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 font-medium">Monto</th>
              <th className="px-4 py-3 font-medium">Día de pago</th>
              <th className="px-4 py-3 font-medium">Este mes</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Router</th>
              <th className="px-4 py-3 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {clientesFiltrados.map((cliente) => (
              <tr key={cliente.id} className="border-b border-ink-100 last:border-0">
                <td className="px-4 py-3">
                  <div className="font-medium text-ink-900">{cliente.nombre}</div>
                  <div className="text-xs text-ink-300">{cliente.telefono}</div>
                </td>
                <td className="px-4 py-3 text-ink-500">{cliente.plan ?? "—"}</td>
                <td className="px-4 py-3 font-mono text-ink-700">
                  {formatoMoneda(cliente.monto_mensual)}
                </td>
                <td className="px-4 py-3 text-ink-500">Día {cliente.dia_pago}</td>
                <td className="px-4 py-3">
                  <EstadoPagoBadge estado={estadoPago(cliente.id, cliente.dia_pago, pagosDelMes)} />
                </td>
                <td className="px-4 py-3">
                  {cliente.estado === "activo" ? (
                    <span className="badge-active">Activo</span>
                  ) : (
                    <span className="badge-suspended">Suspendido</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <RouterBadge
                    ipAddress={cliente.ip_address}
                    accion={routerEstado.find((r) => r.cliente_id === cliente.id)}
                  />
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      onClick={() => setModalPago(cliente)}
                      className="btn-ghost !px-2 !py-1 text-xs"
                    >
                      Registrar pago
                    </button>
                    <button
                      onClick={() => setModalForm({ abierto: true, cliente })}
                      className="btn-ghost !px-2 !py-1 text-xs"
                    >
                      Editar
                    </button>
                    {cliente.estado === "activo" ? (
                      <button
                        onClick={() => setConfirmar({ tipo: "suspender", cliente })}
                        className="btn-ghost !px-2 !py-1 text-xs"
                      >
                        Suspender
                      </button>
                    ) : (
                      <button
                        onClick={() => setConfirmar({ tipo: "reactivar", cliente })}
                        className="btn-ghost !px-2 !py-1 text-xs"
                      >
                        Reactivar
                      </button>
                    )}
                    <button
                      onClick={() => setConfirmar({ tipo: "eliminar", cliente })}
                      className="btn-ghost !px-2 !py-1 text-xs text-rose hover:bg-rose-100"
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {clientesFiltrados.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-ink-300 text-sm">
                  No hay clientes que coincidan con la búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalForm.abierto && (
        <ClienteFormModal
          cliente={modalForm.cliente}
          onClose={() => setModalForm({ abierto: false, cliente: null })}
          onGuardado={() => {
            setModalForm({ abierto: false, cliente: null });
            refrescarClientes();
            refrescarRouterEstado();
          }}
        />
      )}

      {modalPago && (
        <PagoModal
          cliente={modalPago}
          onClose={() => setModalPago(null)}
          onGuardado={() => {
            setModalPago(null);
            refrescarPagosDelMes();
          }}
        />
      )}

      {confirmar && (
        <ConfirmDialog
          titulo={
            confirmar.tipo === "eliminar"
              ? `¿Eliminar a ${confirmar.cliente.nombre}?`
              : confirmar.tipo === "suspender"
              ? `¿Suspender a ${confirmar.cliente.nombre}?`
              : `¿Reactivar a ${confirmar.cliente.nombre}?`
          }
          descripcion={
            confirmar.tipo === "eliminar"
              ? "Esta acción no se puede deshacer. Se eliminarán también sus pagos registrados."
              : confirmar.tipo === "suspender"
              ? "El cliente pasará a estado suspendido. Puedes reactivarlo cuando quieras."
              : "El cliente volverá a estado activo."
          }
          textoConfirmar={
            confirmar.tipo === "eliminar"
              ? "Eliminar"
              : confirmar.tipo === "suspender"
              ? "Suspender"
              : "Reactivar"
          }
          peligroso={confirmar.tipo === "eliminar"}
          onCancelar={() => setConfirmar(null)}
          onConfirmar={() => {
            if (confirmar.tipo === "eliminar") eliminarCliente(confirmar.cliente);
            else if (confirmar.tipo === "suspender") cambiarEstado(confirmar.cliente, "suspendido");
            else cambiarEstado(confirmar.cliente, "activo");
          }}
        />
      )}
    </div>
  );
}

function EstadoPagoBadge({ estado }: { estado: EstadoPago }) {
  switch (estado) {
    case "al_dia":
      return <span className="badge-active">Al día</span>;
    case "por_vencer":
      return <span className="badge-pending">Por vencer</span>;
    case "vencido":
      return <span className="badge-suspended">Vencido</span>;
    default:
      return <span className="badge-neutral">Pendiente</span>;
  }
}

function RouterBadge({
  ipAddress,
  accion,
}: {
  ipAddress: string | null;
  accion: RouterEstado | undefined;
}) {
  if (!ipAddress) return <span className="text-xs text-ink-300">Sin IP</span>;
  if (!accion) return <span className="badge-neutral">Sin cambios</span>;
  if (accion.estado === "aplicado") return <span className="badge-active">Sincronizado</span>;
  if (accion.estado === "fallido")
    return (
      <span className="badge-suspended" title={accion.error ?? ""}>
        Falló
      </span>
    );
  return <span className="badge-pending">Aplicando…</span>;
}
