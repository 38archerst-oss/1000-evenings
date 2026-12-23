"""Group the measured South Asian GI values (gi_values.csv) by the dishes 1000 Evenings knows.

Only plain versions of a dish are grouped (millet, soy, kale or other test recipes are left out),
and dishes eaten with curries are kept apart from the dish alone. Writes gi_by_dish.csv.
Run: python3 gi_by_dish.py
"""
import csv, os, re, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
TEST_RECIPE = re.compile(r"millet|soy|kale|carrot|amaranth|barley|sorghum|ragi|kurakkan|kurakan|cycas|caryote|vateria|bran|fenugreek|methi|"
                         r"enriched|added|incorporat|supplement|flakes|vermicelli|inulin|%|landrace|jackfruit|maize|oats?\b|novel|high.fibre|high-fiber", re.I)
WITH_CURRY = re.compile(r"\+|with |curry|sambol|sampar|sambar|gravy|plantain|accompaniment|meal", re.I)

DISHES = [  # app dish id, label, pattern on the food name
    ("string-hoppers", "String hoppers", r"string.?hopper|stringhopper"),
    ("hoppers", "Hoppers (appam)", r"\bhoppers?s?\b(?!.*string)"),
    ("pittu", "Pittu (puttu)", r"pittu|puttu"),
    ("idli", "Idli", r"\bidli"),
    ("dosa", "Dosa / thosai", r"dosa|thosai"),
    ("chapati", "Chapati / roti (wheat)", r"chap+at+h?i|\broti\b(?!.*(rice|pol|coconut))"),
    ("pol-roti", "Rice or coconut roti", r"rice flour roti|pol roti|coconut roti"),
    ("upma", "Upma", r"upma"),
    ("rice-white", "White rice (polished)", r"white rice|polished|samba|sona masuri|ponni|kolam|raw rice|nadu|keeri"),
    ("rice-parboiled", "Parboiled rice", r"parboiled"),
    ("rice-red", "Red / traditional rice", r"red (pigmented )?rice|heenati|madathawalu|rathkaral|suwandel|kalu|dik ?wee|batapola|godaheenati|hangimuththan|dahanala|unakola"),
    ("rice-brown", "Brown rice", r"brown rice"),
    ("rice-basmati", "Basmati rice", r"basmati"),
    ("kiribath", "Kiribath (milk rice)", r"kiribath|milk rice"),
    ("bread", "Bread", r"\bbread\b"),
    ("porridge", "Rice or leafy porridge (kola kenda)", r"porridge|kanda|kenda"),
]


def main():
    rows = list(csv.DictReader(open(os.path.join(HERE, "gi_values.csv"))))
    out = []
    for did, label, pat in DISHES:
        rx = re.compile(pat, re.I)
        for form in ("alone", "with curry or sides"):
            vals, studies, countries = [], set(), set()
            for r in rows:
                name = r["food"]
                if not rx.search(name) or TEST_RECIPE.search(name):
                    continue
                if (form == "alone") == bool(WITH_CURRY.search(name)):
                    continue
                try:
                    vals.append(float(r["gi"]))
                except ValueError:
                    continue
                studies.add(r["original_study"][:60])
                countries.add(r["country"])
            if vals:
                out.append({"dish_id": did, "dish": label, "form": form, "values": len(vals), "studies": len(studies),
                            "countries": "; ".join(sorted(countries)), "gi_median": round(st.median(vals)), "gi_min": round(min(vals)),
                            "gi_max": round(max(vals)), "band": "low (55 or less)" if st.median(vals) <= 55 else "medium (56-69)" if st.median(vals) < 70 else "high (70+)"})
    with open(os.path.join(HERE, "gi_by_dish.csv"), "w", newline="") as fh:
        w = csv.DictWriter(fh, list(out[0].keys()))
        w.writeheader()
        w.writerows(out)
    for o in out:
        print(f"{o['dish'][:34]:34} {o['form']:20} n={o['values']:2} studies={o['studies']:2}  GI median {o['gi_median']:3} ({o['gi_min']}-{o['gi_max']})  {o['band']}")


if __name__ == "__main__":
    main()
