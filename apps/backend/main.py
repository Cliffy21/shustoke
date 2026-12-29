from __future__ import annotations

import secrets
import tempfile
import uuid
import warnings
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from PIL import Image, UnidentifiedImageError
from redis.asyncio import Redis
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session
from starlette.middleware.base import BaseHTTPMiddleware

from database import get_db, get_engine
from models import Product, ProductImage
from rate_limit import RateLimitMiddleware
from schemas import ProductUpdate
from settings import get_settings

settings = get_settings()
settings.upload_dir.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(application: FastAPI):
    redis_client: Redis | None = None
    if settings.redis_url:
        redis_host = urlsplit(settings.redis_url).hostname
        is_local_redis = redis_host in {"localhost", "127.0.0.1", "::1"}
        if settings.node_env == "production" or is_local_redis:
            candidate = Redis.from_url(settings.redis_url, socket_connect_timeout=2, socket_timeout=2)
            try:
                await candidate.ping()
                redis_client = candidate
            except Exception as error:
                await candidate.aclose()
                if settings.node_env == "production":
                    raise RuntimeError("Redis is required for production rate limiting") from error
    elif settings.node_env == "production":
        raise RuntimeError("REDIS_URL is required in production")

    application.state.redis = redis_client
    try:
        yield
    finally:
        if redis_client:
            await redis_client.aclose()


is_production = settings.node_env == "production"
app = FastAPI(
    title="Shusto Store API",
    version="1.0.0",
    docs_url=None if is_production else "/docs",
    openapi_url=None if is_production else "/openapi.json",
    lifespan=lifespan,
)
app.add_middleware(RateLimitMiddleware, production=is_production)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response


app.add_middleware(SecurityHeadersMiddleware)

bearer = HTTPBearer(auto_error=False)


