"""Australian packaged South Asian meals from Open Food Facts (free, ODbL licence).
Keeps barcodes starting 93 (GS1 Australia). Writes raw/off_au.json."""
import json, os, time, urllib.parse, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
UA = {"User-Agent": "1000EveningsResearch/0.1"}
TERMS = ["butter chicken", "tikka masala", "korma", "rogan josh", "vindaloo", "madras", "biryani", "dal", "dhal", "daal",
         "chana masala", "palak paneer", "paneer", "saag", "aloo", "samosa", "pakora", "bhaji", "naan", "roti", "paratha",
         "chapati", "pappadum", "dosa", "idli", "sambar", "kofta", "jalfrezi", "tandoori", "masala", "curry chicken",
         "lamb curry", "beef curry", "vegetable curry", "fish curry", "basmati rice", "jeera rice", "pulao", "khichdi",
         "momo", "dumpling curry", "lentil curry", "chickpea curry", "kheer", "gulab jamun", "mango chutney", "raita", "kottu", "sri lankan"]

def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except Exception:
            time.sleep(3 * (i + 1))
    return None

codes = {}
for t in TERMS:
    for page in (1, 2):
        d = get(f"https://search.openfoodfacts.org/search?q={urllib.parse.quote(t)}&page_size=100&page={page}&fields=code,product_name")
        if not d or not d.get("hits"):
            break
        for h in d["hits"]:
            c = str(h.get("code", ""))
            if c.startswith("93") and len(c) == 13:
                codes.setdefault(c, t)
        time.sleep(1)
    print(t, len(codes), flush=True)
print("candidate AU codes:", len(codes), flush=True)
out = []
for c, t in codes.items():
    d = get(f"https://world.openfoodfacts.org/api/v2/product/{c}?fields=code,product_name,brands,quantity,serving_size,categories_tags,nutriments,ingredients_text")
    if d and d.get("product"):
        p = d["product"]; p["search_term"] = t; out.append(p)
    time.sleep(0.7)
json.dump(out, open(os.path.join(HERE, "raw", "off_au.json"), "w"))
print("saved", len(out))
