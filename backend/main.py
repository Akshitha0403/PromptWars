"""
FamilyGuard AI – FastAPI Application Entry Point
"""
import os
import logging
from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 FamilyGuard AI starting up...")
    yield
    logger.info("👋 FamilyGuard AI shutting down...")


# ── App factory ───────────────────────────────────────────────────────────────

app = FastAPI(
    title="FamilyGuard AI",
    description=(
        "AI-powered family health assistant. Analyzes food products for allergens "
        "and provides personalized health guidance based on family medical profiles."
    ),
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    lifespan=lifespan,
)

# CORS
allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:8000,http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────────────────────
from backend.routers.family import router as family_router
from backend.routers.analysis import router as analysis_router
from backend.routers.health import router as health_router

app.include_router(family_router)
app.include_router(analysis_router)
app.include_router(health_router)

# ── Health check ──────────────────────────────────────────────────────────────

@app.get("/api/ping")
async def ping():
    return {"status": "ok", "service": "FamilyGuard AI", "version": "1.0.0"}


# ── Serve frontend ────────────────────────────────────────────────────────────

FRONTEND_DIR = Path(__file__).parent.parent / "frontend"

if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve the SPA frontend for any non-API route."""
        index_file = FRONTEND_DIR / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        return {"error": "Frontend not found. Build the frontend first."}

    @app.get("/")
    async def root():
        index_file = FRONTEND_DIR / "index.html"
        if index_file.exists():
            return FileResponse(str(index_file))
        return {"message": "FamilyGuard AI API is running. Docs: /api/docs"}

else:
    @app.get("/")
    async def root():
        return {
            "message": "FamilyGuard AI API is running",
            "docs": "/api/docs",
            "note": "Frontend directory not found. Start the frontend separately.",
        }
