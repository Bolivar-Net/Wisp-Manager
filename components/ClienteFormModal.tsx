"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Cliente } from "@/lib/utils";
import { encolarAccionMikrotik } from "@/lib/mikrotik";
import { Modal } from "./Modal";

type Props = {
  cliente: Cliente | null; // null = creando uno nuevo
  onClose: () => void;
  onGuardado: () => void;
};

export function ClienteFormModal({ cliente, onClose, onGuardado }: Props) {
  const supabase = createClient();
  const esEdicion = cliente !== null;

  const [form, setForm] = useState({
    nombre: cliente?.nombre ?? "",
    telefono: cliente?.telefono ?? "",
    email: cliente?.email ?? "",
    direccion: cliente?.direccion ?? "",
    ip_address: cliente?.ip_address ?? "",
    plan: cliente?.plan ?? "",
    monto_mensual: cliente?.monto_mensual ?? 0,
    dia_pago: cliente?.dia_pago ?? 15,
    notas: cliente?.notas ?? "",
    notificaciones_activas: cliente?.notificaciones_activas ?? true,
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);

    const payload = {
      ...form,
      monto_mensual: Number(form.monto_mensual),
      ip_address: form.ip_address.trim() || null, // "" rompería el unique de la columna
    };

    const ipAnterior = cliente?.ip_address ?? null;
    const ipNueva = payload.ip_address;

    const { data, error } = esEdicion
      ? await supabase.from("clientes").update(payload).eq("id", cliente!.id).select().single()
      : await supabase
          .from("clientes")
          .insert({ ...payload, estado: "activo" })
          .select()
          .single();

    if (error || !data) {
      const esIpDuplicada = error?.code === "23505"; // unique_violation en Postgres
      setError(
        esIpDuplicada
          ? "Esa IP ya está asignada a otro cliente."
          : `No se pudo guardar: ${error?.message ?? "error desconocido"}`
      );
      setGuardando(false);
      return;
    }

    // Si la IP cambió, avisamos al agente del Mikrotik para que limpie
    // la anterior y aplique la nueva (respetando si el cliente está
    // activo o suspendido). Si no hay IP, no se encola nada.
    if (ipAnterior && ipAnterior !== ipNueva) {
      await encolarAccionMikrotik(supabase, {
        clienteId: data.id,
        tipo: "eliminar",
        ipAddress: ipAnterior,
        nombre: data.nombre,
      });
    }
    if (ipNueva && ipAnterior !== ipNueva) {
      await encolarAccionMikrotik(supabase, {
        clienteId: data.id,
        tipo: data.estado === "suspendido" ? "suspender" : "agregar",
        ipAddress: ipNueva,
        nombre: data.nombre,
      });
    }

    onGuardado();
  }

  return (
    <Modal onClose={onClose}>
      <h2 className="font-display text-lg font-semibold text-ink-900 mb-4">
        {esEdicion ? "Editar cliente" : "Nuevo cliente"}
      </h2>

      {error && (
        <div className="mb-4 rounded-lg bg-rose-100 px-3 py-2 text-sm text-rose">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">Nombre completo</label>
          <input
            required
            className="input"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Teléfono</label>
            <input
              className="input"
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Dirección</label>
            <input
              className="input"
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
            />
          </div>
          <div>
            <label className="label">IP asignada (Mikrotik)</label>
            <input
              className="input font-mono"
              placeholder="192.168.10.25"
              value={form.ip_address}
              onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Plan</label>
            <input
              className="input"
              placeholder="ej: Fibra 50 Mbps"
              value={form.plan}
              onChange={(e) => setForm({ ...form, plan: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Monto mensual (USD)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              className="input"
              value={form.monto_mensual}
              onChange={(e) => setForm({ ...form, monto_mensual: Number(e.target.value) })}
            />
          </div>
        </div>

        <div>
          <label className="label">Día de pago</label>
          <div className="flex gap-2">
            {([15, 30] as const).map((dia) => (
              <button
                key={dia}
                type="button"
                onClick={() => setForm({ ...form, dia_pago: dia })}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  form.dia_pago === dia
                    ? "border-signal bg-signal-100 text-signal-600"
                    : "border-ink-200 text-ink-500 hover:bg-ink-100"
                }`}
              >
                Día {dia}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Notas</label>
          <textarea
            className="input"
            rows={2}
            value={form.notas}
            onChange={(e) => setForm({ ...form, notas: e.target.value })}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={form.notificaciones_activas}
            onChange={(e) =>
              setForm({ ...form, notificaciones_activas: e.target.checked })
            }
            className="rounded border-ink-200 text-signal focus:ring-signal"
          />
          Recibir recordatorios de pago (cuando se activen)
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={guardando} className="btn-primary">
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
