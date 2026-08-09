# Agente Mikrotik — sincronización con el panel

Este script corre en una computadora dentro de tu red (la que ya tiene
ZeroTier conectado al Mikrotik). Revisa cada 15 segundos si hay acciones
pendientes en Supabase (agregar/eliminar/suspender/activar un cliente en
el router) y las aplica. La IP del router (ej. `10.235.255.104`), su
usuario y contraseña se configuran **desde el panel web**, no en este
servidor — así puedes cambiarlos sin volver a tocar el agente.

El panel web (Vercel) **nunca** se conecta directo al Mikrotik — solo
inserta filas en la tabla `mikrotik_acciones`. Este agente es el único
que de verdad toca el router.

## 1. Requisitos

- Python 3.9+
- Estar en la misma red ZeroTier que el Mikrotik (ya lo tienes resuelto).
- Haber ejecutado `supabase/schema.sql` o `supabase/migration_configuracion.sql`
  (crea `mikrotik_acciones`, `mikrotik_config` y sus vistas).
- Haber configurado el Mikrotik **desde el panel web**: Dashboard →
  Configuración → sección "Mikrotik" (host, usuario, password, puerto).
  El agente lee esos datos de la base, no de este `.env`.

## 2. Instalación

```bash
cd agente
python -m venv venv
source venv/bin/activate        # En Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Solo necesitas SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
# El host/usuario/password del Mikrotik se configuran en el panel web,
# no aquí.
```

### ¿Dónde consigo la SERVICE ROLE KEY?

En Supabase: **Project Settings → API → service_role key** (es distinta
de la `anon key` que usa la app web). Esta clave sí puede saltarse las
políticas de RLS — por eso solo vive aquí, en una máquina que tú
controlas, nunca en el navegador ni en Vercel. La necesita para poder
leer la contraseña del Mikrotik desde `mikrotik_config` (el panel web,
con la anon key, no puede leerla — solo escribirla).

## 3. Probarlo

```bash
python agente_mikrotik.py
```

Si ya configuraste el Mikrotik en el panel, deberías ver:
```
🚀 Agente Mikrotik iniciado — revisando cada 15s
```
Si todavía no lo configuras, verás un aviso pidiéndote que lo hagas
desde Dashboard → Configuración, y el agente se queda esperando (no
falla, solo no hace nada hasta que exista una fila en `mikrotik_config`).

Para probar de verdad: en el panel web, edita un cliente y ponle una IP,
o suspéndelo. En unos segundos debería aparecer en la consola del agente
un `✅ agregar ...` o `✅ suspender ...`, y la columna "Router" del panel
debería pasar de "Aplicando…" a "Sincronizado".

## 4. Dejarlo corriendo 24/7

### Opción A: systemd (Linux)

Crea `/etc/systemd/system/agente-mikrotik.service`:

```ini
[Unit]
Description=Agente de sincronización Mikrotik
After=network-online.target zerotier-one.service

[Service]
Type=simple
WorkingDirectory=/ruta/a/wisp-manager/agente
ExecStart=/ruta/a/wisp-manager/agente/venv/bin/python agente_mikrotik.py
Restart=always
RestartSec=5
EnvironmentFile=/ruta/a/wisp-manager/agente/.env

[Install]
WantedBy=multi-user.target
```

