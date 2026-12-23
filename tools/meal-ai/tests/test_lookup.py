import json, pytest
import build_foods, lookup, prompt
from references import reference_text

FOODS = {
    "butter-chicken": {"id": "butter-chicken", "name": "Butter chicken", "state": "cooked", "kcal": 148.0, "carbs_g": 5.2, "sugar_g": None,
                       "fibre_g": 1.4, "protein_g": 11.7, "fat_g": 9.2, "source": "library", "source_detail": "lib", "rank": 2},
    "pkg:butter-chicken": {"id": "pkg:butter-chicken", "name": "Butter chicken (Australian ready meal or packaged)", "state": "packaged",
                           "kcal": 146.0, "carbs_g": 6.0, "sugar_g": 3.0, "fibre_g": 0.8, "protein_g": 10.0, "fat_g": 9.0,
                           "source": "packaged", "source_detail": "off", "rank": 3},
    "usda:rice-cooked": {"id": "usda:rice-cooked", "name": "Rice cooked", "state": "cooked", "kcal": 130.0, "carbs_g": 28.2, "sugar_g": None,
                         "fibre_g": 0.4, "protein_g": 2.7, "fat_g": 0.3, "source": "usda", "source_detail": "usda", "rank": 4},
}


def item(**kw):
    base = {"name": "", "match_id": "none", "state": "cooked", "grams_low": 0, "grams": 0, "grams_high": 0, "extra_fat_g": 0,
            "ai_per100": {"kcal": 200, "carbs_g": 20, "sugar_g": 2, "fibre_g": 1, "protein_g": 5, "fat_g": 10}}
    base.update(kw)
    return base


# ---------- matching ----------
def test_match_id_wins():
    assert lookup.resolve(item(name="something odd", match_id="usda:rice-cooked"), FOODS)["id"] == "usda:rice-cooked"


def test_bad_match_id_falls_back_to_name():
    assert lookup.resolve(item(name="Butter chicken with gravy", match_id="made-up-id"), FOODS)["id"] == "butter-chicken"


def test_packaged_state_prefers_packaged_row():
    assert lookup.resolve(item(name="butter chicken", state="packaged"), FOODS)["id"] == "pkg:butter-chicken"


def test_cooked_state_prefers_home_recipe():
    assert lookup.resolve(item(name="butter chicken", state="cooked"), FOODS)["id"] == "butter-chicken"


def test_no_match_returns_none():
    assert lookup.resolve(item(name="Pistachio gelato"), FOODS) is None


def test_partial_name_does_not_match():
    # "chicken" alone must not match "Butter chicken"
    assert lookup.resolve(item(name="grilled chicken"), FOODS) is None


# ---------- arithmetic ----------
def test_compute_totals_and_sources():
    est = {"items": [item(name="rice", match_id="usda:rice-cooked", grams=200), item(name="butter chicken", match_id="butter-chicken", grams=150)]}
    out = lookup.compute(est, FOODS)
    assert out["calories_kcal"] == pytest.approx(130 * 2 + 148 * 1.5)
    assert out["carbs_g"] == pytest.approx(28.2 * 2 + 5.2 * 1.5, abs=0.1)
    assert [i["source"] for i in out["items"]] == ["usda", "library"]
    assert out["matched_share"] == 1.0
    assert "sugar_g" in out["incomplete"]  # neither source has sugar


def test_unmatched_uses_ai_values_and_is_labelled():
    out = lookup.compute({"items": [item(name="Pistachio gelato", grams=100)]}, FOODS)
    it = out["items"][0]
    assert it["source"] == "ai" and it["source_label"] == "AI estimate" and it["food_id"] is None
    assert out["calories_kcal"] == 200
    assert out["matched_share"] == 0.0


def test_extra_fat_adds_oil():
    out = lookup.compute({"items": [item(name="rice", match_id="usda:rice-cooked", grams=100, extra_fat_g=10)]}, FOODS)
    assert out["calories_kcal"] == pytest.approx(130 + 88.4)
    assert out["fat_g"] == pytest.approx(0.3 + 10)


def test_bad_numbers_are_safe():
    out = lookup.compute({"items": [item(name="rice", match_id="usda:rice-cooked", grams="lots"), item(name="rice", match_id="usda:rice-cooked", grams=-50)]}, FOODS)
    assert out["calories_kcal"] == 0


def test_empty_answer():
    out = lookup.compute({"items": []}, FOODS)
    assert out["calories_kcal"] == 0 and out["items"] == [] and out["matched_share"] == 0.0


# ---------- food table ----------
def test_ingredient_matching():
    t = build_foods.ingredient_table()
    assert build_foods.match_ingredient("Red lentils (dry)", t) == "red lentils"
    assert build_foods.match_ingredient("Coconut oil", t) == "oil"
    assert build_foods.match_ingredient("Basmati rice", t) == "rice raw"
    assert build_foods.match_ingredient("Dragon fruit", t) is None


def test_user_recipe_per100(tmp_path, monkeypatch):
    t = build_foods.ingredient_table()
    f = tmp_path / "user_recipes.json"
    f.write_text(json.dumps([{"id": "r1", "name": "Parippu", "cookedGrams": 1000,
                              "ingredients": [{"name": "Red lentils", "grams": 200}, {"name": "Coconut oil", "grams": 20}, {"name": "Water", "grams": 700}]}]))
    monkeypatch.setattr(build_foods, "USER_RECIPES", str(f))
    (row,) = build_foods.user_rows(t)
    assert row["kcal"] == pytest.approx((358 * 2 + 884 * 0.2) / 10, abs=0.1)
    assert row["source"] == "user" and row["id"] == "user:r1"


def test_built_table_has_sources():
    foods = lookup.load_foods()
    assert len(foods) > 100
    assert all(r["source"] in ("user", "library", "packaged", "usda") and r["source_detail"] for r in foods.values())
    assert all(r["kcal"] is not None and 0 <= r["kcal"] <= 900 for r in foods.values())


# ---------- prompts ----------
def test_prompts_build_and_v3_has_no_totals():
    for v in prompt.VERSIONS:
        system, schema = prompt.build(v, food_list_text="x: X (cooked)")
        assert system and schema["type"] == "object"
    _, v3 = prompt.build("v3-lookup", food_list_text="x")
    assert "calories_kcal" not in v3["properties"]
    assert "match_id" in v3["properties"]["items"]["items"]["properties"]


def test_reference_text_includes_user_plate_and_card_rule():
    t = reference_text([{"name": "everyday dinner plate", "size_mm": "27", "measures": "diameter"}])
    assert "everyday dinner plate: 27 mm" in t and "85.6 x 54" in t and "never read" in t


def test_wellness_wording():
    for v in prompt.VERSIONS:
        s, _ = prompt.build(v, food_list_text="x")
        assert not any(w in s.lower() for w in ("diagnos", "insulin dose", "medication"))
