"""Pruebas de autenticación: registro, inicio de sesión y JWT."""

import jwt

from app.config import settings
from app.dependencies import create_access_token, hash_password, verify_password
from app.models import Role, User
from tests.conftest import API, PASSWORD, register_and_login

# ---------- Pruebas unitarias ----------


def test_hash_de_contrasena():
    hashed = hash_password("Secreta123")
    assert hashed != "Secreta123"
    assert verify_password("Secreta123", hashed)
    assert not verify_password("otra", hashed)


def test_token_contiene_usuario_y_rol():
    token = create_access_token(User(id=7, role=Role.moderator))
    payload = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    assert payload["sub"] == "7"
    assert payload["role"] == "moderator"
    assert "exp" in payload


# ---------- Pruebas de integración ----------


async def test_registro_e_identidad(client):
    headers = await register_and_login(client, "ana")
    r = await client.get(f"{API}/users/me", headers=headers)
    assert r.status_code == 200
    assert r.json()["email"] == "ana@iberopuebla.mx"
    assert r.json()["role"] == "student"


async def test_registro_rechaza_otros_dominios(client):
    r = await client.post(
        f"{API}/auth/register",
        json={"email": "ana@gmail.com", "full_name": "Ana", "password": PASSWORD},
    )
    assert r.status_code == 422


async def test_registro_rechaza_contrasena_corta(client):
    r = await client.post(
        f"{API}/auth/register",
        json={"email": "ana@iberopuebla.mx", "full_name": "Ana", "password": "123"},
    )
    assert r.status_code == 422


async def test_correo_duplicado(client):
    await register_and_login(client, "ana")
    r = await client.post(
        f"{API}/auth/register",
        json={"email": "ana@iberopuebla.mx", "full_name": "Ana", "password": PASSWORD},
    )
    assert r.status_code == 409


async def test_login_con_contrasena_incorrecta(client):
    await register_and_login(client, "ana")
    r = await client.post(
        f"{API}/auth/login", data={"username": "ana@iberopuebla.mx", "password": "incorrecta"}
    )
    assert r.status_code == 401


async def test_login_con_correo_inexistente(client):
    r = await client.post(
        f"{API}/auth/login", data={"username": "nadie@iberopuebla.mx", "password": PASSWORD}
    )
    assert r.status_code == 401


async def test_ruta_protegida_exige_token(client):
    assert (await client.get(f"{API}/users/me")).status_code == 401
    bad = {"Authorization": "Bearer no-es-un-token"}
    assert (await client.get(f"{API}/users/me", headers=bad)).status_code == 401


async def test_token_de_usuario_inexistente(client):
    token = create_access_token(User(id=9999, role=Role.student))
    r = await client.get(f"{API}/users/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 401


async def test_health(client):
    assert (await client.get("/health")).json() == {"status": "ok"}


def test_url_de_la_nube_usa_driver_asincrono():
    from app.config import Settings

    url = Settings(database_url="postgres://u:p@host:5432/db").database_url
    assert url == "postgresql+asyncpg://u:p@host:5432/db"
    url = Settings(database_url="postgresql://u:p@host/db").database_url
    assert url.startswith("postgresql+asyncpg://")
