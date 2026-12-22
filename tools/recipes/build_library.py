"""Build a typical-recipe library from Firecrawl job exports.

Reads every JSON file in raw/ (Firecrawl "pipe" job results), pulls schema.org
Recipe data (recipeIngredient, recipeYield, nutrition) from each scraped page,
converts each ingredient line to grams, values it with per-100 g nutrients
(approximate USDA FoodData Central SR Legacy values), and writes:
  library/recipes.jsonl   one line per recipe, every ingredient with grams and the match used
  library/dishes.csv      one line per dish: medians and ranges per serving and per 100 g
Run: python3 build_library.py
"""
import csv, glob, json, os, re, statistics as st
from fractions import Fraction

HERE = os.path.dirname(os.path.abspath(__file__))

# name: (kcal, carbs, fibre, protein, fat per 100 g, grams per cup, grams per tbsp, grams each)
F = {
 "rice raw":            (365, 80.0, 1.3, 7.1, 0.7, 185, 12, None),
 "red rice raw":        (360, 76.0, 3.4, 7.5, 2.5, 190, 12, None),
 "rice cooked":         (130, 28.2, 0.4, 2.7, 0.3, 160, 10, None),
 "rice flour":          (366, 80.1, 2.4, 6.0, 1.4, 158, 10, None),
 "wheat flour":         (364, 76.3, 2.7, 10.3, 1.0, 125, 8, None),
 "atta":                (340, 72.0, 10.7, 13.2, 2.5, 120, 8, None),
 "semolina":            (360, 72.8, 3.9, 12.7, 1.1, 167, 10, None),
 "rice noodles":        (364, 80.2, 1.6, 6.0, 0.6, 100, 6, None),
 "roti":                (326, 45.0, 3.6, 6.4, 13.0, None, None, 80),
 "bread":               (265, 49.0, 2.7, 9.0, 3.2, 45, 3, 30),
 "red lentils":         (358, 63.1, 10.8, 23.9, 2.2, 190, 12, None),
 "toor dal":            (343, 62.8, 15.0, 21.7, 1.5, 200, 12, None),
 "moong dal":           (347, 62.6, 16.3, 23.9, 1.2, 200, 12, None),
 "urad dal":            (341, 59.0, 18.3, 25.2, 1.6, 200, 12, None),
 "chana dal":           (360, 60.0, 17.0, 22.0, 5.6, 200, 12, None),
 "chickpeas dry":       (378, 63.0, 12.2, 20.5, 6.0, 200, 12, None),
 "chickpeas cooked":    (164, 27.4, 7.6, 8.9, 2.6, 164, 10, None),
 "kidney beans dry":    (333, 60.0, 24.9, 23.6, 0.8, 185, 12, None),
 "kidney beans cooked": (127, 22.8, 6.4, 8.7, 0.5, 177, 11, None),
 "thin coconut milk":   (77, 1.8, 0.7, 0.8, 7.9, 240, 15, None),
 "coconut milk":        (230, 5.5, 2.2, 2.3, 23.8, 240, 15, None),
 "coconut cream":       (330, 6.7, 2.2, 3.6, 34.7, 240, 15, None),
 "desiccated coconut":  (660, 23.7, 16.3, 6.9, 64.5, 93, 6, None),
 "grated coconut":      (354, 15.2, 9.0, 3.3, 33.5, 80, 5, 400),
 "oil":                 (884, 0, 0, 0, 100.0, 218, 13.6, None),
 "ghee":                (876, 0, 0, 0.3, 99.5, 205, 12.8, None),
 "butter":              (717, 0.1, 0, 0.9, 81.1, 227, 14.2, None),
 "milk powder":         (496, 38.4, 0, 26.3, 26.7, 128, 8, None),
 "milk":                (61, 4.8, 0, 3.2, 3.3, 244, 15, None),
 "cream":               (340, 2.8, 0, 2.8, 36.0, 238, 15, None),
 "yogurt":              (61, 4.7, 0, 3.5, 3.3, 245, 15, None),
 "paneer":              (296, 3.4, 0, 20.0, 22.0, 150, 9, None),
 "egg":                 (143, 0.7, 0, 12.6, 9.5, 243, 15, 50),
 "chicken":             (119, 0, 0, 21.4, 3.1, 140, 9, None),
 "fish":                (120, 0, 0, 21.0, 4.0, 140, 9, None),
 "prawns":              (85, 0, 0, 20.1, 0.5, 145, 9, 15),
 "mutton":              (200, 0, 0, 18.0, 14.0, 140, 9, None),
 "beef":                (250, 0, 0, 17.2, 20.0, 140, 9, None),
 "maldive fish":        (300, 0, 0, 70.0, 2.0, 100, 7, None),
 "onion":               (40, 9.3, 1.7, 1.1, 0.1, 160, 10, 110),
 "shallot":             (72, 16.8, 3.2, 2.5, 0.1, 160, 10, 15),
 "leek":                (61, 14.2, 1.8, 1.5, 0.3, 89, 6, 90),
 "spring onion":        (32, 7.3, 2.6, 1.8, 0.2, 100, 6, 15),
 "garlic":              (149, 33.1, 2.1, 6.4, 0.5, 136, 8.5, 4),
 "ginger":              (80, 17.8, 2.0, 1.8, 0.8, 96, 6, 10),
 "green chilli":        (40, 9.5, 1.5, 2.0, 0.2, 75, 5, 5),
 "capsicum":            (31, 6.0, 2.1, 1.0, 0.3, 150, 9, 120),
 "tomato":              (18, 3.9, 1.2, 0.9, 0.2, 180, 11, 120),
 "potato":              (77, 17.5, 2.2, 2.0, 0.1, 150, 9, 170),
 "sweet potato":        (86, 20.1, 3.0, 1.6, 0.1, 133, 8, 130),
 "beetroot":            (43, 9.6, 2.8, 1.6, 0.2, 136, 8, 130),
 "green beans":         (31, 7.0, 2.7, 1.8, 0.2, 110, 7, None),
 "carrot":              (41, 9.6, 2.8, 0.9, 0.2, 128, 8, 60),
 "cabbage":             (25, 5.8, 2.5, 1.3, 0.1, 89, 6, 900),
 "leafy greens":        (30, 4.5, 2.5, 3.0, 0.5, 30, 2, None),
 "brinjal":             (25, 5.9, 3.0, 1.0, 0.2, 82, 5, 250),
 "young jackfruit":     (40, 9.0, 3.0, 1.5, 0.3, 165, 10, None),
 "pumpkin":             (26, 6.5, 0.5, 1.0, 0.1, 116, 7, None),
 "cauliflower":         (25, 5.0, 2.0, 1.9, 0.3, 107, 7, 575),
 "okra":                (33, 7.5, 3.2, 1.9, 0.2, 100, 6, 12),
 "peas":                (81, 14.5, 5.7, 5.4, 0.4, 145, 9, None),
 "mushroom":            (22, 3.3, 1.0, 3.1, 0.3, 70, 4, 18),
 "cashew":              (553, 30.2, 3.3, 18.2, 43.9, 137, 9, 1.5),
 "peanut":              (567, 16.1, 8.5, 25.8, 49.2, 146, 9, None),
 "raisin":              (299, 79.2, 3.7, 3.1, 0.5, 145, 9, None),
 "banana":              (89, 22.8, 2.6, 1.1, 0.3, 150, 9, 118),
 "sugar":               (387, 100, 0, 0, 0, 200, 12.5, None),
 "jaggery":             (383, 98.0, 0, 0.4, 0.1, 200, 14, None),
 "treacle":             (290, 75.0, 0, 0, 0, 330, 20, None),
 "honey":               (304, 82.4, 0.2, 0.3, 0, 340, 21, None),
 "tamarind":            (239, 62.5, 5.1, 2.8, 0.6, 120, 15, None),
 "lime juice":          (25, 8.4, 0.4, 0.4, 0.1, 240, 15, 30),
 "vinegar":             (18, 0.0, 0, 0, 0, 240, 15, None),
 "tomato sauce":        (110, 26, 0.3, 1.0, 0.1, 240, 17, None),
 "soy sauce":           (53, 4.9, 0.8, 8.1, 0.6, 255, 16, None),
 "wheat noodles":       (371, 74.7, 3.2, 13.0, 1.5, 100, 6, None),
 "sesame":              (573, 23.4, 11.8, 17.7, 49.7, 144, 9, None),
 "bamboo shoot":        (27, 5.2, 2.2, 2.6, 0.3, 150, 9, None),
 "black-eyed beans":    (116, 20.8, 6.5, 7.7, 0.5, 170, 11, None),
 "spices":              (300, 50.0, 30.0, 12.0, 12.0, 100, 7, 0.5),
 "zero":                (0, 0, 0, 0, 0, 240, 15, 0.5),
}

