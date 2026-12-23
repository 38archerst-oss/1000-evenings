"""Compare meal-photo prompt versions on the same photos.

Versions (tools/meal-ai/prompt.py): v1-current, v2-reference, v3-lookup.
The scale weights are the right answers. They are never sent to the AI: it only gets the photos,
the food list (v3) and the user's measured plates (v2, v3).

Two kinds of input:
  FoodBD:   --foodbd-photos DIR --foodbd-truth CSV      (known nutrients, no grams)
  Weighed:  --meals meals.json --meal-photos DIR       (the Weighed Meals Log export: grams per dish;
                                                         photos saved as <asset id>.jpg)

Usage:
  python compare_variants.py --foodbd-photos data/foodbd/sample100 --foodbd-truth data/foodbd/truth100.csv \
      --variants v3-lookup --reuse v1-current=results/foodbd-sonnet-low.jsonl --out results/compare-foodbd
  python compare_variants.py --meals ../meal-ai/data/meals.json --meal-photos ../meal-ai/data/photos \
      --refs ../meal-ai/data/references.json --out results/compare-weighed

Reads ANTHROPIC_API_KEY from the environment (load .env.local first). Never prints it.
"""
import argparse, base64, io, json, os, statistics as st, sys, time
from concurrent.futures import ThreadPoolExecutor, as_completed

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "meal-ai"))
import lookup, prompt  # noqa: E402
from run_test import PRICES, load_truth  # noqa: E402

TARGET_WITHIN = 25  # per cent of true calories
TARGET_SHARE = 70   # per cent of meals


def jpeg_b64(path, max_side=1024, quality=80):
    from PIL import Image
    im = Image.open(path).convert("RGB")
    im.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality)
    return base64.standard_b64encode(buf.getvalue()).decode()


def ask(client, model, effort, version, photo_paths, foods_text, refs):
    system, schema = prompt.build(version, food_list_text=foods_text, user_refs=refs, two_photos=len(photo_paths) > 1)
    content = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpeg_b64(p)}} for p in photo_paths]
    content.append({"type": "text", "text": "Estimate this meal."})
    t0 = time.time()
    resp = client.messages.create(model=model, max_tokens=6000,
                                  system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],  # the food list repeats on every call
                                  output_config={"effort": effort, "format": {"type": "json_schema", "schema": schema}},
                                  messages=[{"role": "user", "content": content}])
    if resp.stop_reason == "refusal":
        return {"error": "refusal", "usage": resp.usage.model_dump()}
    text = next(b.text for b in resp.content if b.type == "text")
    return {"estimate": json.loads(text), "secs": round(time.time() - t0, 1), "usage": resp.usage.model_dump()}


def totals_for(version, estimate, foods):
    if version == "v3-lookup":
        return lookup.compute(estimate, foods)
    return estimate


def weighed_truth(meal, foods):
    """Right answers for a logged meal: grams from the scale, nutrients from the matching reference values."""
    grams = sum(i["grams"] for i in meal["items"])
    kcal, complete = 0.0, True
    for i in meal["items"]:
        row = foods.get("user:" + i["recipeId"]) if i.get("kind") == "recipe" else None
        row = row or lookup.resolve({"name": i.get("name", ""), "state": "cooked"}, foods)
        if row and row["kcal"] is not None:
            kcal += row["kcal"] * i["grams"] / 100
        else:
            complete = False
    return {"grams": grams, "kcal": kcal if complete else None}


def load_cases(a):
    cases = []
    if a.foodbd_photos:
        truth = load_truth(a.foodbd_truth)
        for p in sorted(os.listdir(a.foodbd_photos)):
            if p in truth and truth[p]["kcal"] >= 50:
                cases.append({"id": p, "photos": [os.path.join(a.foodbd_photos, p)], "truth": {"kcal": truth[p]["kcal"], "grams": None}})
    if a.meals:
        foods = lookup.load_foods()
        for m in json.load(open(a.meals)):
            d = m.get("data", m)
            if d.get("complete") is False or not d.get("items"):
                continue
            ph = [os.path.join(a.meal_photos, d["photos"][k] + ".jpg") for k in ("top", "angle") if d.get("photos", {}).get(k)]
            ph = [p for p in ph if os.path.exists(p)]
            if ph:
                cases.append({"id": m.get("id", d.get("createdAt")), "photos": ph, "truth": weighed_truth(d, foods),
                              "has_reference_photo": bool(d.get("referencePhoto"))})
    return cases[: a.limit]


def pct(e, t):
    return (e - t) / t * 100 if t else None


