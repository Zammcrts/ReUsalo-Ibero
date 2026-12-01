from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.errors import DomainError, domain_error_handler
from app.routes import api_router

STATIC_DIR = Path(__file__).parent / "static"

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Marketplace de trueque para la comunidad Ibero Puebla: publica "
        "artículos, recibe ofertas de otros objetos o pide lo que buscas."
    ),
)

app.add_exception_handler(DomainError, domain_error_handler)
app.include_router(api_router)

# Interfaz web: archivos estáticos servidos por la misma API
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
async def index():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health", tags=["Sistema"])
async def health():
    return {"status": "ok"}