# keyword -> food; first match wins, so specific phrases come first
K = [
 (r"coconut water", "zero"),
 (r"coriander (?:stalk|lea|sprig)|handful of coriander|fresh coriander|chopped coriander|coriander, chopped|curry leaves|curry leaf", "zero"),
 (r"chicken stock|vegetable stock|fish stock|\bstock\b|broth", "zero"),
 (r"coconut oil|vegetable oil|olive oil|canola|sunflower oil|cooking oil|\boil\b", "oil"),
 (r"thin coconut milk|light coconut milk|lite coconut milk|second extract|diluted coconut milk|low.?fat coconut milk", "thin coconut milk"),
 (r"coconut cream", "coconut cream"),
 (r"coconut milk|pol kiri", "coconut milk"),
 (r"desiccated|dried coconut|coconut flakes|shredded coconut \(dried|unsweetened shredded", "desiccated coconut"),
 (r"scraped coconut|grated coconut|fresh coconut|shredded coconut|coconut", "grated coconut"),
 (r"red rice flour|rice flour|idiyappam flour|string hopper flour|pittu flour|appam flour|roasted flour", "rice flour"),
 (r"semolina|rava|sooji|suji", "semolina"),
 (r"atta|whole ?wheat flour|chapati flour", "atta"),
 (r"all.?purpose|plain flour|wheat flour|maida|\bflour\b", "wheat flour"),
 (r"rice noodle|vermicelli|seviyan|semiya", "rice noodles"),
 (r"noodle|chow mein|spaghetti", "wheat noodles"),
 (r"sesame seed|til\b|sesame", "sesame"),
 (r"bamboo shoot|tama\b", "bamboo shoot"),
 (r"black.?eyed|bodi|cowpea|lobia", "black-eyed beans"),
 (r"cooked rice|steamed rice|leftover rice", "rice cooked"),
 (r"red rice|brown rice|kekulu|suduru|samba", "red rice raw"),
 (r"\brice\b|basmati|jasmine", "rice raw"),
 (r"godamba|paratha|parotta|roti|chapati|naan", "roti"),
 (r"\bbread\b", "bread"),
 (r"red lentil|masoor|mysore dhal|mysore dal|split lentil|parippu|dhal|dal\b|lentil", "red lentils"),
 (r"toor|tuvar|arhar|pigeon pea", "toor dal"),
 (r"moong|mung", "moong dal"),
 (r"urad|black gram", "urad dal"),
 (r"chana dal|bengal gram", "chana dal"),
 (r"canned chickpea|cooked chickpea|boiled chickpea|chickpeas, drained|tinned chickpea", "chickpeas cooked"),
 (r"chickpea|chana|garbanzo|kadala", "chickpeas dry"),
 (r"canned kidney|cooked kidney|boiled kidney|kidney beans, drained", "kidney beans cooked"),
 (r"kidney bean|rajma", "kidney beans dry"),
 (r"maldive fish|umbalakada|dried fish|sprats", "maldive fish"),
 (r"milk powder", "milk powder"),
 (r"ghee", "ghee"),
 (r"pumpkin|squash", "pumpkin"),
 (r"\bbutter\b(?!nut)", "butter"),
 (r"cream", "cream"),
 (r"yogh?urt|curd", "yogurt"),
 (r"paneer", "paneer"),
 (r"\bmilk\b", "milk"),
 (r"\beggs?\b", "egg"),
 (r"chicken", "chicken"),
 (r"prawn|shrimp", "prawns"),
 (r"fish|tuna|seer|salmon|hilsa|ilish|rohu|rui|katla|pomfret|mackerel|kingfish|thalapath|kelawalla|paraw|cod|tilapia|snapper", "fish"),
 (r"mutton|lamb|goat", "mutton"),
 (r"beef|pork", "beef"),
 (r"garlic", "garlic"),
 (r"green chil|green chil+ies|banana pepper|bird.?s eye|kochchi|jalapen", "green chilli"),
 (r"chil+i|chilli|cayenne|paprika|turmeric|cumin|coriander|fennel|fenugreek|mustard seed|cardamom|clove|cinnamon|pepper|curry powder|masala|spice|nutmeg|mace|star anise|asafoetida|hing|bay lea|saffron|fenugreek", "spices"),
 (r"spring onion|scallion|green onion", "spring onion"),
 (r"shallot|small red onion|small onions|button onion|pearl onion", "shallot"),
 (r"onion", "onion"),
 (r"leek", "leek"),
 (r"garlic", "garlic"),
 (r"ginger", "ginger"),
 (r"capsicum|bell pepper", "capsicum"),
 (r"tomato (?:sauce|ketchup)|ketchup", "tomato sauce"),
 (r"tomato", "tomato"),
 (r"sweet potato", "sweet potato"),
 (r"potato", "potato"),
 (r"beet", "beetroot"),
 (r"green bean|string bean|french bean|long bean|bonchi", "green beans"),
 (r"carrot", "carrot"),
 (r"cabbage", "cabbage"),
 (r"gotu kola|pennywort|kale|spinach|mukunuwenna|kankun|greens|leaves of|drumstick leaves|methi leaves|palak", "leafy greens"),
 (r"brinjal|eggplant|aubergine|wambatu", "brinjal"),
 (r"jackfruit|polos", "young jackfruit"),
 (r"pumpkin|squash", "pumpkin"),
 (r"cauliflower", "cauliflower"),
 (r"okra|ladies finger|bandakka", "okra"),
 (r"\bpeas\b|green peas", "peas"),
 (r"mushroom", "mushroom"),
 (r"cashew", "cashew"),
 (r"peanut|groundnut", "peanut"),
 (r"raisin|sultana", "raisin"),
 (r"banana|plantain", "banana"),
 (r"jaggery|kithul jaggery|palm sugar|hakuru", "jaggery"),
 (r"treacle|syrup", "treacle"),
 (r"honey", "honey"),
 (r"sugar", "sugar"),
 (r"tamarind|goraka|garcinia", "tamarind"),
 (r"lime|lemon", "lime juice"),
 (r"vinegar", "vinegar"),
 (r"soy sauce", "soy sauce"),
 (r"soda bicarbonate|bicarbonate|water|stock|broth|salt|curry leaves|curry leaf|pandan|rampe|lemongrass|sera|baking soda|baking powder|yeast|coriander leaves|cilantro|mint|food colou?r|ice", "zero"),
]
KC = [(re.compile(p), f) for p, f in K]