def summarise(version, rows):
    ok = [r for r in rows if "totals" in r]
    kc = [pct(r["totals"]["calories_kcal"], r["truth"]["kcal"]) for r in ok if r["truth"]["kcal"]]
    gr = [abs(sum(i["grams"] for i in r["estimate"]["items"]) - r["truth"]["grams"]) for r in ok if r["truth"].get("grams")]
    grp = [pct(sum(i["grams"] for i in r["estimate"]["items"]), r["truth"]["grams"]) for r in ok if r["truth"].get("grams")]
    s = {"version": version, "meals": len(rows), "errors": len(rows) - len(ok)}
    if kc:
        s.update({"kcal_within_25%_share": round(sum(abs(x) <= TARGET_WITHIN for x in kc) / len(kc) * 100, 1),
                  "kcal_median_abs_err_%": round(st.median(abs(x) for x in kc), 1), "kcal_median_bias_%": round(st.median(kc), 1)})
    if gr:
        s.update({"grams_mean_abs_err": round(st.mean(gr), 1), "grams_median_bias_%": round(st.median(grp), 1)})
    refs = [r["estimate"].get("reference", {}) for r in ok if "reference" in r["estimate"]]
    if refs:
        s["reference_found_%"] = round(sum(1 for x in refs if x.get("found")) / len(refs) * 100, 1)
    m3 = [r["totals"].get("matched_share") for r in ok if "matched_share" in r["totals"]]
    if m3:
        s["foods_matched_%"] = round(st.mean(m3) * 100, 1)
    s["cost_usd"] = round(sum(r.get("cost_usd", 0) for r in rows), 3)
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--foodbd-photos"); ap.add_argument("--foodbd-truth")
    ap.add_argument("--meals"); ap.add_argument("--meal-photos")
    ap.add_argument("--refs", help="JSON list of the user's measured objects, e.g. plates")
    ap.add_argument("--variants", default=",".join(prompt.VERSIONS))
    ap.add_argument("--reuse", action="append", default=[], help="version=results.jsonl from an earlier run (no new API calls)")
    ap.add_argument("--model", default="claude-sonnet-5-5"); ap.add_argument("--effort", default="low")
    ap.add_argument("--limit", type=int, default=1000); ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    foods = lookup.load_foods()
    foods_text = lookup.food_list_text(foods)
    refs = json.load(open(a.refs)) if a.refs else None
    cases = load_cases(a)
    print(f"{len(cases)} meals")
    summaries = []

    for spec in a.reuse:  # earlier results, same photos
        version, path = spec.split("=", 1)
        ids = {c["id"] for c in cases}
        rows = []
        for l in open(path):
            r = json.loads(l)
            if r.get("photo") in ids:
                row = {"id": r["photo"], "truth": {"kcal": r["truth"]["kcal"], "grams": None}, "cost_usd": r.get("cost_usd", 0)}
                if "estimate" in r:
                    row.update(estimate=r["estimate"], totals=r["estimate"])
                rows.append(row)
        summaries.append(summarise(version, rows))

    if any(v not in prompt.VERSIONS for v in a.variants.split(",")):
        sys.exit(f"unknown version in {a.variants}")
    import anthropic
    client = anthropic.Anthropic(max_retries=5)
    pin, pout = PRICES[a.model]
    for version in [v for v in a.variants.split(",") if v and v not in {s.split("=")[0] for s in a.reuse}]:
        rows = []
        with ThreadPoolExecutor(a.workers) as pool:
            futs = {pool.submit(ask, client, a.model, a.effort, version, c["photos"], foods_text, refs): c for c in cases}
            for fut in as_completed(futs):
                c = futs[fut]
                try:
                    r = fut.result()
                except Exception as e:  # keep going; the error is counted in the summary
                    r = {"error": type(e).__name__}
                u = r.get("usage") or {}
                cost = (u.get("input_tokens", 0) * pin + u.get("output_tokens", 0) * pout + (u.get("cache_creation_input_tokens") or 0) * pin * 1.25
                        + (u.get("cache_read_input_tokens") or 0) * pin * 0.1) / 1e6
                row = {"id": c["id"], "truth": c["truth"], "cost_usd": cost, **r}
                if "estimate" in r:
                    row["totals"] = totals_for(version, r["estimate"], foods)
                rows.append(row)
        with open(os.path.join(a.out, version + ".jsonl"), "w") as f:
            f.writelines(json.dumps(r) + "\n" for r in rows)
        summaries.append(summarise(version, rows))
        print(json.dumps(summaries[-1]))

    with open(os.path.join(a.out, "summary.json"), "w") as f:
        json.dump(summaries, f, indent=1)
    print(f"\nTarget: {TARGET_SHARE}% of meals within {TARGET_WITHIN}% of true calories")
    for s in summaries:
        print(f"{s['version']:14} within25={s.get('kcal_within_25%_share', '-')}%  kcal_med_err={s.get('kcal_median_abs_err_%', '-')}%  "
              f"bias={s.get('kcal_median_bias_%', '-')}%  grams_err={s.get('grams_mean_abs_err', '-')}  matched={s.get('foods_matched_%', '-')}%  cost=${s['cost_usd']}")


if __name__ == "__main__":
    main()
