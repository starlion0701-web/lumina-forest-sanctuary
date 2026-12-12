"""FastAPI backend for Lumina Forest (빛숲) meditation & healing PWA."""

from __future__ import annotations

import os
import random
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from ai_healing import generate_healing_prescription
from supabase_store import SupabaseStore

# Load local .env first, then workspace root .env if present
SERVER_DIR = Path(__file__).resolve().parent
load_dotenv(SERVER_DIR / ".env")
load_dotenv(SERVER_DIR.parent.parent / ".env")

app = FastAPI(title="Lumina Forest (빛숲) API", version="1.0.0")

cors_origins_env = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,https://script.google.com,https://script.googleusercontent.com",
)
allowed_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = SupabaseStore()

STAR_PALETTE = ["#FDE68A", "#FCD34D", "#C4B5FD", "#93C5FD", "#A7F3D0", "#FBCFE8"]
DEFAULT_STAR_NAMES = [
    "고요의 별",
    "반딧불이의 별",
    "새벽바람의 별",
    "은빛 숲의 별",
    "잔잔한 숨결의 별",
    "달빛 이슬의 별",
    "따뜻한 쉼표의 별",
]


class PrescribeRequest(BaseModel):
    user_key: str = Field(..., min_length=8, max_length=128)
    feeling: str = Field(..., min_length=1, max_length=500)
    mood_tag: str | None = Field(default=None, max_length=40)


class CreateStarRequest(BaseModel):
    user_key: str = Field(..., min_length=8, max_length=128)
    star_name: str | None = Field(default=None, max_length=40)
    mood_before: str | None = Field(default=None, max_length=40)
    mood_after: str | None = Field(default=None, max_length=40)
    mode: str = Field(default="meditation", max_length=30)
    duration_seconds: int = Field(default=60, ge=0, le=86400)
    reflection: str | None = Field(default=None, max_length=300)
    star_x: float | None = Field(default=None, ge=0.05, le=0.95)
    star_y: float | None = Field(default=None, ge=0.06, le=0.58)
    star_color: str | None = Field(default=None, max_length=20)


class SavePresetRequest(BaseModel):
    user_key: str = Field(..., min_length=8, max_length=128)
    name: str = Field(..., min_length=1, max_length=40)
    mix_config: dict[str, Any]


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "lumina-forest-api",
        "supabase_connected": store.configured,
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")),
    }


@app.post("/api/ai/prescribe")
async def prescribe_healing(req: PrescribeRequest) -> dict[str, Any]:
    result = await generate_healing_prescription(req.feeling, req.mood_tag)
    record = {
        "user_key": req.user_key,
        "feeling_input": req.feeling,
        "title": result["title"],
        "empathy_message": result["empathy_message"],
        "guided_steps": result["guided_steps"],
        "recommended_breath": result["recommended_breath"],
        "recommended_bowl_hz": result["recommended_bowl_hz"],
        "recommended_mix": result["recommended_mix"],
    }
    saved: dict[str, Any] = record
    if store.configured:
        try:
            saved = await store.save_prescription(record)
        except Exception:
            saved = record

    return {
        "ok": True,
        "prescription": {
            **result,
            "id": saved.get("id"),
            "created_at": saved.get("created_at"),
        },
    }


@app.get("/api/ai/prescriptions")
async def get_prescriptions(user_key: str = Query(..., min_length=8)) -> dict[str, Any]:
    try:
        items = await store.list_prescriptions(user_key)
        return {"ok": True, "items": items}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase read error: {exc}") from exc


@app.get("/api/stars")
async def get_stars(user_key: str = Query(..., min_length=8)) -> dict[str, Any]:
    try:
        stars = await store.list_stars(user_key)
        total_seconds = sum(int(s.get("duration_seconds") or 0) for s in stars)
        return {
            "ok": True,
            "stars": stars,
            "stats": {
                "total_stars": len(stars),
                "total_minutes": round(total_seconds / 60, 1),
            },
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase read error: {exc}") from exc


@app.post("/api/stars")
async def create_star(req: CreateStarRequest) -> dict[str, Any]:
    payload = {
        "user_key": req.user_key,
        "star_name": (req.star_name or random.choice(DEFAULT_STAR_NAMES)).strip(),
        "mood_before": req.mood_before,
        "mood_after": req.mood_after,
        "mode": req.mode,
        "duration_seconds": req.duration_seconds,
        "reflection": req.reflection,
        "star_x": req.star_x if req.star_x is not None else round(random.uniform(0.10, 0.90), 4),
        "star_y": req.star_y if req.star_y is not None else round(random.uniform(0.09, 0.50), 4),
        "star_color": req.star_color or random.choice(STAR_PALETTE),
    }
    try:
        star = await store.create_star(payload)
        return {"ok": True, "star": star}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase write error: {exc}") from exc


@app.delete("/api/stars/{star_id}")
async def delete_star(star_id: str, user_key: str = Query(..., min_length=8)) -> dict[str, Any]:
    try:
        await store.delete_star(user_key, star_id)
        return {"ok": True}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase delete error: {exc}") from exc


@app.get("/api/presets")
async def get_presets(user_key: str = Query(..., min_length=8)) -> dict[str, Any]:
    try:
        presets = await store.list_presets(user_key)
        return {"ok": True, "presets": presets}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase read error: {exc}") from exc


@app.post("/api/presets")
async def create_preset(req: SavePresetRequest) -> dict[str, Any]:
    payload = {
        "user_key": req.user_key,
        "name": req.name.strip(),
        "mix_config": req.mix_config,
    }
    try:
        preset = await store.save_preset(payload)
        return {"ok": True, "preset": preset}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase write error: {exc}") from exc


@app.delete("/api/presets/{preset_id}")
async def remove_preset(preset_id: str, user_key: str = Query(..., min_length=8)) -> dict[str, Any]:
    try:
        await store.delete_preset(user_key, preset_id)
        return {"ok": True}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Supabase delete error: {exc}") from exc


# Serve built React PWA (Cloud Run unified fullstack container or local dist)
STATIC_CANDIDATES = [
    SERVER_DIR / "static",
    SERVER_DIR.parent / "client" / "dist",
]
STATIC_DIR = next((p for p in STATIC_CANDIDATES if (p / "index.html").exists()), None)

if STATIC_DIR is not None:
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    media_dir = STATIC_DIR / "media"
    if media_dir.exists():
        app.mount("/media", StaticFiles(directory=str(media_dir)), name="media")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str) -> FileResponse:
        candidate = (STATIC_DIR / full_path).resolve()
        if (
            full_path
            and candidate.is_file()
            and str(candidate).startswith(str(STATIC_DIR.resolve()))
        ):
            return FileResponse(str(candidate))
        return FileResponse(str(STATIC_DIR / "index.html"))


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8085"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
