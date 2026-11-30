"""Configuración compartida de las pruebas.

Las pruebas se ejecutan contra una base de PostgreSQL separada
(reusalo_test). Antes de cada prueba se recrean las tablas, de modo que
cada caso parte de una base vacía.
"""

import os
from decimal import Decimal

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.database import Base, get_db
from app.main import app
from app.models import Category, Role, User

TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+asyncpg://postgres:postgres@localhost:5440/reusalo_test",
)
PASSWORD = "Secreta123"
API = "/api/v1"


@pytest.fixture
async def engine():
    # NullPool: cada sesión abre su propia conexión, lo que permite probar
    # peticiones concurrentes de verdad.
    eng = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await eng.dispose()


@pytest.fixture
def sessionmaker(engine):
    return async_sessionmaker(engine, expire_on_commit=False)


@pytest.fixture
async def client(sessionmaker):
    """Cliente HTTP que habla con la API en memoria, usando la base de prueba."""

    async def override_get_db():
        async with sessionmaker() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.fixture
async def categories(sessionmaker):
    async with sessionmaker() as db:
        books = Category(name="Libros", avg_weight_kg=Decimal("0.80"))
        plants = Category(name="Plantas", avg_weight_kg=Decimal("1.20"))
        db.add_all([books, plants])
        await db.commit()
        return {"books": books.id, "plants": plants.id}


# ---------- Utilidades ----------


async def register_and_login(client: AsyncClient, name: str) -> dict:
    """Registra un usuario y devuelve el encabezado con su token."""
    email = f"{name}@iberopuebla.mx"
    r = await client.post(
        f"{API}/auth/register",
        json={"email": email, "full_name": name.title(), "password": PASSWORD},
    )
    assert r.status_code == 201, r.text
    r = await client.post(f"{API}/auth/login", data={"username": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def set_role(sessionmaker, name: str, role: Role) -> None:
    async with sessionmaker() as db:
        await db.execute(
            update(User).where(User.email == f"{name}@iberopuebla.mx").values(role=role)
        )
        await db.commit()


async def new_item(client, headers, category_id, title="Artículo") -> int:
    r = await client.post(
        f"{API}/items",
        headers=headers,
        json={"category_id": category_id, "title": title, "condition": "good"},
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def new_offer_post(client, headers, item_id, title="Doy esto") -> int:
    r = await client.post(
        f"{API}/posts", headers=headers, json={"type": "offer", "title": title, "item_id": item_id}
    )
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def make_offer(client, headers, post_id, item_ids) -> dict:
    r = await client.post(
        f"{API}/posts/{post_id}/offers", headers=headers, json={"item_ids": item_ids}
    )
    assert r.status_code == 201, r.text
    return r.json()


async def item_status(client, headers, item_id) -> str:
    mine = (await client.get(f"{API}/items/mine", headers=headers)).json()
    return next(i["status"] for i in mine if i["id"] == item_id)
