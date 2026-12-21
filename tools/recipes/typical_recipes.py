"""Typical home versions of three Sri Lankan dishes, averaged from public recipes.

Amounts are converted from cups and spoons to grams with the factors below, then
valued with per-100 g nutrients (USDA FoodData Central SR Legacy values).
Run: python3 typical_recipes.py
"""
import statistics as st

# per 100 g: kcal, carbs, fibre, protein, fat
N = {
    "red lentils dry":   (358, 63.1, 10.8, 23.9, 2.2),
    "coconut milk":      (230, 5.5, 2.2, 2.3, 23.8),   # thick / canned
    "light coconut milk": (74, 1.7, 0.4, 0.6, 7.5),
    "oil":               (884, 0, 0, 0, 100),
    "onion":             (40, 9.3, 1.7, 1.1, 0.1),
    "garlic":            (149, 33.1, 2.1, 6.4, 0.5),
    "ginger":            (80, 17.8, 2.0, 1.8, 0.8),
    "green chilli":      (40, 9.5, 1.5, 2.0, 0.2),
    "tomato":            (18, 3.9, 1.2, 0.9, 0.2),
    "spices":            (300, 50, 30, 12, 12),        # curry, chilli, cumin, coriander powders (average)
    "chicken":           (119, 0, 0, 21.4, 3.1),       # broiler meat only, raw
    "grated coconut":    (354, 15.2, 9.0, 3.3, 33.5),  # fresh coconut meat
    "lime juice":        (25, 8.4, 0.4, 0.4, 0.1),
    "tamarind juice":    (60, 15, 1, 0.5, 0.1),
    "sugar":             (387, 100, 0, 0, 0),
    "water":             (0, 0, 0, 0, 0),
}
# conversions used: 1 cup lentils 190 g; 1 cup liquid 240 g; 1 tbsp oil 13.6 g; 1 tbsp powder 7 g;
# 1 tsp powder 2.5 g; onion large 150 g, medium 110 g, small 70 g; shallot 10 g; garlic clove 4 g;
# green chilli 5 g; 1 cup grated coconut 80 g; tomato medium 120 g; ginger 1 inch 10 g.

PARIPPU = {  # source: grams of each ingredient
    "Island Smile (YouTube 7vNIHOKnK8I)": {"red lentils dry": 190, "water": 120, "coconut milk": 120, "oil": 41, "onion": 150, "garlic": 16, "green chilli": 7, "spices": 6},
    "Food Voyageur (YouTube 5TiR_FpIlt0)": {"red lentils dry": 190, "water": 600, "coconut milk": 120, "oil": 14, "onion": 110, "garlic": 8, "spices": 5},
    "Ceylon Kitchen (YouTube imj104yq6d4)": {"red lentils dry": 400, "coconut milk": 360, "oil": 20, "onion": 110, "garlic": 8, "green chilli": 10, "spices": 26},
    "Everyday Gourmet (YouTube miN2S99Zl8Q)": {"red lentils dry": 220, "coconut milk": 200, "oil": 41, "onion": 70, "garlic": 16, "green chilli": 6, "spices": 8},
    "Food How (foodhow.com)": {"red lentils dry": 190, "water": 480, "coconut milk": 240, "oil": 27, "onion": 140, "garlic": 20, "green chilli": 15, "spices": 6},
}
CHICKEN = {
    "All Can Cook (YouTube 75GbCc6xM4U)": {"chicken": 600, "onion": 150, "water": 240, "coconut milk": 120, "spices": 18, "oil": 27},  # oil not stated: 2 tbsp assumed
    "Get Curried (YouTube LhpV18Xodlo)": {"chicken": 1000, "onion": 110, "oil": 41, "spices": 50, "coconut milk": 240},  # coconut milk amount not shown: 1 cup assumed
    "Ceylon Kitchen (YouTube DnB3LR2NPBw)": {"chicken": 550, "onion": 110, "oil": 34, "ginger": 10, "garlic": 10, "spices": 22},
    "Twist With A Taste (YouTube YDwLy1PQRUo)": {"chicken": 750, "onion": 55, "coconut milk": 120, "oil": 14, "spices": 12},
    "Island Smile (islandsmile.org)": {"chicken": 700, "tamarind juice": 60, "spices": 25, "oil": 54, "garlic": 16, "ginger": 12, "green chilli": 10, "onion": 150, "tomato": 240, "water": 120, "coconut milk": 240},
    "Satyam's Kitchen (satyamskitchen.com)": {"chicken": 500, "onion": 150, "ginger": 10, "garlic": 20, "spices": 12, "light coconut milk": 250, "oil": 54},
}
POL_SAMBOL = {
    "Indra Jayasekera, A Taste of Sri Lanka (via BigOven)": {"grated coconut": 75, "onion": 25, "lime juice": 10, "spices": 3},
    "Hungry Lankan (hungrylankan.com)": {"grated coconut": 120, "lime juice": 10, "spices": 6},
    "Kugans (kugans.com)": {"grated coconut": 80, "onion": 50, "lime juice": 7, "spices": 5, "green chilli": 7},
    "Burrata & Bhaturas": {"grated coconut": 80, "onion": 30, "lime juice": 10, "spices": 14, "sugar": 4},
    "Food bloggers group (Facebook)": {"grated coconut": 80, "onion": 50, "spices": 8, "lime juice": 20},
}

