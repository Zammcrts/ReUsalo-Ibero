"""Pruebas del flujo de ofertas y acuerdos, incluida la concurrencia."""

import asyncio

from tests.conftest import (
    API,
    item_status,
    make_offer,
    new_item,
    new_offer_post,
    register_and_login,
)


async def test_intercambio_completo(client, categories):
    """Ana publica un libro; Luis y Sofía ofertan; Ana acepta a Luis;
    ambos confirman y el indicador de impacto se actualiza."""
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    sofia = await register_and_login(client, "sofia")

    book = await new_item(client, ana, categories["books"], "Cálculo")
    post_id = await new_offer_post(client, ana, book)
    plant = await new_item(client, luis, categories["plants"], "Maceta")
    physics = await new_item(client, luis, categories["books"], "Física")
    offer_luis = await make_offer(client, luis, post_id, [plant, physics])
    assert len(offer_luis["items"]) == 2
    assert await item_status(client, luis, plant) == "committed"

    sofia_item = await new_item(client, sofia, categories["books"])
    offer_sofia = await make_offer(client, sofia, post_id, [sofia_item])
    assert len((await client.get(f"{API}/offers/received", headers=ana)).json()) == 2

    oid = offer_luis["id"]
    # El contacto solo se comparte cuando hay acuerdo
    assert (await client.get(f"{API}/offers/{oid}/contact", headers=ana)).status_code == 409
    # Solo el autor puede aceptar
    assert (await client.post(f"{API}/offers/{oid}/accept", headers=luis)).status_code == 403
    r = await client.post(f"{API}/offers/{oid}/accept", headers=ana)
    assert r.status_code == 200 and r.json()["status"] == "accepted"

    # La otra oferta se rechazó y su artículo se liberó
    sent = (await client.get(f"{API}/offers/sent", headers=sofia)).json()
    assert sent[0]["id"] == offer_sofia["id"] and sent[0]["status"] == "rejected"
    assert await item_status(client, sofia, sofia_item) == "available"
    assert (await client.get(f"{API}/posts/{post_id}")).json()["status"] == "in_deal"

    contact = (await client.get(f"{API}/offers/{oid}/contact", headers=luis)).json()
    assert contact["author_email"] == "ana@iberopuebla.mx"
    assert (await client.get(f"{API}/offers/{oid}/contact", headers=sofia)).status_code == 403

    # Doble confirmación
    r = await client.post(f"{API}/offers/{oid}/confirm", headers=ana)
    assert r.json()["status"] == "accepted" and r.json()["confirmed_by_author"]
    r = await client.post(f"{API}/offers/{oid}/confirm", headers=luis)
    assert r.json()["status"] == "completed"
    assert await item_status(client, ana, book) == "exchanged"
    assert await item_status(client, luis, plant) == "exchanged"

    impact = (await client.get(f"{API}/stats/impact")).json()
    assert impact["exchanges_completed"] == 1
    assert impact["items_exchanged"] == 3
    assert impact["kg_avoided"] == "2.80"  # 2 libros × 0.80 + 1 planta × 1.20


