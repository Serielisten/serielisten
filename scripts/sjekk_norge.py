#!/usr/bin/env python3
"""Setter norske strømmetjenester på alle serier i data/lists.json (kilde: JustWatch via TMDB).
Nøkkelen legges på av nettverksproxyen og skal aldri stå i dette prosjektet."""
import json, re, datetime, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

def get(path, **q):
    url = "https://api.themoviedb.org/3" + path + "?" + urllib.parse.urlencode(q)
    req = urllib.request.Request(url, headers={"Authorization": "Bearer placeholder", "User-Agent": "series-check"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception:
            if attempt == 2: raise

norm = lambda t: re.sub(r"[^a-z0-9æøå]+", "", t.lower())
NAMES = [("netflix", "Netflix"), ("disney", "Disney+"), ("amazon prime", "Prime Video"), ("apple tv", "Apple TV"),
         ("hbo", "HBO Max"), ("max", "HBO Max"), ("skyshowtime", "SkyShowtime"), ("tv 2", "TV 2 Play"),
         ("viaplay", "Viaplay"), ("nrk", "NRK TV"), ("discovery", "Discovery+")]

def services(block):
    out = []
    for kind in ("flatrate", "free", "ads"):
        for p in (block or {}).get(kind, []):
            n = p["provider_name"]
            if "channel" in n.lower(): continue          # tillegg som kjøpes inne i en annen tjeneste
            name = next((v for k, v in NAMES if n.lower().startswith(k)), n)
            if name not in out: out.append(name)
    return out

MAIN = ["Netflix", "Disney+", "HBO Max", "Prime Video", "Apple TV", "SkyShowtime", "TV 2 Play", "Viaplay", "NRK TV"]
ALIAS = {"Criminal Minds: Evolution": "Criminal Minds", "True Detective: Night Country": "True Detective",
         "Strike: The Running Grave": "Strike", "Strike: The Ink Black Heart": "Strike",
         "Monsters: Lyle and Erik Menendez": "Monster", "The Twelve: Cape Rock Killer": "The Twelve", "Them: The Scare": "Them"}

OLD = set()

def tidy(found):
    main_ = [n for n in MAIN if n in found]           # de vanlige tjenestene foran; Strim o.l. bare når ingen av dem har serien
    return main_ or found

def lookup(item):
    title, season = item
    q = ALIAS.get(title) or re.sub(r"\s*\(.*\)$", "", title)
    res = get("/search/tv", query=q)["results"]
    same = [s for s in res if norm(s["name"]) == norm(q) or norm(s["original_name"]) == norm(q)]
    today = datetime.date.today().isoformat()                 # engelsk, sendt, og mest kjent av dem med samme navn
    same.sort(key=lambda s: (s["original_language"] == "en", (s.get("first_air_date") or "9") <= today, s.get("popularity", 0)), reverse=True)
    if season == 1 and item not in OLD:          # gjelder ikke 2015–2023-listene
        same = [x for x in same if (x.get("first_air_date") or "9") >= "2023"]
    if not same:
        return item, None
    sid = same[0]["id"]
    found, no = [], None
    for path in (f"/tv/{sid}/season/{season}/watch/providers", f"/tv/{sid}/watch/providers"):
        try:
            block = get(path).get("results", {}).get("NO")
        except Exception:
            block = None
        no = block or no
        here = services(block)
        if any(n in MAIN for n in here): return item, tidy(here)     # sesongen først, så hele serien
        found = found or here
    if found: return item, found
    return item, ["Kun kjøp/leie"] if no and (no.get("buy") or no.get("rent")) else []

def main():
    lists = json.load(open("data/lists.json", encoding="utf-8"))
    wanted = sorted({(r["title"], r["season"]) for l in lists.values() for r in l["items"]})
    OLD.update((r["title"], r["season"]) for k, l in lists.items() if k.endswith("y2015") for r in l["items"])
    with ThreadPoolExecutor(6) as ex:
        found = dict(ex.map(lookup, wanted))
    missing, unmatched = set(), set()
    for key, l in lists.items():
        future = key.endswith("y2027")
        for r in l["items"]:
            f = found[(r["title"], r["season"])]
            if f:
                r["services"], r["service"], r["verified"] = f, ", ".join(f[:2]), True
                continue
            r.pop("services", None); r["verified"] = False
            if future: continue                           # ikke sluppet ennå: behold annonsert tjeneste
            if f is None: unmatched.add(r["title"]); continue
            r["service"] = "Ikke funnet på norsk tjeneste"; missing.add(r["title"])
    json.dump(lists, open("data/lists.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("serier/sesonger:", len(wanted), "funnet:", sum(1 for v in found.values() if v))
    print("uten norsk tjeneste:", sorted(missing))
    print("ikke funnet i TMDB:", sorted(unmatched))

if __name__ == "__main__":
    main()
