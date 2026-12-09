import os
import struct

import pytest
import requests


# World circuits detailed globe assets and manifest contract checks
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL")


@pytest.fixture(scope="session")
def api_base_url():
    if not BASE_URL:
        pytest.skip("REACT_APP_BACKEND_URL not set; skipping external API tests")
    return BASE_URL.rstrip("/")


def _count_coordinates(geometry):
    gtype = geometry.get("type")
    coords = geometry.get("coordinates", [])

    if gtype == "LineString":
        return len(coords)
    if gtype == "MultiLineString":
        return sum(len(line) for line in coords)
    if gtype == "Polygon":
        return sum(len(ring) for ring in coords)
    if gtype == "MultiPolygon":
        return sum(len(ring) for polygon in coords for ring in polygon)
    return 0


def _webp_lossless_dimensions(content: bytes):
    # Lossless WebP (VP8L): 14-bit width-1 and height-1 packed little-endian after the 0x2f signature byte.
    if content[:4] != b"RIFF" or content[8:16] != b"WEBPVP8L" or content[20] != 0x2F:
        return None
    bits = struct.unpack("<I", content[21:25])[0]
    return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1


def test_detailed_geojson_feature_counts_and_density(api_base_url):
    countries = requests.get(f"{api_base_url}/world-circuits/countries-50m.geojson", timeout=30)
    coastlines = requests.get(f"{api_base_url}/world-circuits/coastlines-50m.geojson", timeout=30)

    assert countries.status_code == 200
    assert coastlines.status_code == 200

    countries_data = countries.json()
    coastlines_data = coastlines.json()

    assert countries_data.get("type") == "FeatureCollection"
    assert coastlines_data.get("type") == "FeatureCollection"
    assert len(countries_data.get("features", [])) == 242
    assert len(coastlines_data.get("features", [])) == 1428

    country_coords = sum(_count_coordinates(f.get("geometry", {})) for f in countries_data["features"])
    assert country_coords == 99613


def test_detail_manifest_contract(api_base_url):
    response = requests.get(f"{api_base_url}/world-circuits/detail-manifest.json", timeout=20)
    assert response.status_code == 200
    data = response.json()

    assert data.get("geography_resolution") == "1:50m"
    assert data.get("country_features") == 242
    assert data.get("coastline_features") == 1428
    assert data.get("texture_dimensions") == [4096, 2048]
    assert data.get("channels", {}).get("R") == "SRTM-derived elevation"
    assert data.get("channels", {}).get("G") == "Natural Earth 50m land coverage"
    assert data.get("channels", {}).get("B") == "Stable adjacency-aware country tone"
    assert data.get("texture_version") == "country-tones-v1"
    tones = data.get("country_tones", {})
    assert tones.get("USA", {}).get("tone") == 38
    assert tones.get("CAN", {}).get("tone") == 217
    assert tones.get("MEX", {}).get("tone") == 217
    assert "turban/webgl-earth" in data.get("sources", {}).get("TERRAIN_SOURCE_URL", "")


def test_terrain_texture_files_dimensions(api_base_url):
    terrain_4k = requests.get(f"{api_base_url}/world-circuits/earth-terrain-4k.webp", timeout=30)
    terrain_2k = requests.get(f"{api_base_url}/world-circuits/earth-terrain-2k.webp", timeout=30)

    assert terrain_4k.status_code == 200
    assert terrain_2k.status_code == 200

    dim_4k = _webp_lossless_dimensions(terrain_4k.content)
    dim_2k = _webp_lossless_dimensions(terrain_2k.content)
    assert dim_4k == (4096, 2048)
    assert dim_2k == (2048, 1024)


def test_notice_mentions_50m_and_public_mirror(api_base_url):
    response = requests.get(f"{api_base_url}/world-circuits/NOTICE.md", timeout=20)
    assert response.status_code == 200
    text = response.text
    assert "Natural Earth 1:50m" in text
    assert "earth-terrain-4k.webp" in text
    assert "turban/webgl-earth" in text
