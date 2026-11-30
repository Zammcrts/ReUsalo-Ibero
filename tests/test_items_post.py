"""Pruebas de artículos y publicaciones."""

from tests.conftest import (
    API,
    item_status,
    make_offer,
    new_item,
    new_offer_post,
    register_and_login,
)


async def test_registrar_listar_y_borrar_articulos(client, categories):
    ana = await register_and_login(client, "ana")
    item_id = await new_item(client, ana, categories["books"], "Libro de Física")
    assert len((await client.get(f"{API}/items/mine", headers=ana)).json()) == 1
    assert (await client.delete(f"{API}/items/{item_id}", headers=ana)).status_code == 204
    assert (await client.get(f"{API}/items/mine", headers=ana)).json() == []


async def test_reglas_de_articulos(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    r = await client.post(
        f"{API}/items",
        headers=ana,
        json={"category_id": 999, "title": "Sin categoría", "condition": "good"},
    )
    assert r.status_code == 400

    item_id = await new_item(client, ana, categories["books"])
    assert (await client.delete(f"{API}/items/{item_id}", headers=luis)).status_code == 403
    assert (await client.delete(f"{API}/items/999", headers=ana)).status_code == 404

    await new_offer_post(client, ana, item_id)
    assert await item_status(client, ana, item_id) == "committed"
    assert (await client.delete(f"{API}/items/{item_id}", headers=ana)).status_code == 409


async def test_busqueda_y_filtros(client, categories):
    ana = await register_and_login(client, "ana")
    book = await new_item(client, ana, categories["books"], "Cálculo Stewart")
    post_id = await new_offer_post(client, ana, book, "Libro de Cálculo")
    r = await client.post(
        f"{API}/posts",
        headers=ana,
        json={
            "type": "wanted",
            "title": "Busco una suculenta",
            "category_id": categories["plants"],
        },
    )
    assert r.status_code == 201 and r.json()["item"] is None

    async def search(**params):
        return (await client.get(f"{API}/posts", params=params)).json()

    assert (await search())["total"] == 2
    page = await search(type="offer")
    assert [p["id"] for p in page["results"]] == [post_id]
    assert (await search(q="suculenta"))["total"] == 1
    assert (await search(category_id=categories["books"]))["total"] == 1
    page = await search(limit=1)
    assert page["total"] == 2 and len(page["results"]) == 1
    assert (await client.get(f"{API}/posts/{post_id}")).json()["title"] == "Libro de Cálculo"


async def test_validaciones_de_publicaciones(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")

    async def post(headers, **body):
        return await client.post(f"{API}/posts", headers=headers, json=body)

    assert (await post(ana, type="offer", title="Sin artículo")).status_code == 422
    assert (await post(ana, type="wanted", title="Sin categoría")).status_code == 422
    assert (await post(ana, type="wanted", title="Busco", category_id=999)).status_code == 400

    luis_item = await new_item(client, luis, categories["books"])
    assert (await post(ana, type="offer", title="Ajeno", item_id=luis_item)).status_code == 403
    await new_offer_post(client, luis, luis_item)
    assert (await post(luis, type="offer", title="Repetido", item_id=luis_item)).status_code == 409
    assert (await client.get(f"{API}/posts/999")).status_code == 404


async def test_cerrar_publicacion_libera_articulos(client, categories):
    ana = await register_and_login(client, "ana")
    luis = await register_and_login(client, "luis")
    book = await new_item(client, ana, categories["books"])
    post_id = await new_offer_post(client, ana, book)
    plant = await new_item(client, luis, categories["plants"])
    await make_offer(client, luis, post_id, [plant])

    assert (await client.post(f"{API}/posts/{post_id}/close", headers=luis)).status_code == 403
    r = await client.post(f"{API}/posts/{post_id}/close", headers=ana)
    assert r.status_code == 200 and r.json()["status"] == "closed"
    assert await item_status(client, ana, book) == "available"
    assert await item_status(client, luis, plant) == "available"
    assert (await client.get(f"{API}/offers/sent", headers=luis)).json()[0]["status"] == "rejected"
    assert (await client.post(f"{API}/posts/{post_id}/close", headers=ana)).status_code == 409
    assert (await client.post(f"{API}/posts/999/close", headers=ana)).status_code == 404
