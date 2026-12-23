"""Measure the glucose response to every logged meal in the open CGM datasets.

Datasets (raw files in tools/cgm/data/, git-ignored; licences allow commercial use with credit):
  BIG IDEAs Lab Glycemic Variability and Wearable Device Data, v1.1.2 (PhysioNet, ODC-By 1.0)
      16 adults with normal-high or pre-diabetes HbA1c, Dexcom G6 (5 min), free-living food logs with nutrients.
  Hall et al. 2018, "Glucotypes reveal new patterns of glucose dysregulation", PLoS Biology (CC BY 4.0)
      Standardised breakfasts (cornflakes and milk, peanut butter sandwich, protein bar), each eaten twice, Dexcom G4.

For each meal: starting level (median of the 30 min before), rise (peak minus start, mmol/L),
time to peak, time back to within 0.5 mmol/L of the start, and area above the start over 2 h.
Writes tools/cgm/derived/meal_responses.csv and prints a summary.
Run: python3 analyse_meals.py
"""
import csv, gzip, os, statistics as st
from collections import defaultdict
from datetime import datetime, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
OUT_DIR = os.path.join(HERE, "derived")
MMOL = 18.0  # mg/dL per mmol/L
COLS = ["dataset", "person", "hba1c", "group", "meal_time", "meal", "kcal", "carbs_g", "fibre_g", "sugar_g", "protein_g", "fat_g",
        "start_mmol", "peak_mmol", "rise_mmol", "minutes_to_peak", "minutes_to_return", "area_2h_mmol_min", "next_meal_within_2h", "readings_3h"]


def group_of(a1c):
    if a1c is None:
        return "unknown"
    return "normal" if a1c < 5.7 else "pre-diabetes" if a1c <= 6.4 else "type 2"


def response(series, t0, step_min=5):
    """series: sorted list of (datetime, mg/dL). Returns the response metrics for a meal starting at t0, or None."""
    before = [g for t, g in series if t0 - timedelta(minutes=30) <= t <= t0]
    after = [(t, g) for t, g in series if t0 < t <= t0 + timedelta(minutes=180)]
    if len(before) < 3 or len(after) < 0.7 * 180 / step_min:  # need most of the 3 hours
        return None
    start = st.median(before)
    tp, gp = max(after, key=lambda x: x[1])
    ret = None
    for t, g in after:
        if t > tp and g <= start + 0.5 * MMOL:
            ret = (t - t0).total_seconds() / 60
            break
    area, prev = 0.0, (t0, start)
    for t, g in [x for x in after if x[0] <= t0 + timedelta(minutes=120)]:
        dt = (t - prev[0]).total_seconds() / 60
        area += dt * (max(0, g - start) + max(0, prev[1] - start)) / 2
        prev = (t, g)
    return {"start_mmol": round(start / MMOL, 2), "peak_mmol": round(gp / MMOL, 2), "rise_mmol": round((gp - start) / MMOL, 2),
            "minutes_to_peak": round((tp - t0).total_seconds() / 60), "minutes_to_return": round(ret) if ret else "",
            "area_2h_mmol_min": round(area / MMOL, 1), "readings_3h": len(after)}