# Cooked weight assumptions (replace with the founder's weighed pots):
#  parippu: finished dhal weighs about 3.3 x the dry lentils, plus coconut milk, oil and onion
#  chicken curry: chicken loses 25% of its weight; added water and a third of the coconut milk boil off
#  pol sambol: not cooked, so finished weight = sum of ingredients


def totals(r):
    t = [0.0] * 5
    for k, g in r.items():
        for i, v in enumerate(N[k]):
            t[i] += v * g / 100
    return t


def cooked_weight(dish, r):
    if dish == "parippu":
        return r["red lentils dry"] * 3.3 + r.get("coconut milk", 0) + r.get("oil", 0) + r.get("onion", 0)
    if dish == "chicken":
        cm = r.get("coconut milk", 0) + r.get("light coconut milk", 0)
        return sum(r.values()) - r.get("water", 0) - 0.25 * r["chicken"] - cm / 3
    return sum(r.values())


def report(dish, recipes, key):
    rows = []
    for src, r in recipes.items():
        t = totals(r)
        w = cooked_weight(dish, r)
        per100 = [x / w * 100 for x in t]
        ratio = {k: r.get(k, 0) / r[key] * 100 for k in ("oil", "coconut milk", "light coconut milk", "onion")}
        rows.append((src, per100, ratio, w))
    print(f"\n## {dish}  (n={len(rows)})")
    print(f"{'source':48} {'kcal':>5} {'carb':>5} {'fib':>4} {'prot':>5} {'fat':>5}  oil/100g {key}")
    for src, p, ratio, w in rows:
        print(f"{src[:48]:48} {p[0]:5.0f} {p[1]:5.1f} {p[2]:4.1f} {p[3]:5.1f} {p[4]:5.1f}  {ratio['oil']:5.1f}")
    med = [st.median(r[1][i] for r in rows) for i in range(5)]
    lo = [min(r[1][i] for r in rows) for i in range(5)]
    hi = [max(r[1][i] for r in rows) for i in range(5)]
    print(f"{'MEDIAN per 100 g cooked':48} {med[0]:5.0f} {med[1]:5.1f} {med[2]:4.1f} {med[3]:5.1f} {med[4]:5.1f}")
    print(f"{'range kcal':48} {lo[0]:5.0f}-{hi[0]:.0f}   carbs {lo[1]:.1f}-{hi[1]:.1f}   fat {lo[4]:.1f}-{hi[4]:.1f}")
    oil = [r[2]["oil"] for r in rows]
    print(f"oil per 100 g {key}: median {st.median(oil):.0f} g (range {min(oil):.0f}-{max(oil):.0f})")
    return med, lo, hi


if __name__ == "__main__":
    report("parippu", PARIPPU, "red lentils dry")
    report("chicken", CHICKEN, "chicken")
    report("pol sambol", POL_SAMBOL, "grated coconut")
