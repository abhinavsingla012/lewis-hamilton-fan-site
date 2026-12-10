"""Offline checks of the archive builder against the committed Jolpica snapshot."""
import json
from pathlib import Path

import pytest

from archive import build_archive

DATA = Path(__file__).resolve().parents[1] / "data"


@pytest.fixture(scope="module")
def archive():
    races = json.loads((DATA / "hamilton-race-results-source.json").read_text())
    qualifying = json.loads((DATA / "hamilton-qualifying-source.json").read_text())
    return build_archive(races, qualifying)


def test_career_totals_through_2026(archive):
    stats = archive["stats"]
    assert (stats["wins"], stats["poles"], stats["podiums"], stats["titles"]) == (106, 105, 209, 7)
    assert stats["win_circuits"] == 31
    assert stats["wins_from_pole"] == 61
    assert stats["front_row_starts"] == 179
    assert stats["fastest_laps"] == 70
    assert stats["circuits_raced"] == 39


def test_team_era_totals_match_official_records(archive):
    totals = {}
    for season in archive["seasons"]:
        wins, poles = totals.get(season["team"], (0, 0))
        totals[season["team"]] = (wins + season["wins"], poles + season["poles"])
    assert totals == {"McLaren": (21, 26), "Mercedes": (84, 78), "Ferrari": (1, 1)}


def test_latest_victory_is_barcelona_2026(archive):
    latest = archive["victories"][0]
    assert (latest["number"], latest["year"], latest["constructor"]) == (106, 2026, "Ferrari")
