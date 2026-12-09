"""Create local, geographically aligned detail assets from public-domain sources.

R = SRTM elevation, G = 50m land mask, B = stable neighboring-country tone.
Both use plate-carree (-180..180 longitude, 90..-90 latitude).
Run only when intentionally refreshing cartography; never on a page request.
"""
import io
import json
import os
from pathlib import Path
import numpy as np
import requests
from PIL import Image, ImageDraw
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / "backend/.env")
OUTPUT = ROOT / "frontend/public/world-circuits"
SOURCE = ROOT / "backend/data/globe-sources"

def download(key, filename):
    path = SOURCE / filename
    if not path.exists():
        response = requests.get(os.environ[key], timeout=80)
        response.raise_for_status()
        path.write_bytes(response.content)
    return path.read_bytes()

def rounded_coordinates(coords):
    if isinstance(coords[0], (int, float)):
        return [round(v, 4) for v in coords]
    return [rounded_coordinates(child) for child in coords]

def compact_geojson(raw):
    data = json.loads(raw)
    for feature in data["features"]:
        props = feature["properties"]
        feature["properties"] = {"name": props.get("ADMIN", props.get("name", "Coastline")), "iso": props.get("ADM0_A3", "")}
        feature["geometry"]["coordinates"] = rounded_coordinates(feature["geometry"]["coordinates"])
    return data

def country_tones(country_ids, features):
    """Graph-color actual touching country polygons; neighbors don't share a tone."""
    neighbors = {i: set() for i in range(1, len(features) + 1)}
    for a, b in [(country_ids[:, :-1], country_ids[:, 1:]), (country_ids[:-1, :], country_ids[1:, :]), (country_ids[:, -1:], country_ids[:, :1])]:
        touching = (a != b) & (a > 0) & (b > 0)
        for first, second in np.unique(np.stack([a[touching], b[touching]], axis=1), axis=0):
            neighbors[int(first)].add(int(second))
            neighbors[int(second)].add(int(first))
    palette = [38, 217, 102, 166, 13, 250]
    assignments = {}
    order = sorted(neighbors, key=lambda i: (-len(neighbors[i]), features[i-1]["properties"]["iso"], i))
    for country in order:
        used = {assignments[n] for n in neighbors[country] if n in assignments}
        assignments[country] = next((tone for tone in palette if tone not in used), palette[-1])
    lookup = np.zeros(len(features) + 1, dtype=np.uint8)
    for country, tone in assignments.items():
        lookup[country] = tone
    metadata = {f["properties"]["iso"]: {"name": f["properties"]["name"], "tone": assignments[i]} for i, f in enumerate(features, 1)}
    return lookup[country_ids], metadata

def main():
    SOURCE.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    countries = compact_geojson(download("GEOJSON_DETAIL_SOURCE_URL", "countries-50m.json"))
    coastlines = compact_geojson(download("COASTLINE_DETAIL_SOURCE_URL", "coastlines-50m.json"))
    # Public mirror of the Natural Earth III SRTM bump texture, already 4096px wide.
    elevation = Image.open(io.BytesIO(download("TERRAIN_SOURCE_URL", "elevation-mirror.jpg"))).convert("L")
    width, height = 4096, 2048
    land = Image.new("L", (width, height), 0)
    identities = Image.new("I", (width, height), 0)
    draw = ImageDraw.Draw(land)
    identity_draw = ImageDraw.Draw(identities)
    for country_id, feature in enumerate(countries["features"], 1):
        geometry = feature["geometry"]
        polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
        for polygon in polygons:
            for index, ring in enumerate(polygon):
                xy = [((lng + 180) / 360 * width, (90 - lat) / 180 * height) for lng, lat in ring]
                draw.polygon(xy, fill=255 if index == 0 else 0)
                identity_draw.polygon(xy, fill=country_id if index == 0 else 0)
    elevation = elevation.resize((width, height), Image.Resampling.LANCZOS)
    # RGB packing permits one texture with no runtime canvas rasterization.
    channels = np.zeros((height, width, 3), dtype=np.uint8)
    channels[:, :, 0] = np.array(elevation)
    channels[:, :, 1] = np.array(land)
    channels[:, :, 2], tone_metadata = country_tones(np.array(identities), countries["features"])
    Image.fromarray(channels).save(OUTPUT / "earth-terrain-4k.webp", lossless=True, method=6)
    channels_small = Image.fromarray(channels).resize((2048, 1024), Image.Resampling.LANCZOS)
    channels_small.save(OUTPUT / "earth-terrain-2k.webp", lossless=True, method=6)
    (OUTPUT / "countries-50m.geojson").write_text(json.dumps(countries, separators=(",", ":")))
    (OUTPUT / "coastlines-50m.geojson").write_text(json.dumps(coastlines, separators=(",", ":")))
    manifest = {"geography_resolution": "1:50m", "country_features": len(countries["features"]),
        "coastline_features": len(coastlines["features"]), "texture_dimensions": [4096, 2048],
        "projection": "Plate carree, WGS84; west=-180, north=90", "channels": {"R": "SRTM-derived elevation", "G": "Natural Earth 50m land coverage", "B": "Stable adjacency-aware country tone"},
        "texture_version": "country-tones-v1", "country_tones": tone_metadata,
        "license": "Public domain", "sources": {key: os.environ[key] for key in ["GEOJSON_DETAIL_SOURCE_URL", "COASTLINE_DETAIL_SOURCE_URL", "TERRAIN_SOURCE_URL"]}}
    (OUTPUT / "detail-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps(manifest, indent=2))
    print("Sizes:", {p.name: p.stat().st_size for p in OUTPUT.glob("*50m*")}, {p.name: p.stat().st_size for p in OUTPUT.glob("earth-terrain*")})

if __name__ == "__main__":
    main()