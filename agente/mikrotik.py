"""
Funciones para hablar con el Mikrotik vía RouterOS API.

A diferencia de la versión anterior, estas funciones NO leen credenciales
de variables de entorno: reciben un diccionario `config` (host, api_user,
api_password, api_port) que agente_mikrotik.py obtiene de la tabla
mikrotik_config en Supabase en cada ciclo. Así, cambiar la IP/usuario/
password/puerto del router desde el panel web se aplica solo, sin tocar
esta máquina.

Nota: igual que en el script original del usuario, suspender_en_mikrotik()
NO saca al cliente de la lista "Residencial" al suspenderlo — asume que la
regla de firewall para "Suspendido" tiene prioridad y corta el tráfico
igual. Si tu firewall no está armado así, hay que ajustar esta función
para que también lo remueva de Residencial al suspender.
"""
from routeros_api import RouterOsApiPool


def get_mikrotik_connection(config: dict):
    connection = RouterOsApiPool(
        config["host"],
        username=config["api_user"],
        password=config["api_password"],
        port=int(config["api_port"]),
        plaintext_login=True,
    )
    api = connection.get_api()
    return api, connection


def agregar_a_mikrotik(config: dict, ip_address: str, name: str) -> bool:
    api, connection = None, None
    try:
        api, connection = get_mikrotik_connection(config)
        address_list = api.get_resource("/ip/firewall/address-list")
        existing = address_list.get(address=ip_address, list="Residencial")
        if not existing:
            address_list.add(list="Residencial", address=ip_address, comment=name)
        return True
    finally:
        if connection:
            connection.disconnect()


def eliminar_de_mikrotik(config: dict, ip_address: str) -> bool:
    api, connection = None, None
    try:
        api, connection = get_mikrotik_connection(config)
        address_list = api.get_resource("/ip/firewall/address-list")
        entries = address_list.get(address=ip_address)
        for entry in entries:
            address_list.remove(id=entry["id"])
        return True
    finally:
        if connection:
            connection.disconnect()


def suspender_en_mikrotik(config: dict, ip_address: str, name: str) -> bool:
    api, connection = None, None
    try:
        api, connection = get_mikrotik_connection(config)
        address_list = api.get_resource("/ip/firewall/address-list")
        existing = address_list.get(address=ip_address, list="Suspendido")
        if not existing:
            address_list.add(list="Suspendido", address=ip_address, comment=f"{name} (Suspendido)")
        return True
    finally:
        if connection:
            connection.disconnect()


def activar_en_mikrotik(config: dict, ip_address: str, name: str) -> bool:
    api, connection = None, None
    try:
        api, connection = get_mikrotik_connection(config)
        address_list = api.get_resource("/ip/firewall/address-list")
        entries = address_list.get(address=ip_address)
        for entry in entries:
            if entry.get("list") == "Suspendido":
                address_list.remove(id=entry["id"])
        return True
    finally:
        if connection:
            connection.disconnect()
