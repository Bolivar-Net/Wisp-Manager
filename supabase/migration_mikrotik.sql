-- ============================================================
-- Migración: integración con Mikrotik (+ columnas de notificaciones
-- por si tu base es de antes de esa parte).
-- Seguro de ejecutar aunque ya tengas datos: todo usa
-- "if not exists" / "or replace", así que no rompe nada existente.
-- Ejecutar en: Supabase Dashboard > SQL Editor > New query
-- ============================================================

-- Columnas nuevas en clientes (no-ops si ya existen)
alter table public.clientes
  add column if not exists ip_address text unique;

alter table public.clientes
  add column if not exists notificaciones_activas boolean not null default true;

-- ------------------------------------------------------------
-- Notificaciones futuras (si aún no se había ejecutado)
-- ------------------------------------------------------------
create table if not exists public.notificaciones_log (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  canal text not null check (canal in ('whatsapp', 'email')),
  tipo text not null check (tipo in ('recordatorio', 'vencido')),
  mes_referencia char(7) not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviado', 'fallido')),
  enviado_en timestamptz,
  creado_en timestamptz not null default now()
);

create index if not exists idx_notif_cliente on public.notificaciones_log (cliente_id);
create index if not exists idx_notif_mes on public.notificaciones_log (mes_referencia);

alter table public.notificaciones_log enable row level security;

drop policy if exists "notif_select_autenticados" on public.notificaciones_log;
create policy "notif_select_autenticados" on public.notificaciones_log
  for select using (auth.role() = 'authenticated');

drop policy if exists "notif_insert_autenticados" on public.notificaciones_log;
create policy "notif_insert_autenticados" on public.notificaciones_log
  for insert with check (auth.role() = 'authenticated' or auth.role() = 'service_role');

create or replace view public.clientes_a_notificar_hoy as
select
  c.*,
  case
    when extract(day from current_date)::int > c.dia_pago then 'vencido'
    else 'recordatorio'
  end as tipo_sugerido
from public.clientes c
left join public.pagos p
  on p.cliente_id = c.id
  and p.mes_referencia = to_char(current_date, 'YYYY-MM')
where c.estado = 'activo'
  and c.notificaciones_activas = true
  and p.id is null
  and extract(day from current_date)::int >= c.dia_pago - 3;

-- ------------------------------------------------------------
-- Integración con Mikrotik: cola de acciones + agente local
-- ------------------------------------------------------------
create table if not exists public.mikrotik_acciones (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.clientes(id) on delete set null,
  tipo text not null check (tipo in ('agregar', 'eliminar', 'suspender', 'activar')),
  ip_address text not null,
  nombre text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aplicado', 'fallido')),
  intentos smallint not null default 0,
  error text,
  creado_en timestamptz not null default now(),
  aplicado_en timestamptz
);

create index if not exists idx_mikrotik_estado on public.mikrotik_acciones (estado);
create index if not exists idx_mikrotik_cliente on public.mikrotik_acciones (cliente_id);

alter table public.mikrotik_acciones enable row level security;

drop policy if exists "mikrotik_select_autenticados" on public.mikrotik_acciones;
create policy "mikrotik_select_autenticados" on public.mikrotik_acciones
  for select using (auth.role() = 'authenticated');

drop policy if exists "mikrotik_insert_autenticados" on public.mikrotik_acciones;
create policy "mikrotik_insert_autenticados" on public.mikrotik_acciones
  for insert with check (auth.role() = 'authenticated');

create or replace view public.clientes_router_estado as
select distinct on (cliente_id)
  cliente_id, tipo, estado, error, creado_en, aplicado_en
from public.mikrotik_acciones
where cliente_id is not null
order by cliente_id, creado_en desc;
