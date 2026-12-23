"""Meal-photo accuracy test for 1000 Evenings.

Sends meal photos to Claude with the app's meal schema and compares the estimates
with known answers (a CSV with one row per food item: filename, KCAL, CARB, PROT, TFAT).

Usage:
  python run_test.py --photos DIR --truth CSV --out results.jsonl \
      --model claude-sonnet-5-5 --effort low --limit 100

Reads ANTHROPIC_API_KEY from the environment (load .env.local first). Never prints it.
"""
import argparse, base64, csv, io, json, os, sys, time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed

import anthropic
from PIL import Image

PRICES = {  # USD per million tokens (input, output), Anthropic list prices Nov 2026
    "claude-haiku-5-5": (0.10, 0.50),
    "claude-sonnet-5-5": (2.00, 10.00),
    "claude-opus-5-5": (4.00, 20.00),
}

# The prompt and schema live in tools/meal-ai/prompt.py (version v1-current), shared with compare_variants.py.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "meal-ai"))
from prompt import V1_SCHEMA as SCHEMA, V1_SYSTEM as SYSTEM  # noqa: E402


def load_truth(path):
    meals = defaultdict(lambda: {"kcal": 0.0, "carbs": 0.0, "protein": 0.0, "fat": 0.0, "foods": []})
    with open(path, newline="") as f:
        for r in csv.DictReader(f):
            fn = r["filename"].strip()
            m = meals[fn]
            for key, col in (("kcal", "KCAL"), ("carbs", "CARB"), ("protein", "PROT"), ("fat", "TFAT")):
                try:
                    m[key] += float(r[col] or 0)
                except ValueError:
                    pass
            m["foods"].append(r.get("Food_Description", "").strip())
    return meals


def shrink(path, max_side=1024, quality=80):
    """Same preparation as the app: longest side 1024 px, JPEG quality 0.8."""
    im = Image.open(path).convert("RGB")
    im.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=quality)
    return base64.standard_b64encode(buf.getvalue()).decode()


def estimate(client, model, effort, photo_path):
    t0 = time.time()
    resp = client.messages.create(
        model=model,
        max_tokens=4000,
        system=SYSTEM,
        output_config={"effort": effort, "format": {"type": "json_schema", "schema": SCHEMA}},
        messages=[{
            "role": "user",
            "content": [
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": shrink(photo_path)}},
                {"type": "text", "text": "Estimate the nutrition of this meal."},
            ],
        }],
    )
    secs = time.time() - t0
    if resp.stop_reason == "refusal":
        return {"error": "refusal", "secs": secs, "usage": resp.usage.model_dump()}
    text = next(b.text for b in resp.content if b.type == "text")
    return {"estimate": json.loads(text), "secs": secs, "usage": resp.usage.model_dump()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--photos", required=True)
    ap.add_argument("--truth", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--model", required=True)
    ap.add_argument("--effort", default="low")
    ap.add_argument("--limit", type=int, default=100)
    ap.add_argument("--min-kcal", type=float, default=50.0, help="skip near-zero items like water or black coffee")
    ap.add_argument("--workers", type=int, default=6)
    a = ap.parse_args()

    truth = load_truth(a.truth)
    photos = sorted(p for p in os.listdir(a.photos) if p in truth and truth[p]["kcal"] >= a.min_kcal)[: a.limit]
    client = anthropic.Anthropic(max_retries=5)
    pin, pout = PRICES[a.model]
    done = 0
    with open(a.out, "w") as out, ThreadPoolExecutor(a.workers) as pool:
        futs = {pool.submit(estimate, client, a.model, a.effort, os.path.join(a.photos, p)): p for p in photos}
        for fut in as_completed(futs):
            p = futs[fut]
            try:
                r = fut.result()
            except anthropic.APIStatusError as e:
                r = {"error": f"api {e.status_code}"}
            except anthropic.APIConnectionError:
                r = {"error": "connection"}
            u = r.get("usage") or {}
            cost = (u.get("input_tokens", 0) * pin + u.get("output_tokens", 0) * pout) / 1e6
            row = {"photo": p, "model": a.model, "effort": a.effort, "truth": truth[p], "cost_usd": cost, **r}
            out.write(json.dumps(row) + "\n")
            done += 1
            if done % 10 == 0:
                print(f"{done}/{len(photos)} done", flush=True)
    print(f"finished {done} photos -> {a.out}")


if __name__ == "__main__":
    sys.exit(main())
