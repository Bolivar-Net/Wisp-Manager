# Nodo — Sistema de gestión de clientes para WISP

Panel de administración para operadores de internet inalámbrico: registro de
clientes, control de pagos mensuales (corte día 15 y 30), estados de
suscripción y exportación de reportes.

**Stack:** Next.js 14 (App Router) · Supabase (Postgres + Auth) · Tailwind CSS · Vercel · Google Analytics

---

## 1. Qué incluye

- Login con correo/contraseña y con Google (Supabase Auth + OAuth).
- Panel de clientes: búsqueda por nombre, filtro por día de pago (15/30).
- Alta, edición, suspensión, reactivación y eliminación de clientes.
- Registro de pagos por ID de cliente (tabla `pagos`, historial completo).
- Estado de pago calculado en vivo: **Al día / Pendiente / Por vencer / Vencido**.
- Tabla de pagos con resumen de ganancias por mes.
- Exportación a CSV de clientes y de ganancias por mes.
- Rutas protegidas (middleware): sin sesión, no se accede a `/dashboard`.
- Integración con Google Analytics.
- Base de datos ya preparada para notificaciones automáticas por WhatsApp/correo
  (sin implementarlas aún — ver sección 12).
- Integración con Mikrotik vía agente: suspender/activar/eliminar un cliente
  en el panel controla su acceso a internet en el router (ver sección 13).
- Página de **Configuración**: nombre de la empresa (se muestra en todo el
  panel y en el login) y datos de conexión del Mikrotik — editables sin
  tocar código ni el servidor del agente.

## 2. Estructura del proyecto

```
wisp-manager/
├─ app/
│  ├─ login/page.tsx              # Pantalla de login (carga la empresa)
│  ├─ auth/callback/route.ts      # Callback de OAuth (Google)
│  ├─ dashboard/
│  │  ├─ layout.tsx               # Protección de rutas + sidebar
│  │  ├─ page.tsx                 # Vista de clientes
│  │  ├─ pagos/page.tsx           # Vista de pagos y ganancias
│  │  └─ configuracion/page.tsx   # Empresa + datos de conexión del Mikrotik
│  ├─ layout.tsx                  # Layout raíz + Google Analytics
│  └─ globals.css
├─ components/                    # UI: tabla, modales, sidebar, etc.
├─ lib/
│  ├─ supabase/{client,server}.ts # Clientes de Supabase (browser/server)
│  ├─ empresa.ts                  # Tipo y fetcher server-side de la empresa
│  ├─ mikrotik.ts                 # Encolar acciones + tipos de estado del router
│  └─ utils.ts                    # Formato, fechas, exportación CSV
├─ middleware.ts                  # Protección de sesión
├─ supabase/
│  ├─ schema.sql                  # Tablas, índices, RLS (proyecto nuevo)
│  ├─ migration_mikrotik.sql      # Si ya tenías datos: agrega Mikrotik/notificaciones
│  ├─ migration_configuracion.sql # Si ya tenías datos: agrega empresa + mikrotik_config
│  └─ seed.sql                    # Datos de ejemplo (opcional)
├─ agente/                        # Agente Python que sincroniza con el Mikrotik
│  ├─ mikrotik.py                 # Conexión RouterOS API (config viene de Supabase)
│  ├─ agente_mikrotik.py          # Loop que consume la cola de Supabase
│  └─ README.md                   # Instalación y puesta en marcha del agente
└─ .env.local.example
```

## 3. Requisitos previos

