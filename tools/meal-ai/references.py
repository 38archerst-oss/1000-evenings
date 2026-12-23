"""Objects of known size the AI may find in a meal photo and use as a ruler.

Sizes are published standards. "Rough" objects vary between brands and homes,
so they only give a rough scale and lower the confidence.
"""

STANDARD = [  # name, size in mm, what the size measures
    ("bank card, credit card or any card that size (back side up)", "85.6 x 54", "width x height"),
    ("Australian $1 coin", "25", "diameter"),
    ("Australian $2 coin", "20.5", "diameter"),
    ("Australian 50c coin (12-sided)", "31.65", "across the flats"),
    ("Australian 20c coin", "28.5", "diameter"),
    ("Australian 10c coin", "23.6", "diameter"),
    ("Australian 5c coin", "19.4", "diameter"),
    ("375 mL drink can", "66 x 122", "diameter x height"),
    ("AA battery", "14.5 x 50.5", "diameter x length"),
    ("A4 sheet of paper", "210 x 297", "width x height"),
]

ROUGH = ["dinner fork", "teaspoon", "tablespoon", "adult hand", "adult finger", "mobile phone (model unknown)"]


def reference_text(user_refs=None):
    """Prompt text listing the objects the AI should look for.

    user_refs: list of dicts like {"name": "everyday dinner plate", "size_mm": "27", "measures": "diameter"},
    measured by the user once (their plates, bowls, finger).
    """
    lines = ["Something of known size will often be in the photo, placed by the user as a ruler. Look for it first."]
    if user_refs:
        lines.append("Measured by this user:")
        lines += [f"- {r['name']}: {r['size_mm']} mm ({r.get('measures', 'diameter')})" for r in user_refs]
    lines.append("Standard sizes:")
    lines += [f"- {n}: {s} mm ({m})" for n, s, m in STANDARD]
    lines.append("Rough only (sizes vary): " + ", ".join(ROUGH) + ".")
    lines.append(
        "Name the object you used and the size you assumed. If it matches nothing above, say what it is, give your best "
        "guess of its size and set size_source to \"guess\". If there is no such object, use the plate, bowl and cutlery, "
        "set size_source to \"none\" and lower your confidence. Never reject a photo for having no reference. "
        "If the object is a card, never read or repeat any numbers, names or other details printed on it."
    )
    return "\n".join(lines)