def require_admin(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> None:
    expected_token = get_settings().admin_api_token
    if not expected_token or len(expected_token) < 32:
        raise HTTPException(status_code=503, detail="Admin API authentication is not configured")
    if not credentials or credentials.scheme.lower() != "bearer" or not secrets.compare_digest(
        credentials.credentials, expected_token
    ):
        raise HTTPException(status_code=401, detail="Invalid admin token")


def product_payload(product: Product, image_url: str | None = None) -> dict:
    return {
        "id": product.id,
        "name": product.name,
        "category": product.category,
        "priceCents": product.price_cents,
        "badge": product.badge,
        "color": product.color,
        "mark": product.mark,
        "inStock": product.stock > 0,
        "imageUrl": image_url,
    }


def admin_product_payload(product: Product) -> dict:
    return {
        **product_payload(product),
        "sku": product.sku,
        "stock": product.stock,
        "active": product.active,
    }


def latest_image_subquery():
    return (
        select(ProductImage.storage_name)
        .where(ProductImage.product_id == Product.id)
        .order_by(ProductImage.created_at.desc())
        .limit(1)
        .scalar_subquery()
    )


@app.get("/api/v1/health")
def health() -> dict[str, str]:
    if not get_settings().database_url:
        return {"status": "ok", "database": "not-configured"}
    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
        return {"status": "ok", "database": "ok"}
    except Exception:
        raise HTTPException(status_code=503, detail="PostgreSQL is unavailable") from None


@app.get("/api/v1/products")
def list_products(
    search: Annotated[str, Query(max_length=100)] = "",
    db: Session = Depends(get_db),
) -> list[dict]:
    statement = (
        select(Product, latest_image_subquery().label("image_url"))
        .where(Product.active.is_(True))
        .order_by(Product.created_at.asc())
    )
    normalized_search = search.strip()
    if normalized_search:
        term = f"%{normalized_search}%"
        statement = statement.where(
            func.lower(Product.name).like(term.lower())
            | func.lower(Product.category).like(term.lower())
        )
    return [product_payload(product, f"/media/{image}" if image else None) for product, image in db.execute(statement)]


@app.get("/api/v1/admin/products", dependencies=[Depends(require_admin)])
def list_admin_products(db: Session = Depends(get_db)) -> list[dict]:
    products = db.scalars(select(Product).order_by(Product.created_at.asc())).all()
    return [admin_product_payload(product) for product in products]


@app.patch("/api/v1/admin/products/{product_id}", dependencies=[Depends(require_admin)])
def update_product(
    product_id: str,
    update: ProductUpdate,
    db: Session = Depends(get_db),
) -> dict:
    try:
        changes = update.changes()
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    for key, value in changes.items():
        setattr(product, key, value)
    if "stock" in changes:
        product.in_stock = product.stock > 0
    db.commit()
    db.refresh(product)
    return admin_product_payload(product)


@app.get("/api/v1/admin/assets", dependencies=[Depends(require_admin)])
def list_assets(db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(
        select(ProductImage, Product.name)
        .join(Product, Product.id == ProductImage.product_id)
        .order_by(ProductImage.created_at.desc())
    ).all()
    return [
        {
            "id": asset.id,
            "name": asset.name,
            "product": product_name,
            "productId": asset.product_id,
            "category": asset.category,
            "createdAt": asset.created_at.isoformat() if asset.created_at else datetime.now().isoformat(),
            "url": f"/media/{asset.storage_name}",
        }
        for asset, product_name in rows
    ]


@app.post("/api/v1/admin/products/{product_id}/images", status_code=201, dependencies=[Depends(require_admin)])
async def upload_product_image(
    product_id: str,
    file: Annotated[UploadFile, File()],
    category: Annotated[str, Form()],
    db: Session = Depends(get_db),
) -> dict:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if category not in {"Running", "Lifestyle", "Everyday"}:
        raise HTTPException(status_code=400, detail="Unsupported image category")
    if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP files are allowed")

    temporary_path: Path | None = None
    try:
        total_bytes = 0
        with tempfile.NamedTemporaryFile(dir=settings.upload_dir, suffix=".upload", delete=False) as output:
            temporary_path = Path(output.name)
            while chunk := await file.read(1024 * 1024):
                total_bytes += len(chunk)
                if total_bytes > settings.max_upload_bytes:
                    raise HTTPException(status_code=413, detail="Image exceeds the 10 MB limit")
                output.write(chunk)
        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="The uploaded image is empty")

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                with Image.open(temporary_path) as image:
                    image_format = image.format
                    width, height = image.size
                    image.verify()
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError, Image.DecompressionBombWarning) as error:
            raise HTTPException(status_code=400, detail="The upload is not a valid image") from error
        if width > 12_000 or height > 12_000:
            raise HTTPException(status_code=400, detail="Image dimensions must not exceed 12,000 pixels")

        mime_extensions = {"JPEG": ("image/jpeg", ".jpg"), "PNG": ("image/png", ".png"), "WEBP": ("image/webp", ".webp")}
        detected = mime_extensions.get(image_format or "")
        if not detected or detected[0] != file.content_type:
            raise HTTPException(status_code=400, detail="Image content does not match its file type")

        storage_name = f"{uuid.uuid4().hex}{detected[1]}"
        destination = settings.upload_dir / storage_name
        temporary_path.replace(destination)
        asset = ProductImage(
            id=str(uuid.uuid4()),
            product_id=product.id,
            name=Path(file.filename or "product-image").name[:255],
            category=category,
            storage_name=storage_name,
            content_type=detected[0],
        )
        db.add(asset)
        try:
            db.commit()
        except Exception:
            db.rollback()
            destination.unlink(missing_ok=True)
            raise
        db.refresh(asset)
        return {
            "id": asset.id,
            "name": asset.name,
            "product": product.name,
            "productId": product.id,
            "category": asset.category,
            "createdAt": asset.created_at.isoformat() if asset.created_at else datetime.now().isoformat(),
            "url": f"/media/{asset.storage_name}",
        }
    finally:
        if temporary_path:
            temporary_path.unlink(missing_ok=True)
        await file.close()


@app.delete("/api/v1/admin/assets/{asset_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_asset(asset_id: str, db: Session = Depends(get_db)) -> None:
    asset = db.get(ProductImage, asset_id)
    if not asset:
        raise HTTPException(status_code=404, detail="Image not found")
    image_path = settings.upload_dir / asset.storage_name
    db.delete(asset)
    db.commit()
    image_path.unlink(missing_ok=True)


@app.get("/media/{storage_name}")
def get_uploaded_image(storage_name: str, db: Session = Depends(get_db)) -> FileResponse:
    if not storage_name or Path(storage_name).name != storage_name:
        raise HTTPException(status_code=404, detail="Image not found")
    asset = db.scalar(select(ProductImage).where(ProductImage.storage_name == storage_name))
    if not asset:
        raise HTTPException(status_code=404, detail="Image not found")
    image_path = settings.upload_dir / asset.storage_name
    if not image_path.is_file():
        raise HTTPException(status_code=404, detail="Image file is missing")
    return FileResponse(image_path, media_type=asset.content_type, filename=asset.name, content_disposition_type="inline")
