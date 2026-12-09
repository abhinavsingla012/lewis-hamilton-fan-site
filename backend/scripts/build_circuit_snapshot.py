"""Rebuild the sourced 2007–2025 circuit archive and local map assets.

Run explicitly when refreshing historical data; never runs on page requests.
Public source locations are configured in backend/.env.
"""
import hashlib
import json
import os
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
import requests
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / ".env")
PUBLIC = ROOT.parent / "frontend/public/world-circuits"
DATA = ROOT / "data"
SESSION = requests.Session()
SESSION.headers["User-Agent"] = "Still-We-Rise-Circuit-Archive/1.0"

# Official GP poles, cross-checked against StatsF1 circuit palmares.
# Unlike first-on-grid or sprint qualifying, these are credited GP poles.
POLES = {"albert_park": 8, "baku": 1, "catalunya": 6, "bahrain": 3,
    "buddh": 0, "americas": 3, "fuji": 2, "hockenheimring": 2,
    "hungaroring": 9, "indianapolis": 1, "interlagos": 3, "istanbul": 0,
    "imola": 1, "jeddah": 1, "yeongam": 1, "sepang": 5, "vegas": 0,
    "ricard": 2, "losail": 1, "magny_cours": 0, "miami": 0,
    "rodriguez": 1, "monaco": 2, "villeneuve": 6, "monza": 7,
    "mugello": 1, "nurburgring": 1, "portimao": 1, "red_bull_ring": 3,
    "shanghai": 6, "silverstone": 7, "marina_bay": 4, "sochi": 2,
    "spa": 6, "suzuka": 2, "valencia": 1, "yas_marina": 5, "zandvoort": 0}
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
    "villeneuve": "The first of 105: Montreal 2007 delivered his maiden pole and Grand Prix victory in just his sixth start.",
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
    "shanghai": "Six Chinese Grand Prix wins through 2025. His 2025 Ferrari Sprint win is separate from these Grand Prix statistics.",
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
    if raw_path.exists():
        races = json.loads(raw_path.read_text())
    else:
        races, offset = [], 0
        while True:
            md = get(os.environ["JOLPICA_BASE_URL"] + "/drivers/hamilton/results.json", limit=100, offset=offset).json()["MRData"]
            races.extend(md["RaceTable"]["Races"])
            offset += 100
            if offset >= int(md["total"]):
                break
            time.sleep(1)
        races = [r for r in races if 2007 <= int(r["season"]) <= 2025]
        raw_path.write_text(json.dumps(races, separators=(",", ":")))
    # The raw file now spans every season (see build_archive_snapshot.py); this snapshot stays 2007–2025.
    races = [r for r in races if 2007 <= int(r["season"]) <= 2025]
    groups = defaultdict(list)
    for race in races:
        groups[race["Circuit"]["circuitId"]].append(race)
    svg_base = os.environ["CIRCUIT_SVG_BASE_URL"]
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
        first_win = f"First won here in {wins[0]['season']}; {len(wins)} Grand Prix {'victory' if len(wins) == 1 else 'victories'} across {len(entries)} appearances through 2025." if wins else f"Raced here {len(entries)} times between {years[0]} and {years[-1]}, with a best classified finish of P{min(finishes)}."
        circuits.append({"id": cid, "name": name, "country": country, "country_code": FLAGS[location["country"]],
            "locality": location["locality"], "lat": float(location["lat"]), "lng": float(location["long"]),
            "wins": len(wins), "podiums": sum(int(r["position"]) <= 3 for r in results), "poles": POLES[cid],
            "best_finish": min(finishes), "races": len(entries), "first_raced": years[0], "last_raced": years[-1],
            "win_years": [int(r["season"]) for r in wins], "highlight": HIGHLIGHTS.get(cid, first_win),
            "image": f"/world-circuits/{cid}.svg", "layout_id": layout["layoutId"], "layout_seasons": layout["seasons"]})
    circuits.sort(key=lambda c: (c["country"], c["name"]))
    for code in sorted({c["country_code"] for c in circuits}):
        dest = PUBLIC / f"flag-{code}.svg"
        if not dest.exists():
            dest.write_bytes(get(os.environ["FLAG_ASSET_BASE_URL"] + f"/{code}.svg").content)
    globe = PUBLIC / "countries.geojson"
    if not globe.exists():
        data = get(os.environ["GEOJSON_SOURCE_URL"]).json()
        for feature in data["features"]:
            feature["properties"] = {"name": feature["properties"].get("ADMIN", "")}
        globe.write_text(json.dumps(data, separators=(",", ":")))
    snapshot = {"cutoff_season": 2025, "updated_at": datetime.now(timezone.utc).isoformat(),
        "source": "Jolpica F1 race results / StatsF1 official pole positions", "source_hash": hashlib.sha256(raw_path.read_bytes()).hexdigest(),
        "sources": {"results": os.environ["JOLPICA_BASE_URL"] + "/drivers/hamilton/results.json",
            "poles": "https://www.statsf1.com/en/lewis-hamilton/palmarescircuit.aspx",
            "maps": "https://github.com/julesr0y/f1-circuits-svg", "borders": "https://www.naturalearthdata.com/about/terms-of-use/"},
        "methodology": "Grand Prix results only, through the 2025 Abu Dhabi GP. Sprint results excluded. Venues grouped by Jolpica circuitId (including renamed Grands Prix). Pole positions are officially credited poles, not sprint qualifying or inferred grid positions. Circuit images show the most recent layout raced in this archive, not every historical configuration.",
        "total_circuits": len(circuits), "total_countries": len({c["country_code"] for c in circuits}), "circuits": circuits}
    assert len(circuits) == 38, len(circuits)
    assert sum(c["wins"] for c in circuits) == 105
    assert sum(c["podiums"] for c in circuits) == 202
    assert sum(c["poles"] for c in circuits) == 104
    (DATA / "hamilton-circuits-2025.json").write_text(json.dumps(snapshot, indent=2) + "\n")
    # The site loads this static copy directly, so the globe never waits on the API.
    (ROOT.parent / "frontend/public/world-circuits/hamilton-circuits.json").write_text(json.dumps(snapshot, separators=(",", ":")) + "\n")
    print("BUILT", snapshot["total_circuits"], "circuits,", snapshot["total_countries"], "countries", flush=True)

if __name__ == "__main__":
    build()