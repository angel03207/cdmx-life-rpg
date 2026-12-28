from pathlib import Path
from urllib.request import urlopen, Request
import hashlib, struct, json
base = "https://raw.githubusercontent.com/Papyszoo/CC0-Public-Domain-Models/77343cac874f06b73d16ad0063339df7c9ca254c/packs/quaternius-cars/models/"
models = {
    "normal_car1": "e1d23b22d5ce4600a8e05760db34aa53a2516b66",
    "normal_car2": "af2c836cab666a7fb39ac1b59669a6633784e82e",
    "suv": "803c4d3c797021be1dd8d55d9594df28c954897a",
    "taxi": "89f00f8af3a34e9b3b600767d0cef918c16e5450",
    "sports_car": "5d53335a52a4eb159e9413cabdb2b2717a944092",
}
out = Path("assets/cars")
out.mkdir(parents=True, exist_ok=True)
for name, sha in models.items():
    with urlopen(Request(base + name + "/" + name + ".glb", headers={"User-Agent":"CDMX-LIFE-RPG"}), timeout=30) as response:
        data = response.read(3000000)
    assert data[:4] == b"glTF" and struct.unpack_from("<II",data,4)==(2,len(data)), name
    assert hashlib.sha1(b"blob "+str(len(data)).encode()+b"\0"+data).hexdigest()==sha, name
    size, kind = struct.unpack_from("<II",data,12)
    assert kind==0x4e4f534a, name
    doc=json.loads(data[20:20+size])
    assert doc.get("meshes") and all("uri" not in b or b["uri"].startswith("data:") for b in doc.get("buffers",[])), name
    assert all("uri" not in i or i["uri"].startswith("data:") for i in doc.get("images",[])), name
    (out / (name + ".glb")).write_bytes(data)
    print(name,len(data),"bytes",len(doc["meshes"]),"meshes")
