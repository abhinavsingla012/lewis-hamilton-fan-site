import json
import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI
from pydantic import BaseModel, ConfigDict
from starlette.middleware.cors import CORSMiddleware

from archive import build_archive
from circuits import router as circuits_router

ROOT_DIR = Path(__file__).parent
DATA_DIR = ROOT_DIR / "data"
load_dotenv(ROOT_DIR / ".env")
app = FastAPI(title="Still We Rise Archive")
api_router = APIRouter(prefix="/api")


class Archive(BaseModel):
    model_config = ConfigDict(extra="ignore")
    source: str
    first_season: int
    cutoff_season: int
    updated_at: str
    stats: dict
    seasons: list[dict]
    tracks: list[dict]
    victories: list[dict]


@lru_cache(maxsize=1)
def load_archive() -> dict:
    """The archive is built from the committed Jolpica snapshot; refresh it with
    scripts/build_archive_snapshot.py rather than calling Jolpica on page requests."""
    races = json.loads((DATA_DIR / "hamilton-race-results-source.json").read_text())
    qualifying = json.loads((DATA_DIR / "hamilton-qualifying-source.json").read_text())
    return build_archive(races, qualifying)


@api_router.get("/")
async def root():
    return {"message": "Still We Rise archive online"}


@api_router.get("/archive", response_model=Archive)
def get_archive():
    return load_archive()


app.include_router(api_router)
app.include_router(circuits_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","), allow_methods=["*"], allow_headers=["*"])
