"""Join Australian restaurant menus, Australian packaged-meal nutrition (Open Food Facts) and the home-recipe library.
Run: python3 parse_menus.py && python3 build.py
Writes library/menu_dishes.csv and library/au_packaged.csv."""
import csv, json, os, re, statistics as st
from collections import defaultdict
from dish_map import classify
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(HERE, "library")
CUISINE = {"lk": "Sri Lankan", "np": "Nepali", "bd": "Bangladeshi", "in": "Indian", "menu": "Indian", "pk": "Pakistani"}

# home-recipe library (per 100 g)
recipes = {r["dish"]: r for r in csv.DictReader(open(os.path.join(HERE, "..", "recipes", "library", "dishes.csv")))}

# packaged meals
pk_rows = []
for p in json.load(open(os.path.join(HERE, "raw", "off_au.json"))):
    n = p.get("nutriments") or {}
    kcal = n.get("energy-kcal_100g") or (n.get("energy_100g") and n["energy_100g"] / 4.184)
    name = (p.get("product_name") or "").strip()
    if not name or not kcal:
        continue
    dish, libtag = classify(name)
    if dish in (None, "other", "tea", "lassi"):
        continue
    cats = " ".join(p.get("categories_tags") or [])
    if re.search(r"sauce|paste|spice|seasoning|marinade|simmer", name + " " + cats, re.I) and not re.search(r"meal|with rice", name, re.I):
        continue  # cooking sauces and pastes are not dishes
    if re.search(r"thai|green curry|red curry|mass?[ae]m[ae][nm]|mossman|p[ae]nang|rendang|malaysian|laksa|chutney|wrap|tunisien|bhuja|garlo|japanese|katsu|\bpie\b|puffs?|pastizzi|jerky|pizza|onigiri|sausage|soup|"
                 r"\bmix\b|batter|powder|premium idli rice|toor dal|dry|uncooked|flour|chips|crackers?", name, re.I):
        continue  # not a South Asian dish as eaten, or not cooked
    if any(r["barcode"] == p.get("code") for r in pk_rows):
        continue
    if re.fullmatch(r"\s*paneer\s*", name, re.I):
        dish = "paneer-cheese"
    if dish == "plain-rice" and kcal > 200:
        continue  # dry rice, not cooked
    pk_rows.append({"dish": dish, "product": name, "brand": (p.get("brands") or "").split(",")[0], "barcode": p.get("code"),
                    "kcal": round(kcal), "carbs": n.get("carbohydrates_100g"), "sugars": n.get("sugars_100g"),
                    "fibre": n.get("fiber_100g"), "protein": n.get("proteins_100g"), "fat": n.get("fat_100g"),
                    "sat_fat": n.get("saturated-fat_100g"), "sodium_mg": round(n["sodium_100g"] * 1000) if n.get("sodium_100g") is not None else "",
                    "serving": p.get("serving_size") or "", "pack": p.get("quantity") or ""})
pk_rows = [r for r in pk_rows if 20 <= r["kcal"] <= 600]
with open(os.path.join(LIB, "au_packaged.csv"), "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(pk_rows[0].keys())); w.writeheader(); w.writerows(sorted(pk_rows, key=lambda r: (r["dish"], r["product"])))

# menus
items = list(csv.DictReader(open(os.path.join(LIB, "menu_items.csv"))))
agg = defaultdict(lambda: {"cuisines": defaultdict(set), "rests": set(), "n": 0, "prices": [], "names": defaultdict(int), "libtag": "", "grams": [], "pcs": []})
for it in items:
    dish, libtag = classify(it["dish"], it["description"])
    if dish is None:
        continue
    a = agg[dish]; a["n"] += 1; a["rests"].add(it["store_url"]); a["libtag"] = a["libtag"] or (libtag or "")
    a["cuisines"][CUISINE[it["tag"].split("-")[0]]].add(it["store_url"])
    a["names"][re.sub(r"\s+", " ", re.sub(r"\(.*?\)", "", it["dish"])).strip().title()] += 1
    try:
        a["prices"].append(float(it["price_aud"].replace(",", "")))
    except ValueError:
        pass
    txt = it["dish"] + " " + it["description"]
    g = re.search(r"(\d{2,4})\s?(g|gm|grams)\b", txt, re.I)
    if g: a["grams"].append(int(g.group(1)))
    pc = re.search(r"(\d{1,2})\s?(pcs|pc|pieces|piece)\b", txt, re.I)
    if pc: a["pcs"].append(int(pc.group(1)))

pk_by = defaultdict(list)
for r in pk_rows:
    pk_by[r["dish"]].append(r["kcal"])
out = []
for dish, a in agg.items():
    rec = recipes.get(a["libtag"]) if a["libtag"] else None
    out.append({"dish": dish, "restaurants": len(a["rests"]), "menu_items": a["n"],
                "cuisines": "; ".join(f"{c} {len(s)}" for c, s in sorted(a["cuisines"].items(), key=lambda x: -len(x[1]))),
                "median_price_aud": round(st.median(a["prices"]), 2) if a["prices"] else "",
                "menu_names": "; ".join(k for k, _ in sorted(a["names"].items(), key=lambda x: -x[1])[:6]),
                "stated_grams_median": round(st.median(a["grams"])) if a["grams"] else "",
                "stated_pieces_median": round(st.median(a["pcs"])) if a["pcs"] else "",
                "home_recipe_kcal100": rec["kcal_per100_median"] if rec else "", "home_recipe_tag": a["libtag"] if rec else "",
                "au_packaged_kcal100": round(st.median(pk_by[dish])) if pk_by.get(dish) else "", "au_packaged_n": len(pk_by.get(dish, []))})
out.sort(key=lambda r: (-r["restaurants"], r["dish"]))
with open(os.path.join(LIB, "menu_dishes.csv"), "w", newline="") as fh:
    w = csv.DictWriter(fh, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
print(f"{len(items)} menu items -> {len(out)} dishes; {len(pk_rows)} AU packaged products in {len(pk_by)} dishes")
