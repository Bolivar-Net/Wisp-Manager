"""
Agente local de sincronización con Mikrotik.

Corre en la misma red ZeroTier que el router. Cada N segundos:
  1. Lee la configuración de conexión del Mikrotik desde Supabase
     (tabla mikrotik_config — editable desde el panel, en Configuración).
  2. Revisa la tabla mikrotik_acciones buscando filas 'pendiente'.
  3. Aplica cada una contra el router (mikrotik.py) y marca el resultado.

El panel web nunca habla directo con el router: solo encola.

Uso:
    python agente_mikrotik.py

Variables de entorno requeridas: ver .env.example
(Ya NO se configuran ahí el host/usuario/password del Mikrotik — eso
vive en la base de datos y se administra desde el panel.)
"""
import os
import time
import traceback
from datetime import datetime, timezone

import requests
from dotenv import load_dotenv

load_dotenv()

import mikrotik

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
INTERVALO_SEGUNDOS = int(os.getenv("INTERVALO_SEGUNDOS", "15"))
MAX_INTENTOS = int(os.getenv("MAX_INTENTOS", "5"))

HEADERS = {
    "apikey": SUPABASE_SERVICE_ROLE_KEY,
    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
    "Content-Type": "application/json",
}

ACCIONES_URL = f"{SUPABASE_URL}/rest/v1/mikrotik_acciones"
CONFIG_URL = f"{SUPABASE_URL}/rest/v1/mikrotik_config"

ACCIONES = {
    "agregar": mikrotik.agregar_a_mikrotik,
    "eliminar": lambda config, ip, nombre: mikrotik.eliminar_de_mikrotik(config, ip),
    "suspender": mikrotik.suspender_en_mikrotik,
    "activar": mikrotik.activar_en_mikrotik,
}


def obtener_config():
    """Trae la configuración activa del Mikrotik desde Supabase.
    Devuelve None si todavía no se ha configurado nada en el panel."""
    params = {"activo": "eq.true", "order": "actualizado_en.desc", "limit": "1"}
    r = requests.get(CONFIG_URL, headers=HEADERS, params=params, timeout=10)
    r.raise_for_status()
    filas = r.json()
    if not filas:
        return None
    fila = filas[0]
    return {
        "host": fila["host"],
        "api_user": fila["api_user"],
        "api_password": fila["api_password"],
        "api_port": fila["api_port"],
    }


def obtener_pendientes():
    params = {"estado": "eq.pendiente", "order": "creado_en.asc", "limit": "20"}
    r = requests.get(ACCIONES_URL, headers=HEADERS, params=params, timeout=10)
    r.raise_for_status()
    return r.json()


def marcar(accion_id: str, estado: str, error: str | None, intentos: int):
    payload = {
        "estado": estado,
        "intentos": intentos,
        "error": error[:500] if error else None,
    }
    if estado == "aplicado":
        payload["aplicado_en"] = datetime.now(timezone.utc).isoformat()

    r = requests.patch(
        f"{ACCIONES_URL}?id=eq.{accion_id}",
        headers={**HEADERS, "Prefer": "return=minimal"},
        json=payload,
        timeout=10,
    )
    r.raise_for_status()


def procesar(accion: dict, config: dict):
    tipo = accion["tipo"]
    ip = accion["ip_address"]
    nombre = accion["nombre"]
    intentos = accion.get("intentos", 0) + 1

    try:
        ACCIONES[tipo](config, ip, nombre)
        marcar(accion["id"], "aplicado", error=None, intentos=intentos)
        print(f"✅ {tipo} {ip} ({nombre}) aplicado")
    except Exception as e:
        estado_final = "fallido" if intentos >= MAX_INTENTOS else "pendiente"
        marcar(accion["id"], estado_final, error=str(e), intentos=intentos)
        print(f"❌ {tipo} {ip} ({nombre}) intento {intentos}/{MAX_INTENTOS}: {e}")


def loop():
    print(f"🚀 Agente Mikrotik iniciado — revisando cada {INTERVALO_SEGUNDOS}s")
    while True:
        try:
            config = obtener_config()
            if not config:
                print("⏳ Sin configuración de Mikrotik en el panel todavía "
                      "(Dashboard > Configuración > Mikrotik). Esperando...")
            else:
                for accion in obtener_pendientes():
                    procesar(accion, config)
        except Exception:
            print("⚠️  Error en el ciclo del agente (se reintenta en el próximo ciclo):")
            traceback.print_exc()
        time.sleep(INTERVALO_SEGUNDOS)


if __name__ == "__main__":
    loop()