UNI = {"½": " 1/2", "¼": " 1/4", "¾": " 3/4", "⅓": " 1/3", "⅔": " 2/3", "⅛": " 1/8", "⅕": " 1/5", "⁄": "/"}
NUM = r"(\d+\s+\d+/\d+|\d+/\d+|\d+(?:\.\d+)?)"
UNITS = [
 (r"kgs?|kilograms?", "kg"), (r"g|grams?|gms?|gr", "g"), (r"mls?|millilit(?:er|re)s?", "ml"), (r"l|lit(?:er|re)s?", "l"),
 (r"cups?|c\b", "cup"), (r"tablespoons?|tbsps?|tbs|tbl|tb", "tbsp"), (r"teaspoons?|tsps?|ts", "tsp"),
 (r"pounds?|lbs?", "lb"), (r"ounces?|oz", "oz"), (r"pinch(?:es)?|dash(?:es)?", "pinch"),
 (r"cans?|tins?", "can"), (r"bunch(?:es)?", "bunch"), (r"sprigs?", "sprig"), (r"inch(?:es)?|in\b|\"", "inch"), (r"cloves?", "clove"),
]


def num(s):
    s = s.strip()
    tot = 0.0
    for part in s.split():
        try:
            tot += float(Fraction(part))
        except (ValueError, ZeroDivisionError):
            pass
    return tot


