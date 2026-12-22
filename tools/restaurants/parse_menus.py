"""Parse Uber Eats AU store pages (Firecrawl export JSON in raw/menus*.json) into library/menu_items.csv.
Each item: cuisine tag, restaurant, section, dish, price, popularity %, ratings count, description."""
import csv, glob, json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
ITEM = re.compile(r"-\s*\[([^\\\]\n]+?)\\\s*\n\s*\\\s*\n\s*\$([\d.,]+)(?:\s*•\s*(\d+)%\s*\((\d+)\))?\\?\s*(?:\n\s*\\\s*\n\s*([^\]]*?))?\]\(", re.S)
SECTION = re.compile(r"^-?\s*###\s+(.+)$", re.M)

def parse(content):
    secs = [(m.start(), m.group(1).strip()) for m in SECTION.finditer(content)]
    for m in ITEM.finditer(content):
        sec = ""
        for pos, name in secs:
            if pos < m.start():
                sec = name
        desc = re.sub(r"\s*\\\s*", " ", (m.group(5) or "")).strip()
        yield sec, m.group(1).strip(), m.group(2), m.group(3) or "", m.group(4) or "", desc

rows, seen = [], set()
for f in sorted(glob.glob(os.path.join(HERE, "raw", "menus*.json"))):
    for r in json.load(open(f))["rows"]:
        url = r.get("url", "")
        if "ubereats.com/au/store/" not in url:
            continue
        store = re.sub(r"\?.*", "", url)
        if store in seen:
            continue
        seen.add(store)
        title = re.sub(r"^Order\s+|^Store:\s*|\s*\|.*$|\s*Menu Takeout in .*$", "", r.get("title") or "").strip()
        got = set()
        for sec, dish, price, pop, n, desc in parse(r.get("content") or ""):
            if dish.lower() in got:
                continue
            got.add(dish.lower())
            rows.append({"tag": r.get("tag"), "restaurant": title, "store_url": store, "section": sec, "dish": dish,
                         "price_aud": price, "liked_pct": pop, "ratings": n, "description": desc})
os.makedirs(os.path.join(HERE, "library"), exist_ok=True)
with open(os.path.join(HERE, "library", "menu_items.csv"), "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
print(len(seen), "restaurants,", len(rows), "items")
