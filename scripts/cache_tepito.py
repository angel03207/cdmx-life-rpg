"""Download one small OSM snapshot for CDMX LIFE RPG, with attribution."""
import json
import math
import pathlib
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

bbox = (19.44355, -99.13043, 19.44757, -99.12623)
box = ",".join(map(str, bbox))
query = '[out:json][timeout:35];(way["highway"]('+box+');way["building"]('+box+'););out geom;'
target = pathlib.Path("assets/tepito-osm.json")

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "CDMX-LIFE-RPG/1.0 (https://github.com/angel03207/cdmx-life-rpg)"})
    with urllib.request.urlopen(req, timeout=65) as response:
        return response.read(15_000_001)

def check(data):
    if data.get("remark"):
        raise ValueError(data["remark"])
    ways = []
    for item in data["elements"]:
        geom = item.get("geometry", [])
        if item.get("type") != "way" or len(geom) < 2:
            continue
        if not all(math.isfinite(p["lat"]) and math.isfinite(p["lon"]) for p in geom):
            continue
        tags = item.get("tags", {})
        if tags.get("highway") or tags.get("building"):
            ways.append({k:item[k] for k in ("type","id","geometry","tags")})
    roads = sum(bool(w["tags"].get("highway")) for w in ways)
    buildings = sum(bool(w["tags"].get("building")) for w in ways)
    if not roads or not buildings:
        raise ValueError("Missing roads or buildings")
    print(f"Validated {roads} roads and {buildings} buildings")
    return {"version":0.6,"copyright":"© OpenStreetMap contributors","license":"ODbL 1.0","source":"https://www.openstreetmap.org/copyright","bbox":bbox,"elements":ways}

def from_xml(raw):
    root = ET.fromstring(raw)
    nodes = {n.attrib["id"]:{"lat":float(n.attrib["lat"]),"lon":float(n.attrib["lon"])} for n in root.findall("node")}
    ways = []
    for w in root.findall("way"):
        tags = {t.attrib["k"]:t.attrib["v"] for t in w.findall("tag")}
        if not (tags.get("highway") or tags.get("building")):
            continue
        refs = [n.attrib["ref"] for n in w.findall("nd")]
        if not all(r in nodes for r in refs):
            continue
        ways.append({"type":"way","id":int(w.attrib["id"]),"tags":tags,"geometry":[nodes[r] for r in refs]})
    return {"elements":ways}

urls = [("json",u+"?"+urllib.parse.urlencode({"data":query})) for u in (
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
)]
s,w,n,e = bbox
urls.append(("xml",f"https://api.openstreetmap.org/api/0.6/map?bbox={w},{s},{e},{n}"))
for kind,url in urls:
    try:
        raw = get(url)
        if len(raw) > 15_000_000:
            raise ValueError("Snapshot too large")
        data = check(json.loads(raw) if kind == "json" else from_xml(raw))
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
        print("Saved", target)
        break
    except Exception as exc:
        print(kind, str(exc))
else:
    raise SystemExit("All map sources failed; existing snapshot untouched.")
