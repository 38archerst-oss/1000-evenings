"""Write docs/recipe-library.md from library/dishes.csv. Run after build_library.py."""
import csv, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "docs", "recipe-library.md")

CUISINE = lambda d: "Nepali" if d.startswith("np-") else "Bangladeshi" if d.startswith("bd-") else (
    "Indian" if d in {"sambar", "rasam", "dal-tadka", "chana-masala", "rajma", "palak-paneer", "aloo-gobi", "chicken-biryani",
                      "veg-biryani", "chapati", "paratha", "dosa", "idli", "upma", "coconut-chutney", "lemon-rice", "kheer",
                      "butter-chicken", "chicken-curry-indian"} else "Sri Lankan")
NAME = lambda d: d.replace("np-", "").replace("bd-", "").replace("-", " ").replace("dhal curry extra", "parippu (dhal curry)").capitalize()

rows = list(csv.DictReader(open(os.path.join(HERE, "library", "dishes.csv"))))
n_recipes = sum(int(r["recipes"]) for r in rows)
lines = [
    "# Typical recipe library",
    "",
    f"Built automatically from public recipe websites. {len(rows)} dishes and {n_recipes} usable recipes so far. "
    "Regenerate with `python3 tools/recipes/build_library.py && python3 tools/recipes/make_report.py`.",
    "",
    "These are estimates for dishes nobody weighed. They are not right answers for the accuracy test; your weighed meals stay the test.",
    "",
    "**How to read it:** values are per 100 g of the finished dish. *Recipes* is how many recipes went into the median; "
    "1 or 2 means treat the number as rough. The kcal range shows how much cooks differ.",
    "",
]
for cuisine in ("Sri Lankan", "Indian", "Nepali", "Bangladeshi"):
    rs = [r for r in rows if CUISINE(r["dish"]) == cuisine]
    if not rs:
        continue
    lines += [f"## {cuisine}", "", "| Dish | Recipes | kcal | Range (kcal) | Carbs | Fibre | Protein | Fat |", "|---|---|---|---|---|---|---|---|"]
    for r in sorted(rs, key=lambda r: NAME(r["dish"])):
        lines.append(f"| {NAME(r['dish'])} | {r['recipes']} | {r['kcal_per100_median']} | {r['kcal_per100_min']}–{r['kcal_per100_max']} | "
                     f"{r['carbs_per100']} g | {r['fibre_per100']} g | {r['protein_per100']} g | {r['fat_per100']} g |")
    lines.append("")
lines += [
    "## How the numbers are made",
    "",
    "1. A web search per dish, then the top recipe pages are read (Firecrawl). Facebook, Instagram, YouTube, Pinterest, TikTok and Reddit are left out of this step.",
    "2. The ingredient list with the most amounts on each page is taken, and each line is converted to grams (cups, spoons, pieces and stated weights; the conversions are in `build_library.py`).",
    "3. Each ingredient is valued with per-100 g nutrients (approximate USDA FoodData Central values).",
    "4. The finished weight is **assumed** from the kind of dish (for example, rice absorbs water and ends at about 2.8 times its dry weight; curries keep 85% of their vegetables and liquids). The rule used is listed per dish in `library/dishes.csv`.",
    "5. Recipes with an ingredient that carries calories but no usable amount are left out.",
    "6. Oil used for deep frying counts at 15% (what the food is assumed to absorb), not the whole pan.",
    "",
    "## Known weak spots",
    "",
    "- Assumed finished weights matter most. Your weighed pots in the Weighed Meals Log will replace them for dishes you cook.",
    "- Dishes with 1–2 recipes are rough.",
    "- Meat is valued as boneless; bone-in curry pieces weigh more for the same nutrients.",
    "- Websites lean towards restaurant-style and Western-kitchen versions; home cooks in Sri Lanka, Nepal and Bangladesh may use more oil or coconut.",
    "- Reddit was tried for real-life portion sizes (8 searches) and gave almost nothing usable.",
    "",
]
open(OUT, "w").write("\n".join(lines))
print(f"wrote {OUT}: {len(rows)} dishes, {n_recipes} recipes")
