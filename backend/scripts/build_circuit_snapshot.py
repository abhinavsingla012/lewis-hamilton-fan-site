"""Rebuild the per-circuit archive and local map assets.

Run after build_archive_snapshot.py (it reuses that script's committed race and
qualifying source files), so both datasets cover the same seasons:

    backend/.venv/bin/python backend/scripts/build_circuit_snapshot.py

Writes backend/data/hamilton-circuits.json and the copy the site loads,
frontend/public/world-circuits/hamilton-circuits.json. Source URLs can be
overridden in backend/.env.
"""
import hashlib
import json
import os
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
import sys

import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from archive import CUTOFF_SEASON, FIRST_SEASON, build_archive, credited_pole_keys  # noqa: E402

load_dotenv(ROOT / ".env")
JOLPICA_BASE_URL = os.environ.get("JOLPICA_BASE_URL", "https://api.jolpi.ca/ergast/f1")
CIRCUIT_SVG_BASE_URL = os.environ.get("CIRCUIT_SVG_BASE_URL", "https://raw.githubusercontent.com/julesr0y/f1-circuits-svg/main")
PUBLIC = ROOT.parent / "frontend/public/world-circuits"
DATA = ROOT / "data"
SESSION = requests.Session()
SESSION.headers["User-Agent"] = "Still-We-Rise-Circuit-Archive/1.0"

# Poles are officially credited GP poles (see archive.credited_pole_keys); through 2025 the
# per-circuit counts match StatsF1's circuit palmares exactly.
FLAGS = {"Australia": "au", "Azerbaijan": "az", "Spain": "es", "Bahrain": "bh",
    "India": "in", "USA": "us", "United States": "us", "Japan": "jp", "Germany": "de",
    "Hungary": "hu", "Brazil": "br", "Turkey": "tr", "Italy": "it", "Saudi Arabia": "sa",
    "Korea": "kr", "Malaysia": "my", "France": "fr", "Qatar": "qa", "Mexico": "mx",
    "Monaco": "mc", "Canada": "ca", "Portugal": "pt", "Austria": "at", "China": "cn",
    "UK": "gb", "Singapore": "sg", "Russia": "ru", "Belgium": "be", "UAE": "ae", "Netherlands": "nl"}
SVG_IDS = {"albert_park": "melbourne", "americas": "austin", "catalunya": "catalunya",
    "hockenheimring": "hockenheimring", "interlagos": "interlagos", "istanbul": "istanbul",
    "magny_cours": "magny-cours", "marina_bay": "marina-bay", "nurburgring": "nurburgring",
    "red_bull_ring": "spielberg", "ricard": "paul-ricard", "rodriguez": "mexico-city",
    "villeneuve": "montreal", "yas_marina": "yas-marina", "yeongam": "yeongam", "vegas": "las-vegas",
    "spa": "spa-francorchamps", "losail": "lusail"}
