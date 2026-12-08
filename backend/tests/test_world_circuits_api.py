import json
import os
from collections import defaultdict
from pathlib import Path

import pytest
import requests


# World circuits archive API regression tests (records, assets, and source parity)
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")
SOURCE_PATH = Path("/app/backend/data/hamilton-race-results-source.json")


@pytest.fixture(scope="session")
def api_base_url():
    if not BASE_URL:
        pytest.skip("REACT_APP_BACKEND_URL not set; skipping external API tests")
    return BASE_URL.rstrip("/")


@pytest.fixture(scope="session")
def circuits_archive(api_base_url):
    response = requests.get(f"{api_base_url}/api/circuits", timeout=30)
    assert response.status_code == 200
    payload = response.json()
    assert isinstance(payload, dict)
    assert isinstance(payload.get("circuits"), list)
    return payload


@pytest.fixture(scope="session")
def source_results():
    if not SOURCE_PATH.exists():
        pytest.skip("Missing source file /app/backend/data/hamilton-race-results-source.json")
    return json.loads(SOURCE_PATH.read_text())


def _aggregate_from_source(results):
    grouped = defaultdict(lambda: {"wins": 0, "podiums": 0, "best_finish": None, "races": 0})
    for race in results:
        season = int(race["season"])
        if season > 2025:
            continue
        circuit_id = race["Circuit"]["circuitId"]
        result = race["Results"][0]
        position = result.get("position")
        position_text = result.get("positionText", "")

        grouped[circuit_id]["races"] += 1
        if position == "1":
            grouped[circuit_id]["wins"] += 1

        if position and position.isdigit() and int(position) <= 3:
            grouped[circuit_id]["podiums"] += 1

        if position_text.isdigit():
            finish = int(position_text)
            best = grouped[circuit_id]["best_finish"]
            grouped[circuit_id]["best_finish"] = finish if best is None else min(best, finish)

    return grouped


def test_circuits_archive_snapshot_totals_and_uniques(circuits_archive):
    circuits = circuits_archive["circuits"]
    assert circuits_archive["cutoff_season"] == 2025
    assert circuits_archive["total_circuits"] == 38
    assert circuits_archive["total_countries"] == 29
    assert len(circuits) == 38
    assert len({c["id"] for c in circuits}) == 38
    assert sum(c["wins"] for c in circuits) == 105
    assert sum(c["podiums"] for c in circuits) == 202
    assert sum(c["poles"] for c in circuits) == 104


def test_circuits_archive_methodology_explicitly_excludes_sprints(circuits_archive):
    methodology = circuits_archive.get("methodology", "")
    assert "Sprint results excluded" in methodology
    assert "Grand Prix results only" in methodology


def test_known_circuit_values_silverstone_montreal_hungaroring(circuits_archive):
    by_id = {c["id"]: c for c in circuits_archive["circuits"]}

    silverstone = by_id["silverstone"]
    assert silverstone["wins"] == 9
    assert silverstone["podiums"] == 15
    assert silverstone["poles"] == 7

    villeneuve = by_id["villeneuve"]
    assert villeneuve["wins"] == 7
    assert villeneuve["podiums"] == 10
    assert villeneuve["poles"] == 6

    hungaroring = by_id["hungaroring"]
    assert hungaroring["wins"] == 8
    assert hungaroring["podiums"] == 12
    assert hungaroring["poles"] == 9


def test_circuits_get_by_id_and_unknown_404(api_base_url, circuits_archive):
    target_id = "silverstone"
    response = requests.get(f"{api_base_url}/api/circuits/{target_id}", timeout=20)
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == target_id
    listed = next(c for c in circuits_archive["circuits"] if c["id"] == target_id)
    assert data["wins"] == listed["wins"]
    assert data["podiums"] == listed["podiums"]
    assert data["poles"] == listed["poles"]
    assert data["best_finish"] == listed["best_finish"]

    missing = requests.get(f"{api_base_url}/api/circuits/not-a-real-circuit", timeout=20)
    assert missing.status_code == 404
    detail = missing.json().get("detail", "")
    assert "not found" in detail.lower()


def test_archive_matches_local_raw_source_for_circuit_wins_podiums_best_finish(circuits_archive, source_results):
    aggregates = _aggregate_from_source(source_results)
    for circuit in circuits_archive["circuits"]:
        cid = circuit["id"]
        assert cid in aggregates
        assert circuit["wins"] == aggregates[cid]["wins"]
        assert circuit["podiums"] == aggregates[cid]["podiums"]
        assert circuit["best_finish"] == aggregates[cid]["best_finish"]
        assert circuit["races"] == aggregates[cid]["races"]


def test_circuit_svg_and_flag_assets_and_geojson_load(api_base_url, circuits_archive):
    circuits = circuits_archive["circuits"]

    for circuit in circuits:
        image_url = f"{api_base_url}{circuit['image']}"
        res = requests.get(image_url, timeout=20)
        assert res.status_code == 200
        content_type = res.headers.get("content-type", "")
        assert "svg" in content_type or res.text.lstrip().startswith("<svg")

    country_codes = sorted({c["country_code"] for c in circuits})
    assert len(country_codes) == 29
    for code in country_codes:
        flag_url = f"{api_base_url}/world-circuits/flag-{code}.svg"
        res = requests.get(flag_url, timeout=20)
        assert res.status_code == 200
        content_type = res.headers.get("content-type", "")
        assert "svg" in content_type or res.text.lstrip().startswith("<svg")

    geo = requests.get(f"{api_base_url}/world-circuits/countries.geojson", timeout=20)
    assert geo.status_code == 200
    data = geo.json()
    assert data.get("type") == "FeatureCollection"
    features = data.get("features")
    assert isinstance(features, list)
    assert len(features) > 0
    first = features[0]
    assert first.get("type") == "Feature"
    assert "geometry" in first
    assert first.get("properties", {}).get("name") is not None