def f(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


NO_HEADER = ["date", "time", "time_begin", "logged_food", "amount", "unit", "searched_food", "calorie", "total_carb", "sugar", "protein"]  # participant 003


def read_food_log(path):
    """Food logs differ between participants: some have no header row (003, no fibre or fat), some use US dates."""
    rows = list(csv.reader(open(path, encoding="utf-8-sig", errors="replace")))
    if not rows:
        return []
    if rows[0][0].strip().lower() == "date":
        head = [h.strip() for h in rows[0]]
        body = rows[1:]
    else:
        head, body = NO_HEADER, rows
    return [dict(zip(head, r)) for r in body if len(r) == len(head)]


def parse_time(s):
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%m/%d/%Y %H:%M", "%m/%d/%Y %H:%M:%S"):
        try:
            return datetime.strptime(s, fmt)
        except ValueError:
            pass
    return None


def big_ideas():
    d = os.path.join(DATA, "bigideas")
    a1c = {}
    for r in csv.DictReader(open(os.path.join(d, "Demographics.csv"), encoding="utf-8-sig")):
        a1c[int(r["ID"])] = float(r["HbA1c"])
    rows = []
    for pid in range(1, 17):
        n = f"{pid:03d}"
        series = []
        for r in csv.DictReader(open(os.path.join(d, f"Dexcom_{n}.csv"), encoding="utf-8-sig")):
            if r["Event Type"] != "EGV":
                continue
            v = r["Glucose Value (mg/dL)"]
            g = 40.0 if v == "Low" else 400.0 if v == "High" else f(v)
            if g:
                series.append((datetime.fromisoformat(r["Timestamp (YYYY-MM-DDThh:mm:ss)"]), g))
        series.sort()
        # food items logged at the same time (within 15 min of the first) form one meal
        items = []
        for r in read_food_log(os.path.join(d, f"Food_Log_{n}.csv")):
            t = parse_time((r.get("time_begin") or "").strip())
            if t:
                items.append((t, r))
        items.sort(key=lambda x: x[0])
        meals = []
        for t, r in items:
            if meals and (t - meals[-1]["t"]).total_seconds() <= 15 * 60:
                meals[-1]["items"].append(r)
            else:
                meals.append({"t": t, "items": [r]})
        for i, m in enumerate(meals):
            nxt = meals[i + 1]["t"] if i + 1 < len(meals) else None
            res = response(series, m["t"])
            if not res:
                continue
            tot = lambda k: round(sum(f(x.get(k)) for x in m["items"]), 1)
            rows.append({"dataset": "BIG IDEAs (PhysioNet, ODC-By)", "person": f"bi-{n}", "hba1c": a1c.get(pid), "group": group_of(a1c.get(pid)),
                         "meal_time": m["t"].isoformat(sep=" "), "meal": "; ".join(x["logged_food"] for x in m["items"])[:200],
                         "kcal": tot("calorie"), "carbs_g": tot("total_carb"), "fibre_g": tot("dietary_fiber"), "sugar_g": tot("sugar"),
                         "protein_g": tot("protein"), "fat_g": tot("total_fat"),
                         "next_meal_within_2h": bool(nxt and (nxt - m["t"]).total_seconds() < 7200), **res})
    return rows


HALL_MEALS = {"CF": "Cornflakes with milk (standard breakfast)", "PB": "Peanut butter sandwich (standard breakfast)", "Bar": "Protein bar (standard breakfast)"}


def hall():
    d = os.path.join(DATA, "hall2018")
    curves = defaultdict(list)
    for r in csv.DictReader(open(os.path.join(d, "s015.tsv")), delimiter="\t"):
        curves[(r["userID"], r["Meal"])].append((datetime.fromisoformat(r["time"]), f(r["GlucoseValue"])))
    rows = []
    for (uid, meal), pts in curves.items():
        pts.sort()
        t0 = pts[0][0]
        # the curves start at the meal; use the first reading as the starting level
        series = [(t0 - timedelta(minutes=10), pts[0][1]), (t0 - timedelta(minutes=5), pts[0][1])] + pts
        res = response(series, t0)
        if not res:
            continue
        rows.append({"dataset": "Hall 2018 (PLoS Biology, CC BY)", "person": "hall-" + uid, "hba1c": "", "group": "mixed (healthy and pre-diabetes)",
                     "meal_time": t0.isoformat(sep=" "), "meal": HALL_MEALS[meal.split()[0]], "kcal": "", "carbs_g": "", "fibre_g": "",
                     "sugar_g": "", "protein_g": "", "fat_g": "", "next_meal_within_2h": False, **res})
    return rows


def shah():
    """Meal responses from the Shah 2019 diaries: meal times only, no contents. Adults only."""
    import shah_data
    ppl, gl, eat = shah_data.people(), shah_data.glucose(), shah_data.eating_times()
    rows = []
    for pid, events in eat.items():
        info, series = ppl.get(pid), gl.get(pid)
        if not info or not series or info["age"] < 18:
            continue
        for i, (t, kind) in enumerate(events):
            if i and (t - events[i - 1][0]).total_seconds() < 7200:
                continue  # something else eaten in the 2 h before: starting level not clean
            nxt = events[i + 1][0] if i + 1 < len(events) else None
            res = response(series, t)
            if res:
                rows.append({"dataset": "Shah 2019 (JAEB, attribution)", "person": f"shah-{pid}", "hba1c": info["hba1c"] or "",
                             "group": "healthy adult", "meal_time": t.isoformat(sep=" "), "meal": kind, "kcal": "", "carbs_g": "",
                             "fibre_g": "", "sugar_g": "", "protein_g": "", "fat_g": "",
                             "next_meal_within_2h": bool(nxt and (nxt - t).total_seconds() < 7200), **res})
    return rows


def corr(xs, ys):
    mx, my = st.mean(xs), st.mean(ys)
    sx = sum((x - mx) ** 2 for x in xs) ** 0.5
    sy = sum((y - my) ** 2 for y in ys) ** 0.5
    return sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sx * sy) if sx and sy else 0


