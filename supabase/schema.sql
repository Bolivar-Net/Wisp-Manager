-- ============================================================
-- Nodo — Esquema de base de datos
-- Ejecutar en Supabase: Dashboard > SQL Editor > New query
-- ============================================================

-- Extensión para generar UUIDs
create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Tabla: clientes
-- ------------------------------------------------------------
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text,
  email text,
  direccion text,
  ip_address text unique, -- IP asignada al cliente en la red (usada para el address-list del Mikrotik)
  plan text,                 -- ej: "10 Mbps", "Fibra 50 Mbps"
  monto_mensual numeric(10,2) not null default 0,
  dia_pago smallint not null check (dia_pago in (15, 30)),
  estado text not null default 'activo' check (estado in ('activo', 'suspendido')),
  notas text,
  notificaciones_activas boolean not null default true, -- opt-in para recordatorios futuros (WhatsApp/correo)
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists idx_clientes_nombre on public.clientes using gin (to_tsvector('spanish', nombre));
create index if not exists idx_clientes_dia_pago on public.clientes (dia_pago);
create index if not exists idx_clientes_estado on public.clientes (estado);

-- ------------------------------------------------------------
-- Tabla: pagos (ledger — un registro por pago, nunca se sobrescribe)
-- ------------------------------------------------------------
create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  monto numeric(10,2) not null,
  fecha_pago date not null default current_date,
  mes_referencia char(7) not null, -- formato 'YYYY-MM', el mes que este pago cubre
  metodo text,                     -- ej: "efectivo", "transferencia"
  registrado_por uuid references auth.users(id),
  creado_en timestamptz not null default now()
);

create index if not exists idx_pagos_cliente on public.pagos (cliente_id);
create index if not exists idx_pagos_mes on public.pagos (mes_referencia);
create index if not exists idx_pagos_fecha on public.pagos (fecha_pago);

-- ------------------------------------------------------------
-- Trigger: mantener actualizado_en al día en clientes
-- ------------------------------------------------------------
create or replace function public.set_actualizado_en()
returns trigger as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_clientes_actualizado on public.clientes;
create trigger trg_clientes_actualizado
  before update on public.clientes
  for each row execute function public.set_actualizado_en();

-- ------------------------------------------------------------
-- Row Level Security: solo usuarios autenticados (staff) acceden
-- ------------------------------------------------------------
alter table public.clientes enable row level security;
alter table public.pagos enable row level security;

drop policy if exists "clientes_select_autenticados" on public.clientes;
create policy "clientes_select_autenticados" on public.clientes
  for select using (auth.role() = 'authenticated');

drop policy if exists "clientes_insert_autenticados" on public.clientes;
create policy "clientes_insert_autenticados" on public.clientes
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "clientes_update_autenticados" on public.clientes;
create policy "clientes_update_autenticados" on public.clientes
  for update using (auth.role() = 'authenticated');

drop policy if exists "clientes_delete_autenticados" on public.clientes;
create policy "clientes_delete_autenticados" on public.clientes
  for delete using (auth.role() = 'authenticated');

drop policy if exists "pagos_select_autenticados" on public.pagos;
create policy "pagos_select_autenticados" on public.pagos
  for select using (auth.role() = 'authenticated');

drop policy if exists "pagos_insert_autenticados" on public.pagos;
create policy "pagos_insert_autenticados" on public.pagos
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "pagos_delete_autenticados" on public.pagos;
create policy "pagos_delete_autenticados" on public.pagos
  for delete using (auth.role() = 'authenticated');

-- ------------------------------------------------------------
-- Vista: ganancias agregadas por mes (usada para exportar)
-- ------------------------------------------------------------
create or replace view public.ganancias_por_mes as
select
  mes_referencia,
  count(*) as cantidad_pagos,
  sum(monto) as total
from public.pagos
group by mes_referencia
order by mes_referencia desc;

-- ============================================================
-- Preparado para notificaciones automáticas (WhatsApp / correo)
-- ============================================================
-- Nada de esto se usa todavía desde la app: no hay cron ni envíos
-- reales. Solo se deja el modelo listo para que, cuando se quiera
-- activar, sea agregar un job (Vercel Cron / pg_cron) que lea la
-- vista de abajo y escriba en esta tabla — sin tocar clientes,
-- pagos, ni la lógica de estado de pago (Enfoque A) ya construida.

-- Log de envíos (una fila por notificación intentada)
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

-- Vista: clientes que deberían recibir un recordatorio HOY
-- (activos, con notificaciones habilitadas, sin pago del mes actual).
-- El futuro cron solo hace: select * from clientes_a_notificar_hoy;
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

-- ============================================================
-- Empresa (single-tenant: una sola fila con los datos del negocio)
-- ============================================================
create table if not exists public.empresa (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  logo_url text,
  telefono text,
  email text,
  direccion text,
  actualizado_en timestamptz not null default now()
);

