"""Build foods.csv: the reference values the lookup uses, one row per food, each with its source.

Sources, in lookup priority order:
  1. user      the founder's weighed recipes (optional data/user_recipes.json, exported from the Weighed Meals Log)
  2. library   1000 Evenings recipe library (tools/recipes/library/dishes.csv, medians of public recipes)
  3. packaged  Australian ready meals from Open Food Facts (ODbL), median per dish (tools/restaurants/library/au_packaged.csv)
  4. usda      ingredient and plain-food values, approximate USDA FoodData Central SR Legacy (public domain)

Not imported yet: the Australian Food Composition Database (FSANZ licence based on CC BY-SA 3.0 AU; the
share-alike terms need a decision first) and the Indian Food Composition Tables (NIN, copyrighted; needs permission).

Run: python3 build_foods.py
"""
import ast, csv, json, os, re, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
OUT = os.path.join(HERE, "foods.csv")
USER_RECIPES = os.path.join(HERE, "data", "user_recipes.json")
COLS = ["id", "name", "state", "kcal", "carbs_g", "sugar_g", "fibre_g", "protein_g", "fat_g", "source", "source_detail", "rank"]
RANK = {"user": 1, "library": 2, "packaged": 3, "usda": 4}

# Plain foods missing from the ingredient table. Approximate USDA FoodData Central SR Legacy values per 100 g:
# kcal, carbs, sugar, fibre, protein, fat
GENERAL = {
    "apple": ("Apple, raw", "raw", (52, 13.8, 10.4, 2.4, 0.3, 0.2)),
    "orange": ("Orange, raw", "raw", (47, 11.8, 9.4, 2.4, 0.9, 0.1)),
    "mango": ("Mango, raw", "raw", (60, 15.0, 13.7, 1.6, 0.8, 0.4)),
    "dates": ("Dates, medjool", "raw", (277, 75.0, 66.5, 6.7, 1.8, 0.2)),
    "cucumber": ("Cucumber, raw", "raw", (15, 3.6, 1.7, 0.5, 0.7, 0.1)),
    "egg-boiled": ("Egg, hard-boiled", "cooked", (155, 1.1, 1.1, 0.0, 12.6, 10.6)),
    "egg-fried": ("Egg, fried", "cooked", (196, 0.8, 0.4, 0.0, 13.6, 14.8)),
}


def ingredient_table():
    """The per-100 g ingredient table from tools/recipes/build_library.py, read without running that script."""
    src = open(os.path.join(TOOLS, "recipes", "build_library.py")).read()
    tree = ast.parse(src)
    for node in tree.body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "F":
            return ast.literal_eval(node.value)
    raise RuntimeError("ingredient table F not found")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def nice(dish_id):
    return dish_id.replace("np-", "").replace("bd-", "").replace("-", " ").capitalize()


CUISINE = lambda d: "Nepali" if d.startswith("np-") else "Bangladeshi" if d.startswith("bd-") else ""


def num(v):
    try:
        return round(float(v), 1)
    except (TypeError, ValueError):
        return ""


def norm(s):
    return re.sub(r"[^a-z ]", " ", s.lower()).split()


SYNONYMS = {"dhal": "red lentils", "dal": "red lentils", "masoor": "red lentils", "lentils": "red lentils", "parippu": "red lentils",
            "coconut oil": "oil", "vegetable oil": "oil", "sunflower oil": "oil", "olive oil": "oil", "canola oil": "oil",
            "curd": "yogurt", "yoghurt": "yogurt", "chilli powder": "spices", "turmeric": "spices", "curry powder": "spices",
            "cumin": "spices", "coriander": "spices", "salt": "zero", "water": "zero", "curry leaves": "zero", "pandan": "zero",
            "basmati": "rice raw", "rice": "rice raw", "flour": "wheat flour", "chicken breast": "chicken", "chicken thigh": "chicken",
            "lamb": "mutton", "goat": "mutton", "brinjal": "brinjal", "eggplant": "brinjal", "aubergine": "brinjal"}


def match_ingredient(name, table):
    """Best ingredient-table key for a free-text ingredient name, or None."""
    n = " ".join(norm(name))
    for k, v in SYNONYMS.items():
        if re.search(rf"\b{k}\b", n):
            return v
    if n in table:
        return n
    words = set(n.split())
    best, score = None, 0
    for key in table:
        kw = set(key.split())
        s = len(words & kw) / len(kw)
        if s > score:
            best, score = key, s
    return best if score >= 0.5 else None