HIGHLIGHTS = {
    "silverstone": "In 2024, a ninth Silverstone victory set a new Formula 1 record for wins at a single circuit.",
    "villeneuve": "The first of {wins}: Montreal 2007 delivered his maiden pole and Grand Prix victory in just his sixth start.",
    "hungaroring": "His first Mercedes victory came here in 2013. Nine Hungarian poles underline an extraordinary one-lap record.",
    "interlagos": "World champion by a single point in 2008, with the title decided at the final corner of the final lap.",
    "portimao": "Victory in 2020 was number 92, taking him past Michael Schumacher's all-time Grand Prix wins record.",
    "sochi": "The century: in 2021 he became the first Formula 1 driver to reach 100 Grand Prix victories.",
    "istanbul": "A masterful wet-weather win in 2020 secured his seventh world championship, matching Michael Schumacher.",
    "spa": "His fifth Spa victory, in 2024, became career win number 105 following the final race classification.",
    "albert_park": "A podium on his Formula 1 debut in 2007 began an unprecedented run of nine consecutive rookie podiums.",
    "mugello": "Pole and victory at the only Tuscan Grand Prix, in 2020: a perfect winning record at Mugello.",
    "fuji": "Won the rain-soaked 2007 Japanese Grand Prix and took pole on both his visits to Fuji.",
    "indianapolis": "Won from pole in 2007, his only Formula 1 appearance at Indianapolis, just one week after his maiden win.",
    "shanghai": "Six Chinese Grand Prix wins. His 2025 Ferrari Sprint win is separate from these Grand Prix statistics.",
    "catalunya": "His first Grand Prix victory in red: Barcelona 2026 was career win number 106, and his first for Ferrari.",
    "madring": "Started fourth at the inaugural Madrid Grand Prix in 2026, before retiring after six laps.",
    "vegas": "Charged from tenth on the grid to second in 2024, his first podium on the Las Vegas Strip.",
    "monaco": "His first Monaco victory came in a dramatic, rain-hit 2008 race on the way to his maiden world title.",
    "bahrain": "Won the thrilling wheel-to-wheel 'Duel in the Desert' with Nico Rosberg in 2014.",
    "americas": "Won the inaugural Austin Grand Prix in 2012 and clinched his third world championship here in 2015.",
    "hockenheimring": "A remarkable charge from 14th on the grid to victory in the changeable conditions of 2018.",
    "jeddah": "Won the inaugural Saudi Arabian Grand Prix in 2021 to draw level on points heading to the season finale.",
    "ricard": "Four visits, four podiums, including consecutive victories at Paul Ricard in 2018 and 2019.",
}

def get(url, **params):
    for attempt in range(4):
        response = SESSION.get(url, params=params, timeout=40)
        if response.status_code not in (429, 502, 503, 504):
            response.raise_for_status()
            return response
        time.sleep(5 * (attempt + 1))
    response.raise_for_status()

