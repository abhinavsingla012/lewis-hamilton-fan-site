"""Refresh Hamilton's race + qualifying results from Jolpica and write the site archive.

Run after each season (and after extending SEASON_META in archive.py):

    backend/.venv/bin/python backend/scripts/build_archive_snapshot.py

Add --offline to rebuild archive.json from the committed source files without fetching.

Writes:
  backend/data/hamilton-race-results-source.json   raw Jolpica race results (all seasons)
  backend/data/hamilton-qualifying-source.json     raw Jolpica qualifying results
  frontend/src/data/archive.json                   the archive bundled into the site
"""
import json
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from archive import build_archive  # noqa: E402

JOLPICA = "https://api.jolpi.ca/ergast/f1/drivers/hamilton"
DATA = ROOT / "data"
FRONTEND_ARCHIVE = ROOT.parent / "frontend/src/data/archive.json"
SESSION = requests.Session()
SESSION.headers["User-Agent"] = "Still-We-Rise-Archive/1.0"


def fetch_all(kind: str) -> list[dict]:
    rows, offset = [], 0
    while True:
        for attempt in range(4):
            response = SESSION.get(f"{JOLPICA}/{kind}.json", params={"limit": 100, "offset": offset}, timeout=40)
            if response.status_code not in (429, 502, 503, 504):
                break
            time.sleep(5 * (attempt + 1))
        response.raise_for_status()
        data = response.json()["MRData"]
        rows.extend(data["RaceTable"]["Races"])
        offset += 100
        if offset >= int(data["total"]):
            return rows
        time.sleep(1)


def main() -> None:
    results_path = DATA / "hamilton-race-results-source.json"
    qualifying_path = DATA / "hamilton-qualifying-source.json"
    if "--offline" in sys.argv:
        races = json.loads(results_path.read_text())
        qualifying = json.loads(qualifying_path.read_text())
    else:
        races = fetch_all("results")
        qualifying = fetch_all("qualifying")
        results_path.write_text(json.dumps(races, separators=(",", ":")))
        qualifying_path.write_text(json.dumps(qualifying, separators=(",", ":")))
    archive = build_archive(races, qualifying)
    FRONTEND_ARCHIVE.write_text(json.dumps(archive, separators=(",", ":")) + "\n")
    print(f"{archive['first_season']}-{archive['cutoff_season']}:", archive["stats"])


if __name__ == "__main__":
    main()
