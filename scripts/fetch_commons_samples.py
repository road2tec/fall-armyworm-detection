"""Download a few CC-licensed test photos from Wikimedia Commons into tests/images/<group>/ with a licence manifest."""
import json, re, sys, time, pathlib, requests
ROOT = pathlib.Path(__file__).resolve().parent.parent / "tests" / "images"
UA = {"User-Agent": "faw-test-sample-fetcher/1.0"}
GROUPS = {
    "faw": ["Spodoptera frugiperda caterpillar", "Spodoptera frugiperda larva", "fall armyworm damage corn", "Spodoptera frugiperda"],
    "maize_healthy": ["maize leaf green", "corn leaf close up"],
    "negative_other_pests": ["Helicoverpa armigera larva", "Mythimna separata larva", "caterpillar on leaf"],
    "negative_non_maize": ["tomato plant leaves", "rice field leaves"],
}
PER_GROUP = {"faw": 8, "maize_healthy": 4, "negative_other_pests": 4, "negative_non_maize": 3}
OK = re.compile(r"^(CC0|CC[- ]BY|Public domain|PD)", re.I)
def get(url, **kw):
    for i in range(5):
        r = requests.get(url, headers=UA, timeout=30, **kw)
        if r.status_code == 429:
            wait = int(r.headers.get("Retry-After", 30)); print("rate limited, waiting", wait); time.sleep(wait); continue
        r.raise_for_status(); return r
    raise RuntimeError("rate limited")
manifest = []
for g, queries in GROUPS.items():
    d = ROOT / g; d.mkdir(parents=True, exist_ok=True); n = 0
    for q in queries:
        if n >= PER_GROUP[g]: break
        r = get("https://commons.wikimedia.org/w/api.php", params={
            "action": "query", "format": "json", "generator": "search", "gsrsearch": q, "gsrnamespace": 6, "gsrlimit": 15,
            "prop": "imageinfo", "iiprop": "url|extmetadata|size", "iiurlwidth": 1280})
        for p in (r.json().get("query", {}).get("pages", {}) or {}).values():
            if n >= PER_GROUP[g]: break
            ii = p["imageinfo"][0]; m = ii["extmetadata"]; lic = m.get("LicenseShortName", {}).get("value", "")
            if not OK.match(lic) or not re.search(r"\.(jpe?g|png)$", p["title"], re.I): continue
            url = ii.get("thumburl") or ii["url"]
            if not re.search(r"\.(jpe?g|png)$", url.split("?")[0], re.I): continue
            fn = d / (re.sub(r"[^A-Za-z0-9_-]", "_", p["title"].replace("File:", "").rsplit(".", 1)[0])[:70] + ".jpg")
            try:
                b = get(url)
            except Exception as e:
                print("skip", url, e); continue
            fn.write_bytes(b.content); n += 1; time.sleep(3)
            manifest.append({"group": g, "file": str(fn.relative_to(ROOT)), "title": p["title"], "license": lic,
                             "author": re.sub("<[^>]+>", "", m.get("Artist", {}).get("value", "")), "source": ii["descriptionurl"]})
            print(g, fn.name, lic)
(ROOT / "SOURCES.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
print(len(manifest), "images")
