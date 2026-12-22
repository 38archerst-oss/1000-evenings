"""Write docs/restaurant-menus.md from library/menu_dishes.csv and library/au_packaged.csv."""
import csv, os, statistics as st
from collections import defaultdict
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "docs", "restaurant-menus.md")
dishes = list(csv.DictReader(open(os.path.join(HERE, "library", "menu_dishes.csv"))))
pk = list(csv.DictReader(open(os.path.join(HERE, "library", "au_packaged.csv"))))
items = list(csv.DictReader(open(os.path.join(HERE, "library", "menu_items.csv"))))
n_rest = len({i["store_url"] for i in items})
name = lambda d: d.replace("-", " ").capitalize()
L = ["# Australian restaurant menus and packaged South Asian meals", "",
     f"Collected 22 December 2026. {len(items)} menu items from {n_rest} Sri Lankan, Nepali, Bangladeshi, Indian and Pakistani restaurants on Uber Eats Australia (Sydney, Melbourne, Brisbane), "
     f"grouped into {len(dishes)} dishes, plus {len(pk)} Australian packaged and ready meals with printed nutrition panels (Open Food Facts).", "",
     "Regenerate: `cd tools/restaurants && python3 off_au.py && python3 parse_menus.py && python3 build.py && python3 make_report.py`.", "",
     "## The short answer", "",
     "- **No independent restaurant we found publishes kilojoules or calories.** Menus on Uber Eats Australia carry names, prices, descriptions and how many people liked each dish, but no nutrition. "
     "Australian menu labelling only applies to chains with 20 or more outlets in a state (or 50 nationally), and no South Asian chain is that big.",
     "- **So menus give the app the names, not the numbers.** The list below is what restaurants in Australia actually call their dishes, how common each one is, and what it costs. "
     "This is what the photo AI should choose from when someone says the meal is from a restaurant.",
     "- **The numbers come from two other places:** our home-recipe library, and Australian packaged meals, which must print a nutrition panel per 100 g.",
     "- **Restaurant food is richer than both.** A study of 30 takeaway curries in Ireland found a chicken tikka masala meal averaged about 1,250 kcal and 91 g of fat, about three times a supermarket version "
     "(safefood, *What's in your Indian takeaway?*). The app should add a restaurant margin, and the founder's weighed restaurant meals can set its size.", "",
     "## Dishes on Australian menus", "",
     "*Restaurants* is how many of the menus list the dish. kcal values are per 100 g of the dish.", "",
     "| Dish | Restaurants | Menu items | Typical price | What menus call it | Home recipe kcal | AU packaged kcal (n) |", "|---|---|---|---|---|---|---|"]
for d in dishes:
    if d["dish"] == "other" or int(d["restaurants"]) < 2:
        continue
    price = f"${float(d['median_price_aud']):.0f}" if d["median_price_aud"] else ""
    pkc = f"{d['au_packaged_kcal100']} ({d['au_packaged_n']})" if d["au_packaged_kcal100"] else ""
    L.append(f"| {name(d['dish'])} | {d['restaurants']} | {d['menu_items']} | {price} | {d['menu_names']} | {d['home_recipe_kcal100']} | {pkc} |")
L += ["", "Dishes listed by only one restaurant are in `tools/restaurants/library/menu_dishes.csv`.", "",
      "## Australian packaged meals by dish", "", "Median per 100 g, from the nutrition panel printed on the pack.", "",
      "| Dish | Products | kcal | Carbs | Fibre | Protein | Fat | Sodium |", "|---|---|---|---|---|---|---|---|"]
by = defaultdict(list)
for r in pk:
    by[r["dish"]].append(r)
def med(rs, k):
    v = [float(r[k]) for r in rs if r[k] not in ("", "None")]
    return st.median(v) if v else None
for dsh, rs in sorted(by.items(), key=lambda x: -len(x[1])):
    f = lambda k, u="g", nd=1: (f"{med(rs, k):.{nd}f} {u}" if med(rs, k) is not None else "")
    L.append(f"| {name(dsh)} | {len(rs)} | {med(rs, 'kcal'):.0f} | {f('carbs')} | {f('fibre')} | {f('protein')} | {f('fat')} | {f('sodium_mg', 'mg', 0)} |")
L += ["", "Every product, with brand and barcode: `tools/restaurants/library/au_packaged.csv`.", "",
      "## How this helps the app", "",
      "1. **A restaurant dish list for the photo AI.** When a user says \"restaurant\" or \"takeaway\", the AI picks from these names (kottu, lamprais, jhol momo, kacchi biryani, masala dosa) instead of guessing.",
      "2. **Portion clues.** Some menus state weights or piece counts (for example 8 or 10 momos a plate). These are in the CSV.",
      "3. **A restaurant margin.** Start the estimate from the home recipe or packaged value per 100 g, then add a margin for restaurant oil and cream. "
      "The founder's weighed takeaway meals in the Weighed Meals Log are the way to set that margin honestly.", "",
      "## Weak spots", "",
      "- Uber Eats shows each restaurant's own wording, so the grouping into dishes uses keyword rules (`dish_map.py`). Odd names end up in \"other\".",
      "- The restaurants are the ones search engines showed first, mostly in Sydney and Melbourne. They are a sample, not every restaurant.",
      "- Open Food Facts is filled in by volunteers. Packs are Australian (barcodes starting 93), but a few values may be typed wrong; values outside 20–600 kcal per 100 g were dropped.",
      "- Packaged meals are leaner than restaurant food, and home recipes vary. Neither is a restaurant measurement.", "",
      "## Sources and licences", "",
      "- Packaged nutrition: Open Food Facts (openfoodfacts.org), licensed under the Open Database Licence (ODbL). `au_packaged.csv` is a derived database and must keep this credit and licence if shared.",
      "- Menus: public Uber Eats Australia store pages. The item-level file with restaurants' own descriptions (`menu_items.csv`) stays on this computer and out of git; only the grouped dish names, counts and median prices are committed.",
      "- Restaurant margin evidence: safefood (Ireland), *What's in your Indian takeaway?* (30 takeaway and 43 supermarket curries analysed).", ""]
open(OUT, "w").write("\n".join(L))
print("wrote", OUT)
