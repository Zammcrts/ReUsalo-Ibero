"""Pruebas de control de acceso por roles y moderación."""

from app.models import Role
from tests.conftest import API, PASSWORD, new_item, new_offer_post, register_and_login, set_role


async def test_solo_admin_crea_categorias(client, sessionmaker):
    ana = await register_and_login(client, "ana")
    body = {"name": "Ropa", "avg_weight_kg": "0.6"}
    assert (await client.post(f"{API}/categories", headers=ana, json=body)).status_code == 403

    await set_role(sessionmaker, "ana", Role.admin)
    assert (await client.post(f"{API}/categories", headers=ana, json=body)).status_code == 201
    assert (await client.post(f"{API}/categories", headers=ana, json=body)).status_code == 409
    assert len((await client.get(f"{API}/categories")).json()) == 1


async def test_admin_cambia_roles(client, sessionmaker):
    admin = await register_and_login(client, "admin")
    await register_and_login(client, "luis")
    await set_role(sessionmaker, "admin", Role.admin)

    r = await client.patch(f"{API}/users/2/role", headers=admin, json={"role": "moderator"})
    assert r.status_code == 200 and r.json()["role"] == "moderator"
    r = await client.patch(f"{API}/users/99/role", headers=admin, json={"role": "moderator"})
    assert r.status_code == 404


async def test_estudiante_no_cambia_roles(client):
    ana = await register_and_login(client, "ana")
    r = await client.patch(f"{API}/users/1/role", headers=ana, json={"role": "admin"})
    assert r.status_code == 403


async def test_moderador_oculta_y_suspende(client, sessionmaker, categories):
    mod = await register_and_login(client, "mod")
    ana = await register_and_login(client, "ana")
    await set_role(sessionmaker, "mod", Role.moderator)

    post_id = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    assert (await client.patch(f"{API}/posts/{post_id}/hide", headers=ana)).status_code == 403
    assert (await client.patch(f"{API}/posts/{post_id}/hide", headers=mod)).status_code == 200
    assert (await client.get(f"{API}/posts/{post_id}")).status_code == 404
    assert (await client.get(f"{API}/posts")).json()["total"] == 0
    assert (await client.patch(f"{API}/posts/999/hide", headers=mod)).status_code == 404

    r = await client.patch(f"{API}/users/2/active", headers=mod, json={"is_active": False})
    assert r.status_code == 200
    assert (await client.get(f"{API}/users/me", headers=ana)).status_code == 403
    r = await client.post(
        f"{API}/auth/login", data={"username": "ana@iberopuebla.mx", "password": PASSWORD}
    )
    assert r.status_code == 403