- Node.js 18.18 o superior — https://nodejs.org
- Una cuenta de [Supabase](https://supabase.com) (gratis)
- Una cuenta de [Vercel](https://vercel.com) (gratis)
- Una cuenta de [GitHub](https://github.com)
- Una propiedad de [Google Analytics](https://analytics.google.com) (opcional, si quieres analítica)
- Un proyecto en [Google Cloud Console](https://console.cloud.google.com) (solo si quieres login con Google)

---

## 4. Configurar Supabase

### 4.1 Crear el proyecto

1. Entra a https://supabase.com/dashboard y crea un **New project**.
2. Elige nombre, contraseña de base de datos (guárdala) y región más cercana a tus usuarios.
3. Espera 1-2 minutos a que se aprovisione.

### 4.2 Crear las tablas

1. En el panel izquierdo, ve a **SQL Editor** → **New query**.
2. Copia y pega el contenido de `supabase/schema.sql` y ejecútalo (▶ Run).
3. (Opcional, para probar con datos de ejemplo) repite el paso con `supabase/seed.sql`.

> **¿Ya tenías el proyecto corriendo con datos?** No vuelvas a correr
> `schema.sql` completo (usa `create table if not exists`, así que no
> agrega columnas nuevas a una tabla que ya existe). En su lugar, corre
> `supabase/migration_mikrotik.sql` — es seguro de ejecutar sobre una
> base con datos, solo agrega lo nuevo.

Esto crea las tablas `clientes` y `pagos`, sus índices, los triggers, y las
políticas de Row Level Security (solo usuarios autenticados pueden leer/escribir).

### 4.3 Obtener las claves de API

1. Ve a **Project Settings** → **API**.
2. Copia:
   - **Project URL** → será `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → será `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### 4.4 Habilitar login con Google

1. Ve a **Authentication** → **Providers** → **Google** → actívalo.
2. Necesitarás un **Client ID** y **Client Secret** de Google (ver sección 6).
3. Copia la **Callback URL** que te muestra Supabase (algo como
   `https://TU_PROYECTO.supabase.co/auth/v1/callback`) — la usarás en Google Cloud.
4. En **Authentication** → **URL Configuration**, agrega tu dominio de Vercel
   (y `http://localhost:3000` para desarrollo) en **Redirect URLs**.

### 4.5 Crear tu primer usuario administrador

Como el registro público no está expuesto en la interfaz (es un panel interno),
crea el primer usuario manualmente:

1. Ve a **Authentication** → **Users** → **Add user** → **Create new user**.
2. Ingresa correo y contraseña. Con eso ya puedes iniciar sesión.

---

## 5. Configurar Google Analytics (opcional)

1. Entra a https://analytics.google.com y crea una propiedad para tu sitio.
2. Ve a **Admin** → **Data Streams** → crea un stream de tipo **Web** con la URL de tu app.
3. Copia el **Measurement ID** (empieza con `G-...`) → será `NEXT_PUBLIC_GA_ID`.

Si no quieres usar Analytics, simplemente deja esa variable vacía: el layout
detecta su ausencia y no carga el script.

---

## 6. Configurar login con Google (Google Cloud Console)

1. Ve a https://console.cloud.google.com y crea un proyecto (o usa uno existente).
2. Ve a **APIs & Services** → **OAuth consent screen** → configúralo como
   **External**, completa nombre de la app y correo de soporte.
3. Ve a **APIs & Services** → **Credentials** → **Create Credentials** →
   **OAuth client ID** → tipo **Web application**.
4. En **Authorized redirect URIs** agrega la Callback URL que copiaste de
   Supabase en el paso 4.4 (`https://TU_PROYECTO.supabase.co/auth/v1/callback`).
5. Copia el **Client ID** y **Client Secret** y pégalos en Supabase
   (**Authentication** → **Providers** → **Google**).

---

## 7. Probar el proyecto en tu computadora

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar variables de entorno
cp .env.local.example .env.local
# Edita .env.local y pega tus claves de Supabase (y GA si aplica)

# 3. Levantar el servidor de desarrollo
npm run dev
```

Abre http://localhost:3000 — te redirige a `/login`. Inicia sesión con el
usuario que creaste en el paso 4.5, o con Google si ya lo configuraste.

---

## 8. Subir el proyecto a GitHub

```bash
git init
git add .
git commit -m "Primer commit: sistema de gestión Nodo"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/wisp-manager.git
git push -u origin main
```

(Crea antes el repositorio vacío en https://github.com/new — sin README, para
evitar conflictos con el push.)

---

## 9. Desplegar en Vercel

1. Entra a https://vercel.com/new e importa el repositorio de GitHub que acabas de crear.
2. En **Environment Variables**, agrega las mismas variables de `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_GA_ID` (opcional)
3. Click en **Deploy**. En 1-2 minutos tendrás tu URL pública (ej. `wisp-manager.vercel.app`).
4. Vuelve a Supabase (**Authentication** → **URL Configuration**) y agrega esa
   URL de Vercel a **Site URL** y **Redirect URLs**, para que el login con
   Google funcione en producción.
5. Si usas login con Google, agrega también esa URL en Google Cloud Console
   como **Authorized JavaScript origin**.

Cada vez que hagas `git push` a `main`, Vercel vuelve a desplegar automáticamente.

---

## 10. Cómo usar la plataforma

- **Clientes**: alta con "+ Nuevo cliente", edición desde la fila, suspender /
  reactivar sin perder el historial, eliminar borra también sus pagos.
- **Buscador**: filtra en tiempo real por nombre.
- **Filtro por día de pago**: botones "Día 15" / "Día 30" sobre la tabla.
- **Estado de pago (columna "Este mes")**: se calcula al vuelo, sin cron, cada
  vez que abres la tabla:
  - **Al día** — ya existe un pago registrado para el mes en curso.
  - **Pendiente** — aún no vence (faltan más de 3 días para el día de corte).
  - **Por vencer** — faltan 3 días o menos para el 15/30 y no ha pagado.
  - **Vencido** — ya pasó el día de corte y no ha pagado.
- **Registrar pago**: botón en cada fila, pide monto, fecha, mes que cubre y
  método. Cada pago queda en el historial (no se sobrescribe).
- **Pagos**: pestaña lateral con historial completo y tarjetas de ganancias
  de los últimos 3 meses.
- **Exportar**: botones "Exportar clientes" y "Exportar ganancias" generan un
  CSV descargable, listo para abrir en Excel/Sheets.

## 11. Notas sobre escalabilidad

- Los pagos se modelan como un **ledger** (tabla append-only), no como un
  campo booleano que se resetea — así el historial de meses anteriores nunca
  se pierde y las ganancias por mes son una simple suma, ya indexada por
  `mes_referencia`.
- El buscador usa un índice de texto (`gin`/`tsvector`) sobre `nombre`, así
  que sigue siendo rápido con miles de clientes.
- Row Level Security está activo desde el día uno: aunque la `anon key` es
  pública, sin sesión autenticada no se puede leer ni escribir nada.
- Si el equipo crece, se puede añadir una tabla `perfiles` con roles
  (admin/operador) y políticas RLS más finas sin tocar el resto del esquema.

## 12. Cómo escalar a notificaciones automáticas (WhatsApp / correo)

Hoy la plataforma **no envía nada automáticamente** — el estado de pago se
calcula en vivo (sección 10) y eso es intencional a esta escala (ver el
diseño en la conversación previa). Pero el esquema ya quedó preparado para
agregar recordatorios sin rediseñar nada:

- `clientes.notificaciones_activas` — casilla en el formulario de cliente
  para excluir a alguien de los recordatorios.
- `public.clientes_a_notificar_hoy` — vista SQL que ya filtra exactamente
  quién debería recibir un aviso hoy (activo, con notificaciones activas,
  sin pago del mes, y dentro de la ventana de 3 días antes/después del
  corte). Pruébala directo en el SQL Editor: `select * from clientes_a_notificar_hoy;`
- `public.notificaciones_log` — tabla donde un futuro job registraría cada
  envío (canal, tipo, estado), para no notificar dos veces el mismo día.

Cuando quieras activarlo, los pasos son:

1. Crea un **Vercel Cron Job** (`vercel.json` con una entrada `crons`) que
   llame una vez al día a una nueva ruta, ej. `app/api/cron/notificar/route.ts`.
2. Esa ruta hace `select * from clientes_a_notificar_hoy`, y por cada fila:
   - Envía el mensaje por **WhatsApp** (Meta Cloud API o Twilio WhatsApp
     Business API) usando `telefono`, o por **correo** (Resend o SendGrid)
     usando `email` — según el canal que seleccionen.
   - Inserta un registro en `notificaciones_log` con el resultado.
3. Protege esa ruta con un secreto (`CRON_SECRET` en variables de entorno)
   para que solo Vercel Cron pueda llamarla.

Ninguno de estos pasos requiere tocar `clientes`, `pagos`, ni la lógica de
`estadoPago()` en `lib/utils.ts` — el cron simplemente lee lo que ya existe.

## 13. Integración con Mikrotik

El panel puede controlar el acceso a internet de cada cliente en tu router
Mikrotik (agregarlo, suspenderlo, reactivarlo, eliminarlo de los
address-lists `Residencial` / `Suspendido`), usando tu conexión ZeroTier
existente.

**Cómo funciona:** el panel web (Vercel) nunca se conecta directo al
router — eso no es posible desde funciones serverless. En vez de eso,
cuando suspendes/activas/eliminas un cliente (o le asignas/cambias su IP),
la app inserta una fila en la tabla `mikrotik_acciones` de Supabase. Un
agente en Python revisa esa tabla cada 15 segundos y aplica los cambios
reales contra el router. La columna **"Router"** en la tabla de Clientes
te muestra si ya se sincronizó ("Sincronizado"), sigue en camino
("Aplicando…") o falló.

**Dónde corre el agente:** por los cortes de electricidad, no conviene
correrlo en un servidor local que apagas para ahorrar batería. Se
recomienda una VPS barata (~$4-6/mes) siempre encendida y unida a tu
misma red ZeroTier, así el sistema completo (panel + agente) queda
disponible 24/7 sin depender de la electricidad de tu sitio — solo el
Mikrotik necesita quedarse encendido. Mientras tanto, `agente/README.md`
trae una opción a costo cero: correrlo desde un teléfono Android con
Termux (consume muchísimo menos que un servidor y no necesita tarjeta
de crédito ni pagos).

### Configurar

1. Ve a **Dashboard → Configuración** y llena los datos del Mikrotik
   (host/IP, usuario API, contraseña, puerto). Esto queda guardado en
   Supabase — el agente lo lee de ahí, no de un archivo en el servidor.
   Si cambias la IP o la contraseña del router más adelante, solo
   actualizas este formulario; el agente lo recoge en su próximo ciclo
   (~15s), sin reiniciar nada.
2. Asigna la **IP** de cada cliente en su formulario (campo "IP asignada
   (Mikrotik)"). Sin IP, ese cliente no se sincroniza con el router — sigue
   funcionando normal en el panel, solo no toca el Mikrotik.
3. Elige dónde va a correr el agente (VPS, teléfono con Termux, o tu PC
   como paso intermedio) e instálalo siguiendo `agente/README.md` — trae
   las tres opciones paso a paso. Solo necesita `SUPABASE_URL` y la
   `SUPABASE_SERVICE_ROLE_KEY`, nada del Mikrotik.
4. Déjalo corriendo 24/7.

> **¿Ya habías ejecutado `schema.sql` o `migration_mikrotik.sql` antes?**
> Corre `supabase/migration_configuracion.sql` — agrega las tablas
> `empresa` y `mikrotik_config` sin tocar lo que ya tienes.

### Ya tienes un servidor de WhatsApp para notificaciones

Si ya envías avisos de cobro/corte por WhatsApp desde tu propio servidor
Node, no hace falta reconstruir nada de eso: la vista
`clientes_a_notificar_hoy` y la tabla `notificaciones_log` (sección 12)
ya están pensadas exactamente para que ese servidor las consuma — solo
necesita leer la vista y llamar tu función de envío ya existente. Igual
que con el Mikrotik, si ese servidor corre local, el mismo problema de
electricidad aplicaría el día que dependas de que esté siempre
encendido; la misma solución (moverlo a una VPS o correrlo en un
teléfono con Termux) funciona ahí también.

### Por qué este diseño (cola + agente, no llamada directa)

Vercel no puede unirse a tu red ZeroTier (las funciones serverless no
tienen permisos para levantar una interfaz de red virtual persistente).
La alternativa —levantar una API HTTP en tu máquina y exponerla a
internet— añade superficie de ataque y falla en seco si tu conexión cae
justo en el momento del clic. Con la cola, si el agente o tu internet se
caen, las acciones simplemente se acumulan en Supabase y se aplican solas
en cuanto todo vuelve — nada se pierde, y no hay que exponer ningún puerto.

## 14. Problemas comunes

| Síntoma | Causa probable |
|---|---|
| "No se pudo guardar" al crear cliente | Revisa que `dia_pago` sea 15 o 30 (restricción de la tabla) |
| Login con Google no redirige bien | Falta agregar la URL de producción en Supabase y/o Google Cloud |
| Página en blanco tras login | Falta ejecutar `schema.sql` o las variables de entorno están mal copiadas |
| Cambios no aparecen en Vercel | Verifica que el push llegó a `main` y revisa el log del deploy |
| Columna "Router" queda en "Aplicando…" mucho tiempo | El agente no está corriendo, o no alcanza el Mikrotik por ZeroTier. Revisa `journalctl -u agente-mikrotik -f` (o la consola donde corre) |
| "Esa IP ya está asignada a otro cliente" | La columna `ip_address` es única — dos clientes no pueden compartir IP |