def parse_line(line):
    raw = line
    s = line.replace("\u25a2", " ").replace("mL", "ml")
    for a, b in UNI.items():
        s = s.replace(a, b)
    s = re.sub(r"\s+(?=\d+/\d+)", " ", s)
    s = re.sub(r"\b([Cc]ups?|[Tt]bsps?|[Tt]sps?|[Tt]ablespoons?|[Tt]easpoons?|[Gg]rams?|g|m[Ll]|kg|lbs?|oz)(?=[A-Z])", r"\1 ", s)
    s = re.sub(r"(\d)(tbsp|tsp|cup|tablespoon|teaspoon|ounces|ounce|oz|grams|gram|ml|kg|g)(?=[a-zA-Z])", r"\1\2 ", s)
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", s)
    s = re.sub(r"(\d)([a-zA-Z])", r"\1 \2", s)
    s = s.lower()
    s = re.sub(r"\beggs(?=[a-z])", "eggs ", s)
    s = re.sub(r"(\d )(tbsp|tsp|cups|cup|tablespoons|tablespoon|teaspoons|teaspoon|ounces|ounce|grams|gram|bunches|bunch)(?=[a-z])", r"\1\2 ", s)
    if re.search(r"chopping board|knife|\bpan\b|\btray\b|mould|steamer|to grease|to serve|measuring cups|\bplate\b|blender|grinder", s) and not re.search(r"\d", s):
        return {"line": raw, "food": "zero", "grams": 0.0, "note": "not an ingredient"}
    if ":" in s and len(s.split(":", 1)[1]) > 25 and not re.search(r"\d", s.split(":", 1)[0]):
        return {"line": raw, "food": "zero", "grams": 0.0, "note": "description, not an amount"}
    for wd, n in (("one and a half", "1 1/2"), ("half a", "1/2"), ("a half", "1/2"), ("one", "1"), ("two", "2"), ("three", "3"), ("four", "4"), ("five", "5"), ("six", "6"), ("a cup", "1 cup"), ("a handful", "1 cup"), ("a few", "3"), ("a pinch", "1 pinch"), ("a sprig", "1 sprig")):
        s = re.sub(r"\b" + wd + r"\b", n, s)
    for a, b in UNI.items():
        s = s.replace(a, b)
    s = s.replace("&#189;", " 1/2").replace("&frac12;", " 1/2").replace("&#188;", " 1/4").replace("&#190;", " 3/4")
    s = re.sub(r"\s+", " ", s).strip()
    # explicit grams or ml anywhere ("1 cup (190 grams)") win
    m = re.search(NUM + r"\s*(g|grams?|gms?|kg|ml|millilit\w*)\b", s)
    food = next((f for rx, f in KC if rx.search(re.sub(r"\(.*?\)", " ", s) or s)), None) or next((f for rx, f in KC if rx.search(s)), None)
    if food is None:
        return {"line": raw, "food": None, "grams": None, "note": "no match"}
    if food == "rice raw" and "cooked" in s:
        food = "rice cooked"
    if food == "spices" and "handful" in raw.lower():
        return {"line": raw, "food": "spices", "grams": 2.0, "note": "handful of spice leaves"}
    if food == "oil" and re.search(r"deep.?fr|for fr(y|ying)|to fry|frying", s):
        r0 = None
        m2 = re.search(r"(?:^|\s)" + NUM + r"\s*(cups?|tbsp|tablespoons?|ml|l\b)?", s)
        if m2:
            q = num(m2.group(1)); u = (m2.group(2) or "")
            g = q * (218 if u.startswith("cup") else 13.6 if u.startswith(("tbsp", "tablespoon")) else 0.92 if u == "ml" else 920 if u == "l" else 13.6)
        else:
            g = 200.0
        return {"line": raw, "food": "oil", "grams": round(g * 0.15, 1), "note": "frying oil: 15% assumed absorbed"}
    if food == "spices" and re.search(r"\d\s*(?:whole\s+)?cloves?\b", s) and "garlic" not in s:
        return {"line": raw, "food": "spices", "grams": round(num(re.search(NUM, s).group(1)) * 0.1, 1), "note": "whole cloves"}
    if m:
        q = num(m.group(1)); u = m.group(2)
        g = q * (1000 if u == "kg" else 1)
        if u.startswith("m") and u != "ml":
            g = q
        if food == "oil" and u.startswith("ml"):
            g = q * 0.92
        return {"line": raw, "food": food, "grams": round(g, 1), "note": "stated weight"}
    s2 = re.sub(r"\(.*?\)", " ", s)
    m = re.search(r"(?:^|\s)" + NUM + r"(?:\s*(?:-|to|–|or)\s*" + NUM + r")?\s*(?:a\s+)?(?:of\s+)?([a-z\"]+)?", s2)
    if not m:
        return {"line": raw, "food": food, "grams": 0.0 if food in ("zero", "spices") else None, "note": "no amount"}
    q = num(m.group(1))
    if m.group(2):
        q = (q + num(m.group(2))) / 2
    word = (m.group(3) or "").strip()
    unit = next((u for rx, u in UNITS if re.fullmatch(rx, word)), None)
    kcal, c, fi, p, fa, cup, tbsp, each = F[food]
    if unit == "kg": g = q * 1000
    elif unit == "g": g = q
    elif unit == "ml": g = q
    elif unit == "l": g = q * 1000
    elif unit == "cup": g = q * (cup or 240)
    elif unit == "tbsp": g = q * (tbsp or 15)
    elif unit == "tsp": g = q * (tbsp or 15) / 3
    elif unit == "lb": g = q * 454
    elif unit == "oz": g = q * 28.35
    elif unit == "pinch": g = q * 0.3
    elif unit == "can": g = q * 400
    elif unit == "inch": g = q * (10 if food == "ginger" else 2)
    elif unit == "clove": g = q * (0.1 if food == "spices" else 4)
    elif unit == "bunch": g = q * (250 if food == "leafy greens" else 100)
    elif unit == "sprig": g = q * 0.5
    else:
        if each is None:
            return {"line": raw, "food": food, "grams": None, "note": "count without a unit"}
        size = 1.0
        if re.search(r"\blarge|big\b", s2): size = 1.35
        if re.search(r"\bsmall\b", s2): size = 0.65
        g = q * each * size
    return {"line": raw, "food": food, "grams": round(g, 1), "note": unit or "count"}


