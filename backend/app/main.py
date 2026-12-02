"""AudienceLens API entry point.  Run: uv run uvicorn app.main:app --reload"""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes_activation import router as activation_router
from app.api.routes_ai import router as ai_router
from app.api.routes_auth import router as auth_router
from app.api.routes_library import router as library_router
from app.api.routes_meta import router as meta_router
from app.api.routes_overlap import router as overlap_router
from app.api.routes_reports import router as reports_router
from app.api.routes_search import router as search_router
from app.api.routes_workflow import router as workflow_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.6.0",
        description="Audience analytics on a fully synthetic dataset. Portfolio project.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Cache-Control", "no-store")
        return response

    app.include_router(meta_router)
    app.include_router(auth_router)
    app.include_router(reports_router)
    app.include_router(overlap_router)
    app.include_router(search_router)
    app.include_router(ai_router)
    app.include_router(workflow_router)
    app.include_router(activation_router)
    app.include_router(library_router)
    return app


app = create_app()
