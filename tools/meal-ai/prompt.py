"""Meal-photo prompts for 1000 Evenings, one per version, so they can be compared on the same photos.

v1-current    the prompt used so far: the AI names foods, guesses grams and guesses the nutrition.
v2-reference  v1 plus a reference object for scale, and a low-to-high gram range per food.
v3-lookup     v2, but the AI only names foods (matched to our food list) and guesses grams;
              code then calculates the nutrition from reference values (lookup.py).

Wellness wording only: the app gives food estimates, not diagnosis or medication advice.
"""
from references import reference_text

BASE = (
    "You estimate meals from photos for a blood sugar wellness app used by South Asian and vegetarian families in Australia. "
    "Identify each food and drink you can see and estimate the amount actually on the plate or in the container in grams "
    "(millilitres for drinks). Judge from what is visible. Do not read numbers or labels in the photo. "
    "Larger portions are often under-estimated, so look carefully at how much food there is."
)
TWO_PHOTOS = "The first image is the plate from above; a second image, if present, is the same plate at an angle. Use the angle photo to judge the height of each food."

V1_SYSTEM = (
    "You estimate the nutrition of a meal from a single photo for a blood sugar wellness app. "
    "Identify each food and drink you can see, estimate the amount actually on the plate or in the "
    "container in grams (or millilitres for drinks), and estimate the totals. Judge from what is "
    "visible: use the plate, bowl, cutlery and hands for scale. Do not read numbers or labels in the "
    "photo. Larger portions are often under-estimated, so look carefully at how much food there is. "
    "Report your best single estimate for each value."
)

_num = {"type": "number"}
_conf = {"type": "string", "enum": ["low", "medium", "high"]}
_totals = {k: _num for k in ("calories_kcal", "carbs_g", "sugar_g", "fibre_g", "protein_g", "fat_g")}
_reference = {
    "type": "object",
    "properties": {
        "found": {"type": "boolean"},
        "object": {"type": "string"},
        "size_mm": {"type": "string"},
        "size_source": {"type": "string", "enum": ["standard", "user", "guess", "none"]},
    },
    "required": ["found", "object", "size_mm", "size_source"],
    "additionalProperties": False,
}


def _obj(props):
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


V1_SCHEMA = _obj({"items": {"type": "array", "items": _obj({"name": {"type": "string"}, "grams": _num})}, **_totals, "confidence": _conf})

_range_item = {"name": {"type": "string"}, "grams_low": _num, "grams": _num, "grams_high": _num}
V2_SCHEMA = _obj({"reference": _reference, "items": {"type": "array", "items": _obj(_range_item)}, **_totals, "confidence": _conf})

V3_SCHEMA = _obj({
    "reference": _reference,
    "items": {"type": "array", "items": _obj({
        "name": {"type": "string"},
        "match_id": {"type": "string"},
        "state": {"type": "string", "enum": ["cooked", "raw", "packaged", "drink"]},
        **{k: _num for k in ("grams_low", "grams", "grams_high")},
        "extra_fat_g": _num,
        "ai_per100": _obj({k: _num for k in ("kcal", "carbs_g", "sugar_g", "fibre_g", "protein_g", "fat_g")}),
    })},
    "confidence": _conf,
})


def build(version, food_list_text="", user_refs=None, two_photos=True):
    """Return (system prompt, JSON schema) for a version."""
    if version == "v1-current":
        return V1_SYSTEM, V1_SCHEMA
    parts = [BASE]
    if two_photos:
        parts.append(TWO_PHOTOS)
    parts.append(reference_text(user_refs))
    parts.append("For each food give your best estimate in grams and a low-to-high range: a ruler gives width, not depth or weight, so the range should be honest.")
    if version == "v2-reference":
        parts.append("Remember cooking oil, ghee and coconut milk in curries. Estimate the totals for the whole plate.")
        return "\n\n".join(parts), V2_SCHEMA
    if version == "v3-lookup":
        parts.append(
            "Do not estimate calories or nutrients: the app looks them up. For each food, set match_id to the id of the closest "
            "food in the list below, or \"none\" if nothing fits. Match the main ingredient first (chicken, fish, egg, lentils, "
            "vegetables, rice, bread), then the way it is cooked; the cuisine matters least, so a chicken curry from any cuisine beats a fish "
            "curry from the right one. Match cooked dishes with cooked dishes and raw foods with raw foods. "
            "The dish values already include normal cooking oil, ghee and coconut milk; set extra_fat_g only for fat you can see on "
            "top of that (a pool of ghee, a buttered roti), otherwise 0. Also give ai_per100, your own guess of the food's values per 100 g; "
            "the app uses it only when the food has no match, and labels it as an AI estimate.\n\nFood list (id: name):\n" + food_list_text
        )
        return "\n\n".join(parts), V3_SCHEMA
    raise ValueError(f"unknown prompt version {version}")


VERSIONS = ("v1-current", "v2-reference", "v3-lookup")