def yield_of(x):
    if isinstance(x, list):
        x = x[0] if x else None
    if x is None:
        return None
    m = re.search(r"\d+(?:\.\d+)?", str(x))
    return float(m.group()) if m else None


def find_recipes(obj):
    out = []
    if isinstance(obj, dict):
        t = obj.get("@type")
        if t == "Recipe" or (isinstance(t, list) and "Recipe" in t):
            out.append(obj)
        for v in obj.values():
            out += find_recipes(v)
    elif isinstance(obj, list):
        for v in obj:
            out += find_recipes(v)
    return out


def nutrients(items):
    t = [0.0] * 5
    for it in items:
        if it["grams"]:
            for i, v in enumerate(F[it["food"]][:5]):
                t[i] += v * it["grams"] / 100
    return t


GRAIN = ("rice raw", "red rice raw", "rice flour", "wheat flour", "atta", "semolina", "rice noodles")
PULSE_DRY = ("red lentils", "toor dal", "moong dal", "urad dal", "chana dal", "chickpeas dry", "kidney beans dry")


def cooked_weight(items, family):
    """Assumed finished weight. Returns (grams, rule)."""
    w = {}
    for it in items:
        if it["grams"]:
            w[it["food"]] = w.get(it["food"], 0) + it["grams"]
    water = sum(it["grams"] for it in items if it["grams"] and it["food"] == "zero")
    solids = sum(v for k, v in w.items() if k != "zero")
    grain = sum(w.get(k, 0) for k in GRAIN)
    pulse = sum(w.get(k, 0) for k in PULSE_DRY)
    meat = sum(w.get(k, 0) for k in ("chicken", "fish", "mutton", "beef", "prawns"))
    if family == "idli":
        return (grain + pulse) * 2.5 + (solids - grain - pulse), "rice and urad dal x2.5 (soaked, ground, steamed)"
    if family == "dosa":
        return (grain + pulse) * 2.0 + (solids - grain - pulse), "rice and urad dal x2.0 (batter cooked thin on a pan)"
    if family == "upma":
        return grain * 3.0 + (solids - grain) * 0.9, "semolina x3.0 (cooked in water)"
    if family == "soupy":
        return pulse * 2.0 + (solids - pulse) * 0.9 + water * 0.8, "soupy: 80% of added water kept, pulses x2.0"
    if family == "kheer":
        milk = w.get("milk", 0)
        return (solids - milk) + milk * 0.6 + grain * 1.5, "milk reduced to 60%, rice absorbs liquid"
    if family == "khichuri":
        return (grain + pulse) * 2.8 + (solids - grain - pulse) * 0.85, "rice and dal x2.8 (cooked together in water)"
    if family == "dumpling":
        return grain * 1.6 + (solids - grain) * 0.85, "dough flour x1.6 (water in dough, steamed), filling x0.85"
    if family == "noodle-soup":
        return grain * 2.2 + (solids - grain) * 0.9 + water * 0.8, "noodles x2.2, 80% of broth kept"
    if family == "caramelised":
        return solids * 0.45, "onions cooked down: about 45% of the raw weight remains"
    if family == "raw":
        return solids, "uncooked: sum of ingredients"
    if family == "bread":
        return grain * 1.45 + (solids - grain) * 0.9, "flour x1.45 (water absorbed, some lost) + other ingredients x0.9"
    if family == "steamed":
        return grain * 2.0 + (solids - grain) * 0.95, "flour x2.0 (steamed) + other ingredients x0.95"
    if family == "rice":
        rc = w.get("rice cooked", 0)
        return grain * 2.8 + rc + (solids - grain - rc) * 0.8, "raw rice x2.8 (absorbs water), cooked rice as is, others x0.8"
    if pulse > 0.25 * solids:
        return pulse * 3.3 + (solids - pulse), "pulses x3.3 (cooked with water) + other ingredients"
    return (solids - meat) * 0.85 + meat * 0.75 + water * 0.3, "curry: vegetables and liquids x0.85, meat x0.75, 30% of added water kept"


