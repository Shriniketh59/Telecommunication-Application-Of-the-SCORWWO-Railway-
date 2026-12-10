"""FastAPI application: internal landline search endpoints."""

import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.security import require_internal_key
from database.connection import close_pool, open_pool
from models.schemas import HealthResponse, SearchResponse, SuggestResponse
from services.normalizer import InvalidQueryError
from services.search_service import database_ok, search_landlines, suggest_landlines

logger = logging.getLogger("search-engine")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    open_pool()
    logger.info("Database pool opened")
    yield
    close_pool()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Railway Landline Search Service",
        version="1.0.0",
        description="Internal search API. Called only by the Node.js gateway (X-Internal-Api-Key).",
        lifespan=lifespan,
        # Interactive docs only outside production.
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        openapi_url=None if settings.is_production else "/openapi.json",
    )

    @app.exception_handler(InvalidQueryError)
    async def invalid_query_handler(_request: Request, exc: InvalidQueryError):
        return JSONResponse(status_code=400, content={"detail": str(exc)})

    @app.exception_handler(Exception)
    async def unhandled_handler(_request: Request, exc: Exception):
        logger.exception("Unhandled error: %s", exc)
        return JSONResponse(status_code=500, content={"detail": "Internal search error"})

    protected = [Depends(require_internal_key)]

    @app.get("/internal/search", response_model=SearchResponse, response_model_by_alias=True, dependencies=protected)
    def search(
        q: str = Query(..., min_length=1, max_length=30, description="Full or partial landline number"),
        page: int = Query(1, ge=1, le=1000),
        page_size: int = Query(10, ge=1, le=50),
    ):
        return search_landlines(q, page=page, page_size=page_size)

    @app.get("/internal/suggest", response_model=SuggestResponse, response_model_by_alias=True, dependencies=protected)
    def suggest(
        q: str = Query(..., min_length=1, max_length=30),
        limit: int = Query(8, ge=1, le=20),
    ):
        try:
            return suggest_landlines(q, limit=limit)
        except InvalidQueryError:
            # Suggestions are best-effort while typing: return nothing instead of an error.
            return SuggestResponse(query=q, suggestions=[])

    @app.get("/internal/health", response_model=HealthResponse, dependencies=protected)
    def health():
        ok = database_ok()
        if not ok:
            raise HTTPException(status_code=503, detail="Database unavailable")
        return HealthResponse(status="ok", database="ok")

    return app
