"""Add county labels and city-county names without replacing OSM addresses."""

import json
import subprocess
import sys
from pathlib import Path

import requests
from shapely import STRtree, points
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[1]


def add_areas(rows, local=None):
    if local:
        source = json.loads(Path(local).read_text(encoding="utf8"))
    else:
        response = requests.get(
            "https://raw.githubusercontent.com/ppatrzyk/polska-geojson/master/powiaty/powiaty-max.geojson",
            timeout=120,
        )
        response.raise_for_status()
        source = response.json()
    features = source["features"]
    if len(features) < 370:
        raise ValueError("Incomplete county map")
    tree = STRtree([shape(f["geometry"]) for f in features])
    coords = points([(r["lon"], r["lat"]) for r in rows])
    for i, j in zip(*tree.query(coords, predicate="within")):
        name = features[j]["properties"]["nazwa"].removeprefix("powiat ")
        row = rows[i]
        row["county"] = name
        if not row["city"] and name[0].isupper():
            row["city"] = name
            row["derivedCity"] = True


def publish(data, local=None):
    add_areas(data["items"], local)
    target = ROOT / "public" / "clinics.json"
    temp = target.with_suffix(".tmp")
    temp.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
    )
    subprocess.run(["node", "scripts/validate.mjs", str(temp)], cwd=ROOT, check=True)
    temp.replace(target)


if __name__ == "__main__":
    publish(
        json.loads((ROOT / "public" / "clinics.json").read_text(encoding="utf8")),
        sys.argv[1] if len(sys.argv) > 1 else None,
    )