FAMILY = {"kiribath": "rice", "string-hoppers": "steamed", "pittu": "steamed", "hoppers": "steamed", "pol-roti": "bread",
          "gotu-kola-sambol": "raw", "pol-sambol": "raw", "idli": "idli", "dosa": "dosa", "rasam": "soupy", "sambar": "soupy", "chapati": "bread",
          "paratha": "bread", "upma": "upma", "veg-biryani": "rice", "chicken-biryani": "rice", "lemon-rice": "rice",
          "coconut-chutney": "raw", "seeni-sambol": "caramelised", "wambatu-moju": "caramelised", "kheer": "kheer", "bd-khichuri": "khichuri", "np-momo": "dumpling", "np-thukpa": "noodle-soup",
          "np-dal-bhat-dal": "soupy", "bd-dal": "soupy", "np-aloo-achar": "raw", "np-sel-roti": "bread", "bd-chicken-biryani": "rice",
          "bd-aloo-bhorta": "raw", "bd-begun-bhorta": "raw", "kiri-pani": "raw"}


ING_HEAD = re.compile(r"^\s*(?:#+\s*|\*\*)?\s*(?:ingredients?|you will need|what you need)\b", re.I)
END_HEAD = re.compile(r"^\s*(?:#+\s*|\*\*)?\s*(?:instructions?|method|directions?|preparation|how to (?:make|cook)|steps|notes?|nutrition|equipment|video)\b", re.I)
BULLET = re.compile(r"^\s*(?:[-*\u2022]|\d+[.)])\s+(.*)$")


