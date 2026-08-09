"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Empresa } from "@/lib/empresa";
import { MikrotikConfigPublico } from "@/lib/mikrotik";

type Props = {
  empresaInicial: Empresa | null;
  mikrotikConfigInicial: MikrotikConfigPublico | null;
};

export function ConfiguracionView({ empresaInicial, mikrotikConfigInicial }: Props) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Configuración</h1>
        <p className="text-sm text-ink-500 mt-1">
          Datos de la empresa y conexión con el Mikrotik.
        </p>
      </div>

      <EmpresaForm empresaInicial={empresaInicial} />
      <MikrotikForm configInicial={mikrotikConfigInicial} />
    </div>
  );
}

function EmpresaForm({ empresaInicial }: { empresaInicial: Empresa | null }) {
  const supabase = createClient();
  const [form, setForm] = useState({
    nombre: empresaInicial?.nombre ?? "",
    telefono: empresaInicial?.telefono ?? "",
    email: empresaInicial?.email ?? "",
    direccion: empresaInicial?.direccion ?? "",
    logo_url: empresaInicial?.logo_url ?? "",
  });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);

    const payload = {
      nombre: form.nombre.trim(),
      telefono: form.telefono.trim() || null,
      email: form.email.trim() || null,
      direccion: form.direccion.trim() || null,
      logo_url: form.logo_url.trim() || null,
    };

    const { error } = empresaInicial
      ? await supabase.from("empresa").update(payload).eq("id", empresaInicial.id)
      : await supabase.from("empresa").insert(payload);

    setGuardando(false);
    if (error) {
      setMensaje("No se pudo guardar. Intenta de nuevo.");
      return;
    }
    setMensaje("Guardado. El nombre se actualizará en el panel al recargar.");
    // Refresca la página para que el Sidebar/login recojan el nuevo nombre
    // (viven en server components que ya se renderizaron).
    setTimeout(() => window.location.reload(), 600);
  }

  return (
    <section className="card p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900 mb-1">Empresa</h2>
      <p className="text-sm text-ink-500 mb-4">
        Este nombre aparece en el panel y en la pantalla de inicio de sesión.
      </p>

      <form onSubmit={guardar} className="space-y-4">
        <div>
          <label className="label">Nombre de la empresa</label>
          <input
            className="input"
            required
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
            placeholder="Ej: Internet del Valle"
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
            <label className="label">Correo</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label className="label">Dirección</label>
          <input
            className="input"
            value={form.direccion}
            onChange={(e) => setForm({ ...form, direccion: e.target.value })}
          />
        </div>

        <div>
          <label className="label">URL del logo (opcional)</label>
          <input
            className="input"
            value={form.logo_url}
            onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
            placeholder="https://..."
          />
        </div>

        {mensaje && <p className="text-sm text-ink-500">{mensaje}</p>}

        <button type="submit" disabled={guardando} className="btn-primary">
          {guardando ? "Guardando…" : "Guardar empresa"}
        </button>
      </form>
    </section>
  );
}

function MikrotikForm({ configInicial }: { configInicial: MikrotikConfigPublico | null }) {
  const supabase = createClient();
  const [form, setForm] = useState({
    nombre: configInicial?.nombre ?? "Router principal",
    host: configInicial?.host ?? "",
    api_user: configInicial?.api_user ?? "",
    api_port: configInicial?.api_port ?? 5600,
    api_password: "", // nunca se precarga: el panel no puede leer la contraseña actual
  });
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setMensaje(null);
    setError(null);

    if (!configInicial && !form.api_password) {
      setError("La contraseña es obligatoria la primera vez que configuras el router.");
      setGuardando(false);
      return;
    }

    const payload: Record<string, unknown> = {
      nombre: form.nombre.trim(),
      host: form.host.trim(),
      api_user: form.api_user.trim(),
      api_port: Number(form.api_port),
    };
    // Solo se manda la contraseña si el admin escribió una nueva —
    // dejarla vacía significa "no cambiarla".
    if (form.api_password) payload.api_password = form.api_password;

    const { error } = configInicial
      ? await supabase.from("mikrotik_config").update(payload).eq("id", configInicial.id)
      : await supabase.from("mikrotik_config").insert(payload);

    setGuardando(false);
    if (error) {
      setError("No se pudo guardar. Revisa los datos e intenta de nuevo.");
      return;
    }
    setForm({ ...form, api_password: "" });
    setMensaje("Guardado. El agente recogerá el cambio en su próximo ciclo (~15s).");
    setTimeout(() => window.location.reload(), 600);
  }

  return (
    <section className="card p-6">
      <h2 className="font-display text-lg font-semibold text-ink-900 mb-1">Mikrotik</h2>
      <p className="text-sm text-ink-500 mb-4">
        Datos de conexión que usa el agente para aplicar los cambios en el router.
        La contraseña nunca se muestra aquí, solo se reemplaza.
      </p>

      <form onSubmit={guardar} className="space-y-4">
        <div>
          <label className="label">Etiqueta</label>
          <input
            className="input"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Host / IP (ZeroTier)</label>
            <input
              className="input font-mono"
              required
              value={form.host}
              onChange={(e) => setForm({ ...form, host: e.target.value })}
              placeholder="10.235.255.104"
            />
          </div>
          <div>
            <label className="label">Puerto API</label>
            <input
              className="input font-mono"
              type="number"
              required
              value={form.api_port}
              onChange={(e) => setForm({ ...form, api_port: Number(e.target.value) })}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Usuario API</label>
            <input
              className="input"
              required
              value={form.api_user}
              onChange={(e) => setForm({ ...form, api_user: e.target.value })}
            />
          </div>
          <div>
            <label className="label">
              {configInicial ? "Nueva contraseña" : "Contraseña"}
            </label>
            <input
              className="input"
              type="password"
              value={form.api_password}
              onChange={(e) => setForm({ ...form, api_password: e.target.value })}
              placeholder={configInicial ? "Dejar vacío para no cambiarla" : "••••••••"}
            />
          </div>
        </div>

        {configInicial && (
          <p className="text-xs text-ink-300">
            Última actualización:{" "}
            {new Date(configInicial.actualizado_en).toLocaleString("es")}
          </p>
        )}

        {error && (
          <div className="rounded-lg bg-rose-100 px-3 py-2 text-sm text-rose">{error}</div>
        )}
        {mensaje && <p className="text-sm text-ink-500">{mensaje}</p>}

        <button type="submit" disabled={guardando} className="btn-primary">
          {guardando ? "Guardando…" : "Guardar Mikrotik"}
        </button>
      </form>
    </section>
  );
}
