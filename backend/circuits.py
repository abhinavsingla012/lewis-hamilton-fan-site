"""Validated, locally stored historical records; no third-party calls on page load."""
import json
from functools import lru_cache
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter(prefix="/api/circuits", tags=["World circuits"])

class CircuitRecord(BaseModel):
    id: str
    name: str
    country: str
    country_code: str
    locality: str
    lat: float
    lng: float
    wins: int
    podiums: int
    poles: int
    best_finish: int | None  # None when every visit ended without a classified finish
    races: int
    first_raced: int
    last_raced: int
    win_years: list[int]
    highlight: str
    image: str
    layout_id: str
    layout_seasons: str

class CircuitArchive(BaseModel):
    first_season: int
    cutoff_season: int
    updated_at: str
    source: str
    source_hash: str
    sources: dict[str, str]
    methodology: str
    total_circuits: int
    total_countries: int
    circuits: list[CircuitRecord]

@lru_cache(maxsize=1)
def read_snapshot() -> CircuitArchive:
    path = Path(__file__).parent / "data/hamilton-circuits.json"
    return CircuitArchive.model_validate(json.loads(path.read_text()))

@router.get("", response_model=CircuitArchive)
def list_circuits():
    return read_snapshot()

@router.get("/{circuit_id}", response_model=CircuitRecord)
def get_circuit(circuit_id: str):
    for circuit in read_snapshot().circuits:
        if circuit.id == circuit_id:
            return circuit
    raise HTTPException(status_code=404, detail="Circuit not found in Hamilton's career archive")