STEP = re.compile(r"^(add|heat|turn|cook|stir|mix|place|pour|serve|bring|wash|soak|remove|combine|transfer|fry|saute|sauté|let|once|when|in a|using|grind|knead|cover|simmer)\b", re.I)


def extract_ingredients(md):
    """Ingredient lines from a page's markdown. Every bullet block after an Ingredients heading is a
    candidate; the one with the most lines that carry a number wins (recipe cards beat descriptive lists)."""
    blocks, cur, on = [], [], False
    for ln in md.splitlines():
        if ING_HEAD.search(ln) and len(ln) < 80:
            if cur: blocks.append(cur)
            cur, on = [], True
            continue
        if not on:
            continue
        if END_HEAD.search(ln) and len(ln) < 80:
            if cur: blocks.append(cur)
            cur, on = [], False
            continue
        m = BULLET.match(ln)
        if m:
            t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", m.group(1))
            t = re.sub(r"[*_`]", "", t).strip()
            if STEP.match(t):
                if cur: blocks.append(cur)
                cur, on = [], False
                continue
            if 2 < len(t) < 200 and not t.lower().startswith(("for the", "to make", "tempering", "for tempering", "with ", "plain")):
                cur.append(t)
    if cur: blocks.append(cur)
    score = lambda b: sum(1 for t in b if re.search(r"\d|\u00bd|\u00bc|\u00be|\u2153", t))
    blocks = [b for b in blocks if score(b) >= 3]
    return max(blocks, key=score) if blocks else []


