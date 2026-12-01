"""Carga datos de demostración: categorías, usuarios, artículos y publicaciones.

Uso local:   python -m scripts.seed
Con Docker:  docker compose exec api python -m scripts.seed

Solo carga datos si la base está vacía. Contraseña de todos los usuarios: Demo12345
"""

import asyncio
from decimal import Decimal

from sqlalchemy import select

from app.database import SessionLocal
from app.dependencies import hash_password
from app.models import (
    Category,
    Item,
    ItemCondition,
    ItemStatus,
    Offer,
    OfferItem,
    Post,
    PostType,
    Role,
    User,
)

PASSWORD = "Demo12345"

CATEGORIES = {
    "Libros": "0.80",
    "Electrónica": "0.50",
    "Material de laboratorio": "0.40",
    "Ropa": "0.60",
    "Muebles y hogar": "4.00",
    "Plantas": "1.20",
}

USERS = [
    ("admin@iberopuebla.mx", "Administración ReÚsalo", Role.admin),
    ("moderador@iberopuebla.mx", "Moderación ReÚsalo", Role.moderator),
    ("ana@iberopuebla.mx", "Ana López", Role.student),
    ("luis@iberopuebla.mx", "Luis Hernández", Role.student),
    ("sofia@iberopuebla.mx", "Sofía Ramírez", Role.student),
]

# (dueño, título, categoría, condición, descripción)
ITEMS = [
    (
        "ana",
        "Cálculo de Stewart, 8.ª edición",
        "Libros",
        ItemCondition.good,
        "Con algunas notas a lápiz.",
    ),
    (
        "ana",
        "Lámpara de escritorio LED",
        "Muebles y hogar",
        ItemCondition.used,
        "Funciona perfecto.",
    ),
    ("ana", "Sudadera talla M", "Ropa", ItemCondition.good, ""),
    ("luis", "Calculadora TI-84 Plus", "Electrónica", ItemCondition.good, "Incluye cable USB."),
    ("luis", "Maceta con suculenta", "Plantas", ItemCondition.new, ""),
    ("luis", "Física de Serway, tomo 1", "Libros", ItemCondition.used, ""),
    ("sofia", "Bata de laboratorio talla S", "Material de laboratorio", ItemCondition.good, ""),
    ("sofia", "Audífonos con cable", "Electrónica", ItemCondition.used, ""),
    ("sofia", "Química General de Chang", "Libros", ItemCondition.good, "Edición 12."),
]


async def main() -> None:
    async with SessionLocal() as db:
        if await db.scalar(select(Category).limit(1)):
            print("La base ya tiene datos; no se cargó nada.")
            return

        cats = {n: Category(name=n, avg_weight_kg=Decimal(w)) for n, w in CATEGORIES.items()}
        users = {
            email.split("@")[0]: User(
                email=email, full_name=name, role=role, hashed_password=hash_password(PASSWORD)
            )
            for email, name, role in USERS
        }
        db.add_all([*cats.values(), *users.values()])
        await db.flush()

        items = {}
        for owner, title, cat, cond, desc in ITEMS:
            item = Item(
                owner_id=users[owner].id,
                category_id=cats[cat].id,
                title=title,
                condition=cond,
                description=desc,
            )
            items[title] = item
            db.add(item)
        await db.flush()

        def commit_item(title):
            items[title].status = ItemStatus.committed
            return items[title]

        # Publicaciones
        calculo = commit_item("Cálculo de Stewart, 8.ª edición")
        post_libro = Post(
            author_id=users["ana"].id,
            category_id=calculo.category_id,
            type=PostType.offer,
            item_id=calculo.id,
            title="Doy libro de Cálculo de Stewart",
            description="Ideal para Cálculo Diferencial. Entrega en la biblioteca.",
        )
        bata = commit_item("Bata de laboratorio talla S")
        post_bata = Post(
            author_id=users["sofia"].id,
            category_id=bata.category_id,
            type=PostType.offer,
            item_id=bata.id,
            title="Bata de laboratorio casi nueva",
            description="Solo la usé un semestre.",
        )
        lampara = commit_item("Lámpara de escritorio LED")
        post_busco = Post(
            author_id=users["ana"].id,
            category_id=cats["Electrónica"].id,
            type=PostType.wanted,
            item_id=lampara.id,
            title="Busco calculadora científica",
            description="Puedo dar a cambio mi lámpara de escritorio.",
        )
        db.add_all([post_libro, post_bata, post_busco])
        await db.flush()

        # Una oferta pendiente de Luis sobre el libro de Ana
        maceta = commit_item("Maceta con suculenta")
        fisica = commit_item("Física de Serway, tomo 1")
        db.add(
            Offer(
                post_id=post_libro.id,
                bidder_id=users["luis"].id,
                message="Te cambio la maceta y mi libro de Física.",
                offer_items=[OfferItem(item_id=maceta.id), OfferItem(item_id=fisica.id)],
            )
        )
        await db.commit()

    print("Datos de demostración cargados.")
    print(f"Usuarios: {', '.join(e for e, _, _ in USERS)}")
    print(f"Contraseña de todos: {PASSWORD}")


if __name__ == "__main__":
    asyncio.run(main())