async def test_reglas_de_ofertas(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    post_id = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    ana_other = await new_item(client, ana, categories["books"])
    luis_item = await new_item(client, luis, categories["plants"])

    async def offer(headers, items, pid=post_id):
        return await client.post(
            f"{API}/posts/{pid}/offers", headers=headers, json={"item_ids": items}
        )

    assert (await offer(ana, [ana_other])).status_code == 400  # publicación propia
    assert (await offer(luis, [ana_other])).status_code == 403  # artículo ajeno
    assert (await offer(luis, [999])).status_code == 404
    assert (await offer(luis, [])).status_code == 422
    assert (await offer(luis, [luis_item, luis_item])).status_code == 422
    assert (await offer(luis, [luis_item], pid=999)).status_code == 404
    assert (await offer(luis, [luis_item])).status_code == 201
    second = await new_item(client, luis, categories["plants"])
    assert (await offer(luis, [second])).status_code == 409  # ya tiene una pendiente aquí


async def test_un_articulo_no_puede_estar_en_dos_ofertas(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    post_a = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    post_b = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    plant = await new_item(client, luis, categories["plants"])
    await make_offer(client, luis, post_a, [plant])
    r = await client.post(f"{API}/posts/{post_b}/offers", headers=luis, json={"item_ids": [plant]})
    assert r.status_code == 409


async def test_limite_de_ofertas_pendientes(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    for i in range(6):
        post_id = await new_offer_post(
            client, ana, await new_item(client, ana, categories["books"])
        )
        item = await new_item(client, luis, categories["plants"])
        r = await client.post(
            f"{API}/posts/{post_id}/offers", headers=luis, json={"item_ids": [item]}
        )
        assert r.status_code == (201 if i < 5 else 409)


async def test_rechazar_y_retirar(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    post_id = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    plant = await new_item(client, luis, categories["plants"])

    offer = await make_offer(client, luis, post_id, [plant])
    oid = offer["id"]
    assert (await client.post(f"{API}/offers/{oid}/reject", headers=luis)).status_code == 403
    assert (await client.post(f"{API}/offers/{oid}/reject", headers=ana)).json()[
        "status"
    ] == "rejected"
    assert await item_status(client, luis, plant) == "available"
    assert (await client.post(f"{API}/offers/{oid}/reject", headers=ana)).status_code == 409

    oid = (await make_offer(client, luis, post_id, [plant]))["id"]
    assert (await client.post(f"{API}/offers/{oid}/withdraw", headers=ana)).status_code == 403
    r = await client.post(f"{API}/offers/{oid}/withdraw", headers=luis)
    assert r.json()["status"] == "withdrawn"
    assert await item_status(client, luis, plant) == "available"
    assert (await client.post(f"{API}/offers/{oid}/withdraw", headers=luis)).status_code == 409
    assert (await client.post(f"{API}/offers/999/accept", headers=ana)).status_code == 404


async def test_cancelar_acuerdo_reabre_publicacion(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    sofia = await register_and_login(client, "sofia")
    post_id = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    plant = await new_item(client, luis, categories["plants"])
    oid = (await make_offer(client, luis, post_id, [plant]))["id"]

    assert (await client.post(f"{API}/offers/{oid}/cancel", headers=luis)).status_code == 409
    await client.post(f"{API}/offers/{oid}/accept", headers=ana)
    assert (await client.post(f"{API}/offers/{oid}/confirm", headers=sofia)).status_code == 403
    assert (await client.post(f"{API}/offers/{oid}/cancel", headers=sofia)).status_code == 403

    r = await client.post(f"{API}/offers/{oid}/cancel", headers=luis)
    assert r.json()["status"] == "cancelled"
    assert (await client.get(f"{API}/posts/{post_id}")).json()["status"] == "open"
    assert await item_status(client, luis, plant) == "available"
    assert (await client.post(f"{API}/offers/{oid}/confirm", headers=ana)).status_code == 409


async def test_flujo_de_pedido(client, categories):
    """Ana busca una planta y ofrece su libro; Luis responde con una maceta."""
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    book = await new_item(client, ana, categories["books"])
    r = await client.post(
        f"{API}/posts",
        headers=ana,
        json={
            "type": "wanted",
            "title": "Busco una planta",
            "category_id": categories["plants"],
            "item_id": book,
        },
    )
    post_id = r.json()["id"]
    plant = await new_item(client, luis, categories["plants"])
    oid = (await make_offer(client, luis, post_id, [plant]))["id"]
    await client.post(f"{API}/offers/{oid}/accept", headers=ana)
    await client.post(f"{API}/offers/{oid}/confirm", headers=ana)
    await client.post(f"{API}/offers/{oid}/confirm", headers=luis)
    assert await item_status(client, ana, book) == "exchanged"
    assert await item_status(client, luis, plant) == "exchanged"


async def test_aceptaciones_simultaneas_generan_un_solo_acuerdo(client, categories):
    """Dos aceptaciones al mismo tiempo sobre la misma publicación:
    el bloqueo FOR UPDATE garantiza que solo una se complete."""
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    sofia = await register_and_login(client, "sofia")
    post_id = await new_offer_post(client, ana, await new_item(client, ana, categories["books"]))
    o1 = await make_offer(
        client, luis, post_id, [await new_item(client, luis, categories["plants"])]
    )
    o2 = await make_offer(
        client, sofia, post_id, [await new_item(client, sofia, categories["plants"])]
    )

    r1, r2 = await asyncio.gather(
        client.post(f"{API}/offers/{o1['id']}/accept", headers=ana),
        client.post(f"{API}/offers/{o2['id']}/accept", headers=ana),
    )
    assert sorted([r1.status_code, r2.status_code]) == [200, 409]
    received = (await client.get(f"{API}/offers/received", headers=ana)).json()
    assert sorted(o["status"] for o in received) == ["accepted", "rejected"]