def main():
    recipes, seen = [], set()
    rows = []
    for path in sorted(glob.glob(os.path.join(HERE, "raw", "*.json"))):
        d = json.load(open(path))
        rows += d.get("rows", [])
    for row in rows:
        md, url, tag = row.get("content") or "", row.get("url"), row.get("tag")
        if not md or "Verifying your request" in md[:300]:
            continue
        key = (row.get("title") or "")[:60] + md[:200]
        if key in seen:
            continue
        ing = extract_ingredients(md)
        if len(ing) < 4:
            continue
        seen.add(key)
        items = [parse_line(i) for i in ing]
        if sum(1 for it in items if it["food"]) < 3:
            continue
        fam = FAMILY.get(tag, "curry")
        wts = {}
        for it in items:
            if it["grams"] and it["food"] != "zero":
                wts[it["food"]] = wts.get(it["food"], 0) + it["grams"]
        top = max(wts, key=wts.get) if wts else None
        if fam in ("curry", "caramelised", "raw") and top in GRAIN + ("rice cooked",) and wts[top] > 0.3 * sum(wts.values()):
            continue  # a bread or rice recipe on a curry page: wrong recipe picked up
        t = nutrients(items)
        w, rule = cooked_weight(items, fam)
        m = re.search(r"(?:serv(?:es|ings?)|yield|makes)\W{0,12}(\d{1,2})\b", md, re.I)
        serv = float(m.group(1)) if m and 0 < int(m.group(1)) <= 20 else None
        m = re.search(r"calories\W{0,6}(\d{2,4})\s*(?:kcal|cal)?", md, re.I)
        stated = m.group(1) if m else None
        unknown = [i["line"] for i in items if i["grams"] is None and i["food"] and i["food"] not in ("zero", "spices")]
        recipes.append({"dish": tag, "name": row.get("title"), "url": url, "servings": serv,
                        "items": items, "unparsed": unknown, "total": [round(x, 1) for x in t],
                        "cooked_g": round(w), "yield_rule": rule,
                        "per100": [round(x / w * 100, 1) for x in t] if w else None,
                        "per_serving": [round(x / serv, 1) for x in t] if serv else None,
                        "stated_kcal_per_serving": stated})
    os.makedirs(os.path.join(HERE, "library"), exist_ok=True)
    with open(os.path.join(HERE, "library", "recipes.jsonl"), "w") as f:
        for r in recipes:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    by = {}
    for r in recipes:
        by.setdefault(r["dish"], []).append(r)
    with open(os.path.join(HERE, "library", "dishes.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["dish", "recipes", "kcal_per100_median", "kcal_per100_min", "kcal_per100_max", "carbs_per100", "fibre_per100",
                    "protein_per100", "fat_per100", "kcal_per_serving_median", "carbs_per_serving_median", "check_vs_site_kcal", "yield_rule"])
        for dish, rs in sorted(by.items()):
            ok = [r for r in rs if r["per100"] and len(r["unparsed"]) == 0]
            if len(ok) >= 3:
                med = st.median(r["per100"][0] for r in ok)
                ok = [r for r in ok if 0.55 * med <= r["per100"][0] <= 1.8 * med]
            if not ok:
                continue
            col = lambda i: [r["per100"][i] for r in ok]
            ps = [r["per_serving"] for r in ok if r["per_serving"]]
            checks = []
            for r in ok:
                m = re.search(r"\d+(?:\.\d+)?", str(r["stated_kcal_per_serving"] or ""))
                if m and r["per_serving"]:
                    checks.append(r["per_serving"][0] / float(m.group()))
            w.writerow([dish, len(ok), round(st.median(col(0))), round(min(col(0))), round(max(col(0))),
                        round(st.median(col(1)), 1), round(st.median(col(2)), 1), round(st.median(col(3)), 1), round(st.median(col(4)), 1),
                        round(st.median(p[0] for p in ps)) if ps else "", round(st.median(p[1] for p in ps), 1) if ps else "",
                        f"{st.median(checks):.2f} (n={len(checks)})" if checks else "", ok[0]["yield_rule"]])
    print(f"{len(recipes)} recipes, {len(by)} dishes")
    for dish, rs in sorted(by.items()):
        bad = sum(1 for r in rs if len(r["unparsed"]) > 0)
        print(f"  {dish:22} {len(rs):2} recipes ({bad} skipped for unparsed lines)")


if __name__ == "__main__":
    main()