def user_rows(table):
    """Per-100 g values for the founder's weighed recipes: raw ingredients valued, divided by the weighed cooked weight."""
    if not os.path.exists(USER_RECIPES):
        return []
    rows = []
    for r in json.load(open(USER_RECIPES)):
        cooked = float(r.get("cookedGrams") or 0)
        if cooked <= 0:
            continue
        tot, unmatched, raw = [0.0] * 5, 0.0, 0.0
        for ing in r.get("ingredients", []):
            g = float(ing.get("grams") or 0)
            raw += g
            key = match_ingredient(ing.get("name", ""), table)
            if not key:
                unmatched += g
                continue
            for i in range(5):
                tot[i] += table[key][i] * g / 100
        note = f"weighed recipe, {round(cooked)} g cooked"
        if raw and unmatched / raw > 0.02:
            note += f"; {round(unmatched / raw * 100)}% of ingredients by weight not valued"
        kcal, carbs, fibre, protein, fat = (x / cooked * 100 for x in tot)
        rows.append({"id": "user:" + slug(r.get("id") or r["name"]), "name": r["name"], "state": "cooked",
                     "kcal": num(kcal), "carbs_g": num(carbs), "sugar_g": "", "fibre_g": num(fibre), "protein_g": num(protein),
                     "fat_g": num(fat), "source": "user", "source_detail": note})
    return rows


def main():
    table = ingredient_table()
    rows = []
    # 1. user recipes
    rows += user_rows(table)
    # 2. recipe library
    for r in csv.DictReader(open(os.path.join(TOOLS, "recipes", "library", "dishes.csv"))):
        c = CUISINE(r["dish"])
        rows.append({"id": r["dish"], "name": nice(r["dish"]) + (f" ({c})" if c else ""), "state": "cooked",
                     "kcal": num(r["kcal_per100_median"]), "carbs_g": num(r["carbs_per100"]), "sugar_g": "",
                     "fibre_g": num(r["fibre_per100"]), "protein_g": num(r["protein_per100"]), "fat_g": num(r["fat_per100"]),
                     "source": "library", "source_detail": f"1000 Evenings recipe library, median of {r['recipes']} public recipes"})
    # 3. Australian packaged meals, median per dish
    by = {}
    for r in csv.DictReader(open(os.path.join(TOOLS, "restaurants", "library", "au_packaged.csv"))):
        by.setdefault(r["dish"], []).append(r)
    for dish, ps in sorted(by.items()):
        med = lambda k: num(st.median(float(p[k]) for p in ps if p[k] not in ("", None)) if any(p[k] for p in ps) else "")
        rows.append({"id": "pkg:" + dish, "name": nice(dish) + " (Australian ready meal or packaged)", "state": "packaged",
                     "kcal": med("kcal"), "carbs_g": med("carbs"), "sugar_g": med("sugars"), "fibre_g": med("fibre"),
                     "protein_g": med("protein"), "fat_g": med("fat"), "source": "packaged",
                     "source_detail": f"Open Food Facts (ODbL), median of {len(ps)} Australian products"})
    # 4. USDA approximate values
    for name, v in table.items():
        if name in ("zero", "spices"):
            continue
        state = "raw" if any(w in name for w in ("raw", "dry", "flour")) or name in (
            "onion", "tomato", "carrot", "cucumber", "banana", "cabbage", "capsicum", "milk") else "cooked" if "cooked" in name or name in ("roti", "bread") else "raw"
        rows.append({"id": "usda:" + slug(name), "name": name.capitalize(), "state": state, "kcal": v[0], "carbs_g": v[1], "sugar_g": "",
                     "fibre_g": v[2], "protein_g": v[3], "fat_g": v[4], "source": "usda",
                     "source_detail": "approx. USDA FoodData Central (SR Legacy)"})
    for fid, (name, state, v) in GENERAL.items():
        rows.append({"id": "usda:" + fid, "name": name, "state": state, **dict(zip(COLS[3:9], v)), "source": "usda",
                     "source_detail": "approx. USDA FoodData Central (SR Legacy)"})
    for r in rows:
        r["rank"] = RANK[r["source"]]
    with open(OUT, "w", newline="") as f:
        w = csv.DictWriter(f, COLS)
        w.writeheader()
        w.writerows(rows)
    counts = {s: sum(1 for r in rows if r["source"] == s) for s in RANK}
    print(f"wrote {OUT}: {len(rows)} foods {counts}")


if __name__ == "__main__":
    main()
