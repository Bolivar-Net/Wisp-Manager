"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Cliente, mesActual } from "@/lib/utils";
import { Modal } from "./Modal";

type Props = {
  cliente: Cliente;
  onClose: () => void;
  onGuardado: () => void;
};

export function PagoModal({ cliente, onClose, onGuardado }: Props) {
  const supabase = createClient();

  const [monto, setMonto] = useState(cliente.monto_mensual);
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [mesReferencia, setMesReferencia] = useState(mesActual());
  const [metodo, setMetodo] = useState("efectivo");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.from("pagos").insert({
      cliente_id: cliente.id, // el pago se registra por ID del cliente
      monto,
      fecha_pago: fecha,
      mes_referencia: mesReferencia,
      metodo,
      registrado_por: user?.id ?? null,
    });

    if (error) {
      setError("No se pudo registrar el pago.");
      setGuardando(false);
      return;
    }

    onGuardado();
  }

  return (
    <Modal onClose={onClose}>
      <h2 className="font-display text-lg font-semibold text-ink-900">Registrar pago</h2>
      <p className="text-sm text-ink-500 mb-4">
        {cliente.nombre} · Día de pago {cliente.dia_pago}
      </p>

      {error && (
        <div className="mb-4 rounded-lg bg-rose-100 px-3 py-2 text-sm text-rose">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Monto (USD)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              className="input"
              value={monto}
              onChange={(e) => setMonto(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="label">Método</label>
            <select
              className="input"
              value={metodo}
              onChange={(e) => setMetodo(e.target.value)}
            >
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
              <option value="tarjeta">Tarjeta</option>
              <option value="otro">Otro</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Fecha del pago</label>
            <input
              type="date"
              required
              className="input"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Mes que cubre</label>
            <input
              type="month"
              required
              className="input"
              value={mesReferencia}
              onChange={(e) => setMesReferencia(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={guardando} className="btn-primary">
            {guardando ? "Guardando…" : "Registrar pago"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
