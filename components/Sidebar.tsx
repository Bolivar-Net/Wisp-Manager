"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SignalMark } from "./SignalMark";

const links = [
  { href: "/dashboard", label: "Clientes" },
  { href: "/dashboard/pagos", label: "Pagos" },
  { href: "/dashboard/configuracion", label: "Configuración" },
];

export function Sidebar({
  userEmail,
  empresaNombre,
}: {
  userEmail: string;
  empresaNombre?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  async function cerrarSesion() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="w-60 shrink-0 border-r border-ink-100 bg-surface flex flex-col justify-between">
      <div>
        <div className="h-16 flex items-center px-6 border-b border-ink-100">
          <SignalMark nombre={empresaNombre} />
        </div>
        <nav className="p-3 space-y-1">
          {links.map((link) => {
            const activo = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  activo
                    ? "bg-signal-100 text-signal-600"
                    : "text-ink-500 hover:bg-ink-100 hover:text-ink-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-ink-100">
        <div className="px-3 py-2 text-xs text-ink-300 truncate">{userEmail}</div>
        <button onClick={cerrarSesion} className="btn-ghost w-full justify-start">
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
