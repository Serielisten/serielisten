#!/usr/bin/env python3
"""Rangerer listene i data/lists.json. Kilder: IMDb (serien og den aktuelle sesongen), TMDB og TVmaze.
Bare rekkefølgen lagres; poengene skrives ikke til prosjektet.
Information courtesy of IMDb (https://www.imdb.com). Used with permission."""
import csv, gzip, io, json, os, re, sys, tempfile, time, threading, urllib.request
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from sjekk_norge import get, norm, ALIAS

YEARS = {"y2024": ("2024", "2024"), "y2025": ("2025", "2025"), "topp": ("2026", "2026"), "y2027": ("2027", "2027"), "y2015": ("2015", "2023")}
CACHE = os.path.join(tempfile.gettempdir(), "imdb")

def dataset(name):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if not os.path.exists(path) or time.time() - os.path.getmtime(path) > 86400:
        urllib.request.urlretrieve("https://datasets.imdbws.com/" + name, path)
    with gzip.open(path, "rt", encoding="utf-8", newline="") as f:
        yield from csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE)

lock, last = threading.Lock(), [0.0]
def tvmaze(imdb):
    for attempt in range(3):
        with lock:                                   # TVmaze tillater omtrent 20 kall per 10 sekunder
            time.sleep(max(0, last[0] + 0.55 - time.time())); last[0] = time.time()
        try:
            with urllib.request.urlopen("https://api.tvmaze.com/lookup/shows?imdb=" + imdb, timeout=30) as r:
                return (json.load(r).get("rating") or {}).get("average")
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(5)
        except Exception:
            time.sleep(5)

def find(job):
    """(liste, tittel, sesong) -> serien i TMDB som har den sesongen i riktig år."""
    key, title, season = job
    q = ALIAS.get(title) or re.sub(r"\s*\(.*\)$", "", title)
    res = [s for s in get("/search/tv", query=q)["results"] if norm(q) in (norm(s["name"]), norm(s["original_name"]))]
    res.sort(key=lambda s: (s["original_language"] == "en", s.get("popularity", 0)), reverse=True)
    lo, hi = YEARS[key.replace("s_", "")]
    best = None
    for s in res[:4]:
        d = get(f"/tv/{s['id']}", append_to_response="external_ids")
        air = next((x["air_date"] for x in d["seasons"] if x["season_number"] == season), None)
        if best is None: best = d
        if air and lo <= air[:4] <= hi: best = d; break
    if not best: return job, None
    imdb = best["external_ids"].get("imdb_id")
    return job, dict(imdb=imdb, tmdb=best["vote_average"], n=best["vote_count"], maze=tvmaze(imdb) if imdb else None)

def weighted(value, votes, prior, m):
    return (value * votes + prior * m) / (votes + m)

def main():
    lists = json.load(open("data/lists.json", encoding="utf-8"))
    jobs = sorted({(k, r["title"], r["season"]) for k, l in lists.items() for r in l["items"]})
    with ThreadPoolExecutor(6) as ex:
        found = dict(ex.map(find, jobs))
    ids = {f["imdb"] for f in found.values() if f and f["imdb"]}
    episodes = {}
    for row in dataset("title.episode.tsv.gz"):
        if row[1] in ids and row[2].isdigit():
            episodes[row[0]] = (row[1], int(row[2]))
    rating, seasons = {}, {}
    for row in dataset("title.ratings.tsv.gz"):
        if row[0] in ids:
            rating[row[0]] = (float(row[1]), int(row[2]))
        if row[0] in episodes:
            t = seasons.setdefault(episodes[row[0]], [0.0, 0])
            t[0] += float(row[1]) * int(row[2]); t[1] += int(row[2])

    def score(key, r):
        f = found[(key, r["title"], r["season"])]
        if not f: return None
        parts = []                                                        # (poeng, vekt)
        if f["imdb"] in rating:
            v, n = rating[f["imdb"]]
            parts.append((weighted(v, n, 6.8, 5000), 0.4))
        s = seasons.get((f["imdb"], r["season"]))
        if s and s[1] >= 200 and not key.endswith(("y2027", "y2015")):   # for flerårslistene teller hele serien
            parts.append((weighted(s[0] / s[1], s[1], 6.8, 2000), 0.3))
        if f["n"] >= 10: parts.append((weighted(f["tmdb"], f["n"], 6.8, 100), 0.15))
        if f["maze"]: parts.append((f["maze"], 0.15))
        if not parts: return None
        value = sum(p * w for p, w in parts) / sum(w for _, w in parts)
        return value if f["imdb"] in rating else min(value, 6.8)         # uten IMDb-poeng: aldri over middels

    for key, l in lists.items():
        items = sorted(l["items"], key=lambda r: r["rank"])
        sc = {r["id"]: score(key, r) for r in items}
        items.sort(key=lambda r: (sc[r["id"]] is None, -(sc[r["id"]] or 0)))   # uvurderte bakerst, i gammel rekkefølge
        for n, r in enumerate(items, 1): r["rank"] = n
        l["items"] = items
        print(f"{key}: {len(items)} serier, {sum(1 for v in sc.values() if v is None)} uten poeng. Topp 8:",
              ", ".join(r["title"] for r in items[:8]))
    json.dump(lists, open("data/lists.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)

if __name__ == "__main__":
    main()
