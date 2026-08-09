-- ============================================================
-- Datos de ejemplo (opcional) — útil para probar la plataforma
-- Ejecutar DESPUÉS de schema.sql en el SQL Editor de Supabase
-- ============================================================

insert into public.clientes (nombre, telefono, email, direccion, plan, monto_mensual, dia_pago, estado)
values
  ('Carlos Ramírez', '5551234567', 'carlos@example.com', 'Calle 5 #123', 'Fibra 20 Mbps', 25.00, 15, 'activo'),
  ('María Fernández', '5559876543', 'maria@example.com', 'Av. Central 45', 'Fibra 50 Mbps', 35.00, 30, 'activo'),
  ('José Torres', '5555551212', 'jose@example.com', 'Barrio Norte, casa 8', 'Fibra 10 Mbps', 18.00, 15, 'suspendido'),
  ('Ana López', '5554443333', 'ana@example.com', 'Sector Sur, lote 2', 'Fibra 100 Mbps', 45.00, 30, 'activo');

-- Un par de pagos de ejemplo del mes actual (ajusta el mes_referencia si es necesario)
insert into public.pagos (cliente_id, monto, fecha_pago, mes_referencia, metodo)
select id, monto_mensual, current_date, to_char(current_date, 'YYYY-MM'), 'efectivo'
from public.clientes
where nombre in ('Carlos Ramírez', 'Ana López');