def main():
    rows = big_ideas() + hall() + shah()
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(os.path.join(OUT_DIR, "meal_responses.csv"), "w", newline="") as fh:
        w = csv.DictWriter(fh, COLS)
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} meals with a full 3 hours of glucose")

    bi = [r for r in rows if r["dataset"].startswith("BIG") and not r["next_meal_within_2h"] and r["kcal"] >= 100]
    print(f"\nBIG IDEAs: {len(bi)} clean meals (100+ kcal, no other meal within 2 h) from {len({r['person'] for r in bi})} people")
    for g in ("normal", "pre-diabetes"):
        gg = [r for r in bi if r["group"] == g]
        if gg:
            print(f"  {g:13} n={len(gg):3}  median rise {st.median(r['rise_mmol'] for r in gg):.1f} mmol/L, "
                  f"peak at {st.median(r['minutes_to_peak'] for r in gg):.0f} min, median carbs {st.median(r['carbs_g'] for r in gg):.0f} g")
    print("  correlation with rise:", ", ".join(f"{k} {corr([r[k] for r in bi], [r['rise_mmol'] for r in bi]):+.2f}"
                                             for k in ("carbs_g", "sugar_g", "fibre_g", "protein_g", "fat_g", "kcal")))
    net = [r["carbs_g"] - r["fibre_g"] for r in bi]
    print(f"  net carbs (carbs minus fibre) {corr(net, [r['rise_mmol'] for r in bi]):+.2f}")
    bands = [(0, 15), (15, 30), (30, 50), (50, 80), (80, 1000)]
    for lo, hi in bands:
        b = [r for r in bi if lo <= r["carbs_g"] < hi]
        if b:
            print(f"  carbs {lo:>3}-{hi if hi < 1000 else '+':<4} g: n={len(b):3}  median rise {st.median(r['rise_mmol'] for r in b):.1f}  "
                  f"(middle half {sorted(r['rise_mmol'] for r in b)[len(b)//4]:.1f} to {sorted(r['rise_mmol'] for r in b)[3*len(b)//4]:.1f})")
    # does adding protein/fat/fibre to a carb meal soften the rise?
    mid = [r for r in bi if 30 <= r["carbs_g"] < 80]
    if mid:
        ratio = lambda r: (r["protein_g"] + r["fat_g"] + r["fibre_g"]) / r["carbs_g"]
        lo_half = sorted(mid, key=ratio)[: len(mid) // 2]
        hi_half = sorted(mid, key=ratio)[len(mid) // 2:]
        print(f"  30-80 g carb meals: less protein/fat/fibre per carb -> median rise {st.median(r['rise_mmol'] for r in lo_half):.1f}; "
              f"more -> {st.median(r['rise_mmol'] for r in hi_half):.1f} (n={len(mid)})")

    ha = [r for r in rows if r["dataset"].startswith("Hall")]
    print(f"\nHall 2018: {len(ha)} standard breakfasts from {len({r['person'] for r in ha})} people")
    for m in HALL_MEALS.values():
        mm = [r for r in ha if r["meal"] == m]
        if mm:
            print(f"  {m[:28]:28} n={len(mm):2}  median rise {st.median(r['rise_mmol'] for r in mm):.1f} mmol/L "
                  f"(range {min(r['rise_mmol'] for r in mm):.1f}-{max(r['rise_mmol'] for r in mm):.1f}), peak at {st.median(r['minutes_to_peak'] for r in mm):.0f} min")
    # same person, same meal, two days: how repeatable?
    pairs = defaultdict(list)
    for r in ha:
        pairs[(r["person"], r["meal"])].append(r["rise_mmol"])
    diffs = [abs(v[0] - v[1]) for v in pairs.values() if len(v) == 2]
    if diffs:
        print(f"  same person, same breakfast on two days: median difference {st.median(diffs):.1f} mmol/L (n={len(diffs)} pairs)")
    per_person = defaultdict(list)
    for r in ha:
        per_person[r["person"]].append(r["rise_mmol"])
    means = [st.mean(v) for v in per_person.values() if len(v) >= 4]
    if means:
        print(f"  between people: average rise ranges from {min(means):.1f} to {max(means):.1f} mmol/L across {len(means)} people")


if __name__ == "__main__":
    main()


def shah_summary(rows):
    sh = [r for r in rows if r["dataset"].startswith("Shah") and not r["next_meal_within_2h"]]
    print(f"\nShah 2019: {len(sh)} clean meals (nothing eaten 2 h before or after) from {len({r['person'] for r in sh})} healthy adults")
    for kind in ("breakfast", "lunch", "dinner", "snack"):
        k = [r for r in sh if r["meal"] == kind]
        if k:
            rs = sorted(r["rise_mmol"] for r in k)
            print(f"  {kind:9} n={len(k):4}  median rise {st.median(rs):.1f} mmol/L (middle half {rs[len(rs)//4]:.1f}-{rs[3*len(rs)//4]:.1f}), "
                  f"peak at {st.median(r['minutes_to_peak'] for r in k):.0f} min, peak level {st.median(r['peak_mmol'] for r in k):.1f}, "
                  f"over 7.8 in {sum(r['peak_mmol'] > 7.8 for r in k) / len(k) * 100:.0f}%")


def prediction_check(rows):
    """How well can a meal's rise be predicted? Each meal is predicted from the other meals only (leave one out)."""
    bi = [r for r in rows if r["dataset"].startswith("BIG") and not r["next_meal_within_2h"] and r["kcal"] >= 100]
    bands = [(0, 15), (15, 30), (30, 50), (50, 80), (80, 10000)]
    band = lambda c: next(i for i, (lo, hi) in enumerate(bands) if lo <= c < hi)
    err = {"same guess for everyone": [], "carbs only": [], "carbs + this person's history": []}
    overall = st.median(r["rise_mmol"] for r in bi)
    for i, r in enumerate(bi):
        others = bi[:i] + bi[i + 1:]
        err["same guess for everyone"].append(abs(r["rise_mmol"] - st.median(o["rise_mmol"] for o in others)))
        same_band = [o["rise_mmol"] for o in others if band(o["carbs_g"]) == band(r["carbs_g"])]
        pop = st.median(same_band)
        err["carbs only"].append(abs(r["rise_mmol"] - pop))
        mine = [o for o in others if o["person"] == r["person"]]
        if len(mine) >= 5:
            # this person's typical rise relative to everyone's, applied to the carb-band median
            ratio = st.median(o["rise_mmol"] for o in mine) / overall
            err["carbs + this person's history"].append(abs(r["rise_mmol"] - pop * ratio))
        else:
            err["carbs + this person's history"].append(abs(r["rise_mmol"] - pop))
    print("\nPredicting each meal's rise from the others (mean error, mmol/L):")
    for k, v in err.items():
        print(f"  {k:32} {st.mean(v):.2f}  (within 1 mmol/L: {sum(e <= 1 for e in v) / len(v) * 100:.0f}%)")


if __name__ == "__main__":
    prediction_check(big_ideas())
    shah_summary(shah())
