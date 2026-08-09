-- ============================================================
-- Migración: tabla de Empresa + configuración del Mikrotik en BD
-- Seguro de ejecutar sobre una base con datos existentes.
-- Ejecutar en: Supabase Dashboard > SQL Editor > New query
-- ============================================================

-- Por si no existe todavía (viene de schema.sql original)
create or replace function public.set_actualizado_en()
returns trigger as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$ language plpgsql;

-- ------------------------------------------------------------
-- Empresa
-- ------------------------------------------------------------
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

-- ------------------------------------------------------------
-- Configuración del Mikrotik
-- ------------------------------------------------------------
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

create or replace view public.mikrotik_config_publico as
select id, nombre, host, api_user, api_port, activo, actualizado_en
from public.mikrotik_config;

grant select on public.mikrotik_config_publico to authenticated;
