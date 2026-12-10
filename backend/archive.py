"""Pure archive builder shared by the API and the static snapshot script.

No database or network access here: callers pass in Jolpica race results (and,
optionally, qualifying results) and get back the archive payload the site uses.
"""
from collections import Counter, defaultdict
from datetime import datetime, timezone

# Official season outcome: (championship position, season points incl. sprints, team, car).
# Extend this table when a new season completes, then rerun scripts/build_archive_snapshot.py.
SEASON_META = {
    2007: (2, 109, "McLaren", "MP4-22"), 2008: (1, 98, "McLaren", "MP4-23"),
    2009: (5, 49, "McLaren", "MP4-24"), 2010: (4, 240, "McLaren", "MP4-25"),
    2011: (5, 227, "McLaren", "MP4-26"), 2012: (4, 190, "McLaren", "MP4-27"),
    2013: (4, 189, "Mercedes", "W04"), 2014: (1, 384, "Mercedes", "W05 Hybrid"),
    2015: (1, 381, "Mercedes", "W06 Hybrid"), 2016: (2, 380, "Mercedes", "W07 Hybrid"),
    2017: (1, 363, "Mercedes", "W08 EQ Power+"), 2018: (1, 408, "Mercedes", "W09 EQ Power+"),
    2019: (1, 413, "Mercedes", "W10 EQ Power+"), 2020: (1, 347, "Mercedes", "W11 EQ Performance"),
    2021: (2, 387.5, "Mercedes", "W12 E Performance"), 2022: (6, 240, "Mercedes", "W13 E Performance"),
    2023: (3, 234, "Mercedes", "W14 E Performance"), 2024: (7, 223, "Mercedes", "W15 E Performance"),
    2025: (6, 156, "Ferrari", "SF-25"), 2026: (5, 283, "Ferrari", "SF-26"),
}
# Officially credited poles differ from "fastest in qualifying" in a handful of races.
POLE_CREDITED = {("2007", "Hungarian Grand Prix")}  # credited after Alonso's grid penalty
POLE_NOT_CREDITED = {
    ("2012", "Spanish Grand Prix"),   # excluded from qualifying (fuel sample)
    ("2021", "British Grand Prix"),   # sprint weekend: pole credited to the sprint winner
    ("2021", "São Paulo Grand Prix"), # sprint weekend + qualifying disqualification
    ("2021", "Turkish Grand Prix"),   # grid penalty: pole credited to Bottas
}
FIRST_SEASON = min(SEASON_META)
CUTOFF_SEASON = max(SEASON_META)


def _finish(race: dict) -> int:
    return int(race["Results"][0]["position"])


def _is_pole(race: dict) -> bool:
    return race["Results"][0]["grid"] == "1"


def achievement_entry(race: dict) -> dict:
    circuit = race["Circuit"]
    location = circuit.get("Location", {})
    return {
        "round": int(race["round"]),
        "race": race["raceName"].replace(" Grand Prix", ""),
        "circuit": circuit["circuitName"],
        "locality": location.get("locality", ""),
        "country": location.get("country", ""),
    }


def credited_pole_keys(qualifying: list[dict]) -> set[tuple[str, str]]:
    """(season, raceName) of every officially credited Hamilton pole in the archive window."""
    fastest = {
        (q["season"], q["raceName"]) for q in qualifying
        if FIRST_SEASON <= int(q["season"]) <= CUTOFF_SEASON and q["QualifyingResults"][0]["position"] == "1"
    }
    return (fastest - POLE_NOT_CREDITED) | POLE_CREDITED


def build_archive(races: list[dict], qualifying: list[dict] | None = None) -> dict:
    """Build the archive from race results.

    `qualifying` (Jolpica qualifying results) gives the credited pole count; without
    it, starting from P1 on the grid is used as a stand-in, which can differ after
    grid penalties.
    """
    eligible = [race for race in races if FIRST_SEASON <= int(race["season"]) <= CUTOFF_SEASON]
    podiums = [race for race in eligible if _finish(race) <= 3]
    wins = [race for race in eligible if _finish(race) == 1]
    if qualifying is not None:
        pole_keys = credited_pole_keys(qualifying)
        is_pole = lambda race: (race["season"], race["raceName"]) in pole_keys  # noqa: E731
    else:
        pole_keys = None
        is_pole = _is_pole
    season_races = defaultdict(list)
    for race in eligible:
        season_races[int(race["season"])].append(race)

    seasons = []
    for year in range(FIRST_SEASON, CUTOFF_SEASON + 1):
        position, points, team, car = SEASON_META[year]
        year_races = season_races[year]
        year_wins = [r for r in year_races if _finish(r) == 1]
        year_podiums = [r for r in year_races if _finish(r) <= 3]
        year_poles = [r for r in year_races if is_pole(r)]
        seasons.append({
            "year": year, "wins": len(year_wins), "podiums": len(year_podiums),
            "poles": len(year_poles), "races": len(year_races), "points": points,
            "position": position, "team": team, "car": car, "champion": position == 1,
            "achievements": {
                "wins": [achievement_entry(r) for r in year_wins],
                "podiums": [achievement_entry(r) for r in year_podiums],
                "poles": [achievement_entry(r) for r in year_poles],
            },
        })

    track_data = defaultdict(lambda: {"wins": 0, "podiums": 0, "poles": 0, "country": ""})
    for race in eligible:
        circuit = race["Circuit"]["circuitName"]
        track = track_data[circuit]
        track["country"] = race["Circuit"]["Location"]["country"]
        track["podiums"] += _finish(race) <= 3
        track["wins"] += _finish(race) == 1
        track["poles"] += is_pole(race)
    tracks = sorted(
        ({"circuit": circuit, **values} for circuit, values in track_data.items() if values["podiums"]),
        key=lambda item: (item["wins"], item["podiums"]), reverse=True,
    )

    victories = []
    for race in reversed(wins):
        result = race["Results"][0]
        victories.append({
            "number": len(wins) - len(victories), "year": int(race["season"]),
            "race": race["raceName"].replace(" Grand Prix", ""),
            "circuit": race["Circuit"]["circuitName"],
            "country": race["Circuit"]["Location"]["country"], "date": race["date"],
            "constructor": result["Constructor"]["name"], "grid": int(result["grid"]),
            "points": float(result["points"]), "laps": int(result["laps"]), "round": int(race["round"]),
            "status": result["status"], "time": result.get("Time", {}).get("time", "—"),
            "fastest_lap": result.get("FastestLap", {}).get("rank") == "1", "from_pole": is_pole(race),
        })

    poles = len(pole_keys) if pole_keys is not None else sum(is_pole(r) for r in eligible)
    return {
        "source": "Jolpica F1", "first_season": FIRST_SEASON, "cutoff_season": CUTOFF_SEASON,
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "stats": {
            "wins": len(wins), "podiums": len(podiums), "poles": poles,
            "titles": sum(1 for meta in SEASON_META.values() if meta[0] == 1),
            "starts": len(eligible),
            "points": sum(meta[1] for meta in SEASON_META.values()),
            "wins_from_pole": sum(1 for r in wins if is_pole(r)),
            "win_circuits": sum(1 for track in tracks if track["wins"]),
            "circuits_raced": len({r["Circuit"]["circuitId"] for r in eligible}),
            # Started from P1 or P2 on the race grid, after any penalties.
            "front_row_starts": sum(1 for r in eligible if r["Results"][0]["grid"] in ("1", "2")),
            "fastest_laps": sum(1 for r in eligible if r["Results"][0].get("FastestLap", {}).get("rank") == "1"),
        },
        "seasons": seasons, "tracks": tracks, "victories": victories,
    }