def build():
    PUBLIC.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    raw_path = DATA / "hamilton-race-results-source.json"
    qualifying_path = DATA / "hamilton-qualifying-source.json"
    if not raw_path.exists() or not qualifying_path.exists():
        raise SystemExit("Run build_archive_snapshot.py first; it writes the race and qualifying source files.")
    races = [r for r in json.loads(raw_path.read_text()) if FIRST_SEASON <= int(r["season"]) <= CUTOFF_SEASON]
    qualifying = json.loads(qualifying_path.read_text())
    pole_keys = credited_pole_keys(qualifying)
    archive_stats = build_archive(races, qualifying)["stats"]
    groups = defaultdict(list)
    for race in races:
        groups[race["Circuit"]["circuitId"]].append(race)
    svg_base = CIRCUIT_SVG_BASE_URL
    metadata = get(svg_base + "/circuits.json").json()
    print("CIRCUITS", sorted(groups), flush=True)
    print("SVG IDS", [c["id"] for c in metadata], flush=True)
    circuits = []
    for cid, entries in groups.items():
        c = entries[-1]["Circuit"]
        location = c["Location"]
        results = [r["Results"][0] for r in entries]
        finishes = [int(r["position"]) for r in results if r.get("positionText", "").isdigit()]
        years = sorted({int(r["season"]) for r in entries})
        wins = [r for r in entries if r["Results"][0]["position"] == "1"]
        name = c["circuitName"]
        country = {"UK": "United Kingdom", "USA": "United States", "UAE": "United Arab Emirates", "Korea": "South Korea"}.get(location["country"], location["country"])
        svg_id = SVG_IDS.get(cid, cid)
        meta = next((m for m in metadata if m["id"] == svg_id), None)
        if meta is None:
            raise ValueError(f"Map SVG ID for {cid}: {svg_id}")
        # Choose last layout Hamilton raced, not a future layout or Sakhir outer loop.
        def includes_year(layout):
            for token in layout["seasons"].split(","):
                ends = [int(v) for v in token.split("-")]
                if ends[0] <= years[-1] <= ends[-1]:
                    return True
            return False
        layout = next((l for l in reversed(meta["layouts"]) if includes_year(l)), meta["layouts"][-1])
        if cid == "bahrain":
            layout = meta["layouts"][0]
        image = PUBLIC / f"{cid}.svg"
        if not image.exists():
            image.write_bytes(get(svg_base + f"/circuits/minimal/white/{layout['layoutId']}.svg").content)
        best = min(finishes) if finishes else None
        if wins:
            first_win = f"First won here in {wins[0]['season']}; {len(wins)} Grand Prix {'victory' if len(wins) == 1 else 'victories'} across {len(entries)} appearances through {CUTOFF_SEASON}."
        elif best:
            first_win = f"Raced here {len(entries)} times between {years[0]} and {years[-1]}, with a best classified finish of P{best}."
        else:
            first_win = f"Raced here {len(entries)} {'time' if len(entries) == 1 else 'times'} without a classified finish."
        circuits.append({"id": cid, "name": name, "country": country, "country_code": FLAGS[location["country"]],
            "locality": location["locality"], "lat": float(location["lat"]), "lng": float(location["long"]),
            "wins": len(wins), "podiums": sum(int(r["position"]) <= 3 for r in results), "poles": sum((r["season"], r["raceName"]) in pole_keys for r in entries),
            "best_finish": best, "races": len(entries), "first_raced": years[0], "last_raced": years[-1],
            "win_years": [int(r["season"]) for r in wins], "highlight": HIGHLIGHTS.get(cid, first_win).format(wins=archive_stats["wins"]),
            "image": f"/world-circuits/{cid}.svg", "layout_id": layout["layoutId"], "layout_seasons": layout["seasons"]})
    circuits.sort(key=lambda c: (c["country"], c["name"]))
    for code in sorted({c["country_code"] for c in circuits}):
        dest = PUBLIC / f"flag-{code}.svg"
        if not dest.exists():
            dest.write_bytes(get(os.environ["FLAG_ASSET_BASE_URL"] + f"/{code}.svg").content)  # only needed for a new country
    globe = PUBLIC / "countries.geojson"
    if not globe.exists():
        data = get(os.environ["GEOJSON_SOURCE_URL"]).json()
        for feature in data["features"]:
            feature["properties"] = {"name": feature["properties"].get("ADMIN", "")}
        globe.write_text(json.dumps(data, separators=(",", ":")))
    snapshot = {"first_season": FIRST_SEASON, "cutoff_season": CUTOFF_SEASON, "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": "Jolpica F1 race and qualifying results", "source_hash": hashlib.sha256(raw_path.read_bytes()).hexdigest(),
        "sources": {"results": JOLPICA_BASE_URL + "/drivers/hamilton/results.json",
            "poles": JOLPICA_BASE_URL + "/drivers/hamilton/qualifying.json",
            "maps": "https://github.com/julesr0y/f1-circuits-svg", "borders": "https://www.naturalearthdata.com/about/terms-of-use/"},
        "methodology": f"Grand Prix results only, through the {CUTOFF_SEASON} Abu Dhabi GP. Sprint results excluded. Venues grouped by Jolpica circuitId (including renamed Grands Prix). Pole positions are officially credited poles, not sprint qualifying or inferred grid positions. Circuit images show the most recent layout raced in this archive, not every historical configuration.",
        "total_circuits": len(circuits), "total_countries": len({c["country_code"] for c in circuits}), "circuits": circuits}
    # Per-circuit totals must add up to the career archive the rest of the site uses.
    for stat in ("wins", "podiums", "poles"):
        total = sum(c[stat] for c in circuits)
        assert total == archive_stats[stat], (stat, total, archive_stats[stat])
    (DATA / "hamilton-circuits.json").write_text(json.dumps(snapshot, indent=2) + "\n")
    # The site loads this static copy directly, so the globe never waits on the API.
    (ROOT.parent / "frontend/public/world-circuits/hamilton-circuits.json").write_text(json.dumps(snapshot, separators=(",", ":")) + "\n")
    print("BUILT", snapshot["total_circuits"], "circuits,", snapshot["total_countries"], "countries", flush=True)

if __name__ == "__main__":
    build()