alter table public.empresa enable row level security;

drop policy if exists "empresa_select_autenticados" on public.empresa;
create policy "empresa_select_autenticados" on public.empresa
  for select using (auth.role() = 'authenticated');

drop policy if exists "empresa_insert_autenticados" on public.empresa;
create policy "empresa_insert_autenticados" on public.empresa
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "empresa_update_autenticados" on public.empresa;
create policy "empresa_update_autenticados" on public.empresa
  for update using (auth.role() = 'authenticated');

drop trigger if exists trg_empresa_actualizado on public.empresa;
create trigger trg_empresa_actualizado
  before update on public.empresa
  for each row execute function public.set_actualizado_en();

-- ============================================================
-- Configuración del Mikrotik (host, usuario API, puerto, password)
-- ============================================================
-- Vive en la base de datos (no en el .env del agente) para que se pueda
-- cambiar desde el panel sin tocar el servidor donde corre el agente.
create table if not exists public.mikrotik_config (
  id uuid primary key default gen_random_uuid(),
  nombre text not null default 'Router principal',
  host text not null,
  api_user text not null,
  api_password text not null,
  api_port integer not null default 5600,
  activo boolean not null default true,
  actualizado_en timestamptz not null default now()
);

alter table public.mikrotik_config enable row level security;

-- A propósito: SIN policy de SELECT para 'authenticated'. La contraseña
-- del Mikrotik no debe poder leerse desde el navegador bajo ningún caso.
-- Solo el agente (con la service_role key, que bypasea RLS) puede leerla.
-- El panel escribe (insert/update) pero lee los datos no sensibles a
-- través de la vista mikrotik_config_publico de abajo.

drop policy if exists "mikrotik_config_insert_autenticados" on public.mikrotik_config;
create policy "mikrotik_config_insert_autenticados" on public.mikrotik_config
  for insert with check (auth.role() = 'authenticated');

drop policy if exists "mikrotik_config_update_autenticados" on public.mikrotik_config;
create policy "mikrotik_config_update_autenticados" on public.mikrotik_config
  for update using (auth.role() = 'authenticated');

drop trigger if exists trg_mikrotik_config_actualizado on public.mikrotik_config;
create trigger trg_mikrotik_config_actualizado
  before update on public.mikrotik_config
  for each row execute function public.set_actualizado_en();

-- Vista sin la contraseña — esta sí la puede leer el panel para mostrar
-- "conectado a 10.235.255.104" sin exponer el password en el navegador.
create or replace view public.mikrotik_config_publico as
select id, nombre, host, api_user, api_port, activo, actualizado_en
from public.mikrotik_config;

grant select on public.mikrotik_config_publico to authenticated;

-- ============================================================
-- Integración con Mikrotik (cola de acciones + agente local)
-- ============================================================
-- La app NUNCA habla directo con el router. Solo encola una acción
-- aquí; un agente Python corriendo en tu red (conectado por ZeroTier)
-- hace polling de esta tabla y la aplica con la API de RouterOS.
-- Ver /agente en el proyecto.

create table if not exists public.mikrotik_acciones (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.clientes(id) on delete set null, -- se conserva el registro aunque se borre el cliente
  tipo text not null check (tipo in ('agregar', 'eliminar', 'suspender', 'activar')),
  ip_address text not null,
  nombre text not null, -- snapshot del nombre al momento de encolar
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aplicado', 'fallido')),
  intentos smallint not null default 0,
  error text,
  creado_en timestamptz not null default now(),
  aplicado_en timestamptz
);

create index if not exists idx_mikrotik_estado on public.mikrotik_acciones (estado);
create index if not exists idx_mikrotik_cliente on public.mikrotik_acciones (cliente_id);

alter table public.mikrotik_acciones enable row level security;

-- La app (usuarios autenticados) puede encolar e ir viendo el estado.
drop policy if exists "mikrotik_select_autenticados" on public.mikrotik_acciones;
create policy "mikrotik_select_autenticados" on public.mikrotik_acciones
  for select using (auth.role() = 'authenticated');

drop policy if exists "mikrotik_insert_autenticados" on public.mikrotik_acciones;
create policy "mikrotik_insert_autenticados" on public.mikrotik_acciones
  for insert with check (auth.role() = 'authenticated');

-- El agente local usa la service_role key (bypasea RLS) para
-- actualizar el estado, así que no hace falta una policy de UPDATE
-- para 'authenticated'. Esto evita que cualquier sesión del panel
-- pueda marcar acciones como aplicadas sin haberlas ejecutado.

-- Vista: última acción conocida por cliente, para mostrar en el panel
-- si el router ya quedó sincronizado con lo que se ve en pantalla.
create or replace view public.clientes_router_estado as
select distinct on (cliente_id)
  cliente_id, tipo, estado, error, creado_en, aplicado_en
from public.mikrotik_acciones
where cliente_id is not null
order by cliente_id, creado_en desc;
