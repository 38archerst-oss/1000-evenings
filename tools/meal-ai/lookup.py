"""Turn the AI's foods and grams into nutrition, using reference values with a named source.

The AI (prompt v3-lookup) names each food, picks a match_id from our food list and estimates grams.
This code does the arithmetic. A food with no match uses the AI's own per-100 g guess and is labelled
"AI estimate"; a source is never invented.
"""
import csv, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
NUTRIENTS = ("kcal", "carbs_g", "sugar_g", "fibre_g", "protein_g", "fat_g")
TOTAL_KEYS = {"kcal": "calories_kcal", "carbs_g": "carbs_g", "sugar_g": "sugar_g", "fibre_g": "fibre_g", "protein_g": "protein_g", "fat_g": "fat_g"}
OIL = {"kcal": 884, "carbs_g": 0, "sugar_g": 0, "fibre_g": 0, "protein_g": 0, "fat_g": 100}
SOURCE_LABEL = {"user": "Your weighed recipe", "library": "1000 Evenings recipe library", "packaged": "Australian packaged foods (Open Food Facts)",
                "usda": "USDA FoodData Central (approx.)", "ai": "AI estimate"}


def _f(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def load_foods(path=os.path.join(HERE, "foods.csv")):
    foods = {}
    for r in csv.DictReader(open(path, newline="")):
        r = dict(r)
        for k in NUTRIENTS:
            r[k] = _f(r[k])
        r["rank"] = int(r["rank"])
        foods[r["id"]] = r
    return foods


def food_list_text(foods):
    """One line per food for the prompt, best sources first."""
    rows = sorted(foods.values(), key=lambda r: (r["rank"], r["name"]))
    return "\n".join(f"{r['id']}: {r['name']} ({r['state']})" for r in rows)


def _words(s):
    return set(re.sub(r"[^a-z]+", " ", s.lower()).split()) - {"and", "with", "the", "of", "a", "in", "curry"}


def resolve(item, foods):
    """The food row for an AI item: its match_id if valid, else the closest name of the same kind, else None."""
    mid = (item.get("match_id") or "").strip()
    if mid in foods:
        return foods[mid]
    words = _words(item.get("name", ""))
    if not words:
        return None
    state = item.get("state")
    best, best_key = None, None
    for r in foods.values():
        rw = _words(re.sub(r"\(.*?\)", "", r["name"]))  # ignore notes in brackets
        if not rw:
            continue
        overlap = len(words & rw) / len(rw)
        if overlap < 1.0:  # every word of the food's name must appear in the AI's name
            continue
        same_kind = (state == "packaged") == (r["state"] == "packaged")
        key = (same_kind, len(rw), -r["rank"])
        if best_key is None or key > best_key:
            best, best_key = r, key
    return best


def compute(estimate, foods):
    """Nutrition for a v3-lookup answer. Returns per-item rows, totals and which totals are complete."""
    items, totals = [], {k: 0.0 for k in NUTRIENTS}
    missing = {k: False for k in NUTRIENTS}
    for it in estimate.get("items", []):
        g = max(0.0, _f(it.get("grams")) or 0.0)
        row = resolve(it, foods)
        if row:
            per100, source, detail, fid = {k: row[k] for k in NUTRIENTS}, row["source"], row["source_detail"], row["id"]
        else:
            ai = it.get("ai_per100") or {}
            per100 = {k: _f(ai.get(k)) for k in NUTRIENTS}
            source, detail, fid = "ai", "no match in the food list", None
        vals = {k: (per100[k] * g / 100 if per100[k] is not None else None) for k in NUTRIENTS}
        fat = max(0.0, _f(it.get("extra_fat_g")) or 0.0)
        for k in NUTRIENTS:
            if fat and vals[k] is not None:
                vals[k] += OIL[k] * fat / 100
            if vals[k] is None:
                missing[k] = True
            else:
                totals[k] += vals[k]
        items.append({"name": it.get("name", ""), "grams": g, "grams_low": _f(it.get("grams_low")), "grams_high": _f(it.get("grams_high")),
                      "food_id": fid, "source": source, "source_label": SOURCE_LABEL[source], "source_detail": detail,
                      "extra_fat_g": fat, **{k: (round(v, 1) if v is not None else None) for k, v in vals.items()}})
    out = {TOTAL_KEYS[k]: round(totals[k], 1) for k in NUTRIENTS}
    out["incomplete"] = [TOTAL_KEYS[k] for k in NUTRIENTS if missing[k]]  # e.g. sugar when a source has no sugar value
    out["items"] = items
    out["matched_share"] = round(sum(1 for i in items if i["source"] != "ai") / len(items), 2) if items else 0.0
    return out