Luego:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now agente-mikrotik
sudo systemctl status agente-mikrotik
journalctl -u agente-mikrotik -f   # ver logs en vivo
```

### Opción B: Task Scheduler (Windows)

Crea una tarea programada que ejecute
`venv\Scripts\python.exe agente_mikrotik.py` con "Iniciar al iniciar
sesión" y "Ejecutar tanto si el usuario inició sesión como si no".

### Opción C: VPS en la nube (recomendada — no depende de tu electricidad)

1. Crea una VPS con Ubuntu 22.04 en DigitalOcean, Vultr, Linode o
   Hetzner (el plan más barato, ~$4-6/mes, alcanza de sobra para esto).
2. Únela a tu red ZeroTier:
   ```bash
   curl -s https://install.zerotier.com | sudo bash
   sudo zerotier-cli join TU_NETWORK_ID
   ```
3. Autoriza esa VPS en https://my.zerotier.com — igual que autorizaste
   el Mikrotik y tus otros dispositivos.
4. Verifica que ya alcanza el router: `ping 10.235.255.104`
5. Instala Python y clona el proyecto:
   ```bash
   sudo apt update && sudo apt install -y python3-venv git
   git clone https://github.com/TU_USUARIO/wisp-manager.git
   cd wisp-manager/agente
   python3 -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env && nano .env   # completa tus datos
   ```
6. Sigue la Opción A de arriba (systemd) para dejarlo corriendo siempre,
   ajustando las rutas a donde clonaste el repo en la VPS.

Con esto, ni el agente ni el panel dependen de que tu sitio tenga
electricidad — solo el Mikrotik necesita quedarse encendido.

## 5. Si una acción queda "Fallido"

El agente reintenta automáticamente hasta 5 veces (`MAX_INTENTOS`). Si
después de eso sigue fallando (router apagado, IP mal escrita, etc.),
la fila queda en `estado = 'fallido'` y el panel la marca como "Falló".
Para reintentarla manualmente, en el SQL Editor de Supabase:

```sql
update mikrotik_acciones
set estado = 'pendiente', intentos = 0
where id = 'el-id-de-la-fila';
```

## 6. Mientras tanto: correrlo gratis en un teléfono Android (Termux)

Si todavía no puedes pagar la VPS (~$4-6/mes), puedes correr este mismo
agente en un teléfono Android viejo o de repuesto, sin gastar nada. Un
teléfono consume muchísimo menos que un servidor — puede quedarse
conectado a un cargador normal días enteros sin drenar tu respaldo
eléctrico como lo hacía la PC.

1. Instala **Termux** (desde F-Droid, no la versión de Play Store —
   está descontinuada y desactualizada: https://f-droid.org/packages/com.termux/).
2. Instala la app oficial **ZeroTier One** desde Play Store en ese
   mismo teléfono, únela a tu red (mismo Network ID que usan el
   Mikrotik y tu PC), y autorízala en https://my.zerotier.com — igual
   que autorizaste tus otros dispositivos. Actívale el switch de VPN
   (Android te pedirá permiso una vez). Desde ahí el teléfono ya puede
   alcanzar `10.235.255.104`.
3. Dentro de Termux:
   ```bash
   pkg update && pkg upgrade
   pkg install python git
   pip install routeros-api requests python-dotenv
   ```
4. Trae la carpeta `agente/` al teléfono. Lo más simple: sube tu
   repo a GitHub (sección 8 del README principal) y clónalo:
   ```bash
   git clone https://github.com/TU_USUARIO/wisp-manager.git
   cd wisp-manager/agente
   cp .env.example .env
   # Edita .env con nano: mismos datos que usarías en la VPS
   nano .env
   ```
5. Evita que Android mate el proceso en segundo plano:
   ```bash
   termux-wake-lock
   python agente_mikrotik.py
   ```
   (Deja Termux abierto o minimizado, no lo "deslices para cerrar" —
   eso sí mata el proceso. Opcional: instala Termux:Boot para que se
   reinicie solo si el teléfono se reinicia.)

Cuando puedas pagar la VPS, el cambio es simple: repites los pasos de
la sección 4 (crear la VPS, unirla a ZeroTier, correr el agente) allá,
confirmas que quedó sincronizando (columna "Router" del panel), y ahí
sí apagas el agente del teléfono. Cero cambios en el panel web ni en
Supabase — el agente es intercambiable porque toda la lógica vive en
la cola.

## 7. Nota de seguridad

`MIKROTIK_PASS` y `SUPABASE_SERVICE_ROLE_KEY` quedan en el archivo
`.env` de esta carpeta — está en `.gitignore`, así que nunca se sube a
GitHub. No lo copies al proyecto de Vercel.
