import mimetypes
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Fix Windows Registry issue where .js is mapped to text/plain (breaks ES module scripts)
mimetypes.init()
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("application/wasm", ".wasm")

from app.database import Base, SessionLocal, engine
from app.routers import admin, auth, buyer, files, messages, supplier
from app.seed import ensure_default_admin

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_default_admin(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="VietProcure B2B — E-Procurement Prototype API",
    description="API Prototype hệ thống E-Procurement B2B với phân quyền Admin/Buyer/Supplier, bảo mật báo giá và quy trình thu mua số hóa.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(buyer.router)
app.include_router(supplier.router)
app.include_router(messages.router)
app.include_router(files.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "vietprocure-e-procurement-api",
        "frontend_bundled": FRONTEND_DIST_DIR.exists() and (FRONTEND_DIST_DIR / "index.html").exists(),
    }


# Serve prebuilt React SPA when frontend/dist exists (single-server portable mode!)
if FRONTEND_DIST_DIR.exists() and (FRONTEND_DIST_DIR / "index.html").exists():
    assets_dir = FRONTEND_DIST_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        # Never swallow API or OpenAPI routes
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Không tìm thấy API endpoint.")

        candidate = (FRONTEND_DIST_DIR / full_path).resolve()
        try:
            candidate.relative_to(FRONTEND_DIST_DIR.resolve())
        except ValueError:
            raise HTTPException(status_code=404, detail="Không tìm thấy tài nguyên.")

        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIST_DIR / "index.html"))
