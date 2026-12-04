#!/usr/bin/env python3
"""Build palace/data/palace.json from palace/data/outline.txt (+ optional content files).

Content (digests, mnemonics, provisions) lives in palace/data/content/*.json and is merged by
case key / room id, so the outline stays the single source of truth for structure.
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / "palace" / "data"

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48]

def year_of(cite):
    ys = re.findall(r"\b(1[89]\d\d|20\d\d)\b", cite)
    return ys[0] if ys else ""

def case_key(name, cite):
    base = re.sub(r"\(.*?\)", "", name)
    return slug(base) + "-" + year_of(cite)

def build():
    districts, d, b, f, r = [], None, None, None, None
    def new_room(name):
        nonlocal r
        r = {"id": f"{f['id']}.r{len(f['rooms'])+1}", "name": name, "cases": [], "readings": [], "notes": []}
        f["rooms"].append(r)
    def ensure_room():
        if r is None or r not in f["rooms"]:
            new_room(f["name"])
    for ln, raw in enumerate((ROOT / "outline.txt").read_text().splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        tag, _, rest = line.partition("|")
        tag = tag.strip(); parts = [p.strip() for p in rest.split("|")]
        if tag == "D":
            d = {"id": parts[0], "name": parts[1], "part": parts[2], "buildings": []}; districts.append(d); b = f = r = None
        elif tag == "B":
            b = {"id": parts[0], "topic": parts[1], "district": d["id"], "floors": []}; d["buildings"].append(b); f = r = None
        elif tag == "F":
            f = {"id": f"{b['id']}.f{len(b['floors'])+1}", "name": parts[0], "rooms": []}; b["floors"].append(f); r = None
        elif tag == "R":
            new_room(parts[0])
        elif tag == "C":
            ensure_room()
            name, cite = parts[0], parts[1] if len(parts) > 1 else ""
            key = parts[2] if len(parts) > 2 and parts[2] else case_key(name, cite)
            r["cases"].append({"id": f"{r['id']}.c{len(r['cases'])+1}", "key": key, "name": name, "cite": cite})
        elif tag in ("READ", "NOTE"):
            ensure_room()
            r["readings" if tag == "READ" else "notes"].append(rest.strip())
        else:
            sys.exit(f"outline.txt:{ln}: unknown tag {tag!r}")
    # merge optional content
    content = {"cases": {}, "rooms": {}}
    cdir = ROOT / "content"
    if cdir.exists():
        for p in sorted(cdir.glob("*.json")):
            c = json.loads(p.read_text())
            content["cases"].update(c.get("cases", {}))
            content["rooms"].update(c.get("rooms", {}))
    # "also appears at" links + content merge
    where = {}
    for D in districts:
        for B in D["buildings"]:
            for F in B["floors"]:
                for R in F["rooms"]:
                    R.update(content["rooms"].get(R["id"], {}))
                    for C in R["cases"]:
                        where.setdefault(C["key"], []).append(C["id"])
    for D in districts:
        for B in D["buildings"]:
            for F in B["floors"]:
                for R in F["rooms"]:
                    for C in R["cases"]:
                        C["also"] = [x for x in where[C["key"]] if x != C["id"]]
                        if C["key"] in content["cases"]:
                            C["content"] = content["cases"][C["key"]]
    n_cases = sum(len(R["cases"]) for D in districts for B in D["buildings"] for F in B["floors"] for R in F["rooms"])
    n_rooms = sum(len(F["rooms"]) for D in districts for B in D["buildings"] for F in B["floors"])
    out = {"title": "Consti 1 Memory Palace", "districts": districts,
           "stats": {"districts": len(districts), "buildings": sum(len(D["buildings"]) for D in districts),
                     "rooms": n_rooms, "placements": n_cases, "uniqueCases": len(where),
                     "withContent": sum(1 for k in where if k in content["cases"])}}
    (ROOT / "palace.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print(json.dumps(out["stats"]))
    for k, v in where.items():
        if len(v) > 1:
            print("  shared:", k, v)

build()
