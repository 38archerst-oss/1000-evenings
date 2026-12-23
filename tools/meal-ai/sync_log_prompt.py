"""Copy the v2-reference prompt pieces into the Weighed Meals Log page, so the page and prompt.py never drift.

The page adds the user's measured plates at run time. Run after changing prompt.py or references.py:
  python3 sync_log_prompt.py
"""
import json, os, re
import prompt
from references import ROUGH, STANDARD, reference_text

PAGE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "weighed-meals", "index.html")
tail_ref = reference_text(None).split("\n")[-1]
pieces = {
    "version": "v2-reference",
    "base": prompt.BASE,
    "twoPhotos": prompt.TWO_PHOTOS,
    "refHead": reference_text(None).split("\n")[0],
    "standard": [f"- {n}: {s} mm ({m})" for n, s, m in STANDARD],
    "rough": "Rough only (sizes vary): " + ", ".join(ROUGH) + ".",
    "refTail": tail_ref,
    "range": "For each food give your best estimate in grams and a low-to-high range: a ruler gives width, not depth or weight, so the range should be honest.",
    "totals": "Remember cooking oil, ghee and coconut milk in curries. Estimate the totals for the whole plate.",
    "shape": 'Reply with JSON only, in this shape: {"reference":{"found":true,"object":"string","size_mm":"string","size_source":"standard|user|guess|none"},'
             '"items":[{"name":"string","grams_low":0,"grams":0,"grams_high":0}],"calories_kcal":0,"carbs_g":0,"sugar_g":0,"fibre_g":0,'
             '"protein_g":0,"fat_g":0,"confidence":"low|medium|high"}',
}
# Check the pieces rebuild exactly what prompt.py sends (without user plates)
system, _ = prompt.build("v2-reference")
rebuilt = "\n\n".join([pieces["base"], pieces["twoPhotos"],
                       "\n".join([pieces["refHead"], "Standard sizes:", *pieces["standard"], pieces["rough"], pieces["refTail"]]),
                       pieces["range"], pieces["totals"]])
assert rebuilt == system, "page pieces no longer match prompt.py"
js = "const PROMPT_V2 = " + json.dumps(pieces, ensure_ascii=False) + ";"
s = open(PAGE).read()
s, n = re.subn(r"// PROMPT_V2:START\n.*?\n  // PROMPT_V2:END", lambda m: "// PROMPT_V2:START\n  " + js + "\n  // PROMPT_V2:END", s, flags=re.S)
assert n == 1, "markers not found in the page"
open(PAGE, "w").write(s)
print("synced v2-reference prompt into", PAGE)
