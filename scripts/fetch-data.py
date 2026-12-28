"""Download a nationwide OSM snapshot. Existing data is replaced only after validation."""

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import requests
from areas import publish
from shapely.geometry import Point, shape
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parent.parent
PARTS = [
    (key, value)
    for key, values in [
        ("amenity", ["clinic", "doctors", "dentist"]),
        ("healthcare", ["clinic", "doctor", "dentist", "centre"]),
    ]
    for value in values
]


def get_json(url, **kwargs):
    response = requests.get(url, timeout=240, **kwargs)
    response.raise_for_status()
    return response.json()


def main():
    raw_path = ROOT / "scripts" / "osm-raw.json"
    refresh = "--refresh" in sys.argv
    if (
        not refresh
        and raw_path.exists()
        and "elements" in json.loads(raw_path.read_text(encoding="utf-8"))
    ):
        raw = json.loads(raw_path.read_text(encoding="utf-8"))
    else:
        elements = {}
        stamps = []
        for key, value in PARTS:
            part_path = ROOT / "scripts" / ("part-" + key + "-" + value + ".json")
            if not refresh and part_path.exists():
                part = json.loads(part_path.read_text(encoding="utf-8"))
            else:
                query = f"[out:json][timeout:60][maxsize:67108864];nwr[{key}={value}](49,14.1,54.9,24.2);out center;"
                for attempt, endpoint in enumerate(
                    [
                        "https://overpass-api.de/api/interpreter",
                        "https://overpass.private.coffee/api/interpreter",
                        "https://maps.vk.com/osm/tools/overpass/api/interpreter",
                    ]
                ):
                    try:
                        response = requests.get(
                            endpoint,
                            params={"data": query},
                            headers={
                                "User-Agent": "PrzychodniePolska/2.0 (https://przychodnie-polska.zetmar.com.pl; nationwide directory snapshot)"
                            },
                            timeout=100,
                        )
                        response.raise_for_status()
                        part = response.json()
                        if not part.get("elements") or "remark" in part:
                            raise RuntimeError(
                                str(part.get("remark", "Invalid response"))
                            )
                        part_path.write_text(
                            json.dumps(part, ensure_ascii=False), encoding="utf-8"
                        )
                        time.sleep(3)
                        break
                    except Exception as error:
                        print(
                            key,
                            value,
                            "attempt",
                            attempt + 1,
                            type(error).__name__,
                            str(error)[:180],
                            flush=True,
                        )
                        if attempt == 2:
                            raise
                        time.sleep(3)
            stamps.append(part["osm3s"]["timestamp_osm_base"])
            for el in part["elements"]:
                elements[(el["type"], el["id"])] = el
            print(key, value, len(part["elements"]), "objects", flush=True)
        raw = {
            "elements": list(elements.values()),
            "osm3s": {"timestamp_osm_base": min(stamps)},
        }
        raw_path.write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")
    borders = get_json(
        "https://raw.githubusercontent.com/ppatrzyk/polska-geojson/master/wojewodztwa/wojewodztwa-max.geojson"
    )
    regions = []
    for feature in borders["features"]:
        props = feature["properties"]
        name = props.get("nazwa") or props.get("JPT_NAZWA_") or props.get("name")
        if not name:
            raise RuntimeError(str(props))
        geo = feature["geometry"]
        polys = (
            geo["coordinates"]
            if geo["type"] == "MultiPolygon"
            else [geo["coordinates"]]
        )
        coords = [p for poly in polys for p in poly[0]]
        box = (
            min(p[0] for p in coords),
            min(p[1] for p in coords),
            max(p[0] for p in coords),
            max(p[1] for p in coords),
        )
        regions.append(
            (name.lower().replace("województwo ", ""), prep(shape(geo)), box)
        )
    rows = []
    for el in raw["elements"]:
        t = el.get("tags", {})
        point = el.get("center", el)
        lat, lon = point.get("lat"), point.get("lon")
        if lat is None or lon is None:
            continue
        region = ""
        for name, geometry, box in regions:
            if (
                box[0] <= lon <= box[2]
                and box[1] <= lat <= box[3]
                and geometry.covers(Point(lon, lat))
            ):
                region = name
                break
        if not region:
            continue
        kind = (
            "dentist"
            if t.get("amenity") == "dentist" or t.get("healthcare") == "dentist"
            else "doctor"
            if t.get("amenity") == "doctors" or t.get("healthcare") == "doctor"
            else "clinic"
        )
        rows.append(
            {
                "id": el["type"] + "/" + str(el["id"]),
                "name": t.get("name:pl")
                or t.get("name")
                or t.get("operator")
                or {
                    "clinic": "Przychodnia (bez nazwy w źródle)",
                    "doctor": "Gabinet lekarski (bez nazwy w źródle)",
                    "dentist": "Gabinet stomatologiczny (bez nazwy w źródle)",
                }[kind],
                "region": region,
                "city": t.get("addr:city")
                or t.get("addr:town")
                or t.get("addr:village")
                or t.get("addr:place", ""),
                "address": " ".join(
                    filter(
                        None,
                        [
                            t.get("addr:street") or t.get("addr:place"),
                            t.get("addr:housenumber"),
                        ],
                    )
                ),
                "postcode": t.get("addr:postcode", ""),
                "phone": t.get("contact:phone") or t.get("phone", ""),
                "hours": t.get("opening_hours", ""),
                "website": t.get("contact:website") or t.get("website", ""),
                "kind": kind,
                "speciality": t.get("healthcare:speciality", ""),
                "lat": round(lat, 6),
                "lon": round(lon, 6),
                "wheelchair": t.get("wheelchair", ""),
            }
        )
    rows.sort(key=lambda r: (r["region"], r["city"], r["name"]))
    if len(rows) < 10000 or len({r["region"] for r in rows}) != 16:
        raise RuntimeError("Incomplete data, refusing to publish")
    output = {
        "updatedAt": raw.get("osm3s", {}).get(
            "timestamp_osm_base", datetime.now(timezone.utc).isoformat()
        ),
        "downloadedAt": datetime.now(timezone.utc).isoformat(),
        "source": "OpenStreetMap",
        "license": "ODbL 1.0",
        "items": rows,
    }
    publish(output)
    print(
        json.dumps(
            {
                "total": len(rows),
                "regions": len({r["region"] for r in rows}),
                "phone": sum(bool(r["phone"]) for r in rows),
                "hours": sum(bool(r["hours"]) for r in rows),
                "city": sum(bool(r["city"]) for r in rows),
            },
            ensure_ascii=False,
        ),
        flush=True,
    )


if __name__ == "__main__":
    main()
