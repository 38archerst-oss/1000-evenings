"""Score run_test.py results against known answers. Usage: python score.py results1.jsonl [results2.jsonl ...]"""
import json, statistics as st, sys


def pct(est, tru):
    return (est - tru) / tru * 100 if tru else None


def score(path):
    rows = [json.loads(l) for l in open(path)]
    ok = [r for r in rows if "estimate" in r]
    n, errs = len(ok), len(rows) - len(ok)
    e = lambda r, k: r["estimate"][k]
    t = lambda r, k: r["truth"][k]
    kcal_ape = [abs(pct(e(r, "calories_kcal"), t(r, "kcal"))) for r in ok]
    kcal_bias = [pct(e(r, "calories_kcal"), t(r, "kcal")) for r in ok]
    carb_err = [e(r, "carbs_g") - t(r, "carbs") for r in ok]
    prot_err = [e(r, "protein_g") - t(r, "protein") for r in ok]
    fat_err = [e(r, "fat_g") - t(r, "fat") for r in ok]
    within = lambda xs, lim: sum(1 for x in xs if abs(x) <= lim) / len(xs) * 100

    # Portion size: thirds by true calories
    srt = sorted(ok, key=lambda r: t(r, "kcal"))
    thirds = [srt[: n // 3], srt[n // 3: 2 * n // 3], srt[2 * n // 3:]]
    third_bias = [st.median(pct(e(r, "calories_kcal"), t(r, "kcal")) for r in g) for g in thirds]

    # Calibration: ratio learned on even rows, applied to odd rows (honest hold-out)
    train, test = ok[0::2], ok[1::2]
    ratio = st.median(t(r, "kcal") / e(r, "calories_kcal") for r in train if e(r, "calories_kcal") > 0)
    cal_ape = [abs(pct(e(r, "calories_kcal") * ratio, t(r, "kcal"))) for r in test]
    raw_test_ape = [abs(pct(e(r, "calories_kcal"), t(r, "kcal"))) for r in test]

    cost = sum(r.get("cost_usd", 0) for r in rows) / len(rows)
    secs = st.median(r["secs"] for r in ok)
    r0 = ok[0]
    return {
        "config": f"{r0['model']} ({r0['effort']})",
        "photos": n, "errors": errs,
        "kcal_median_abs_err_%": round(st.median(kcal_ape), 1),
        "kcal_mean_abs_err_%": round(st.mean(kcal_ape), 1),
        "kcal_within_25%": round(within(kcal_bias, 25), 1),
        "kcal_median_bias_%": round(st.median(kcal_bias), 1),
        "bias_small/medium/large_%": [round(x, 1) for x in third_bias],
        "carbs_mean_abs_err_g": round(st.mean(abs(x) for x in carb_err), 1),
        "carbs_within_10g_%": round(within(carb_err, 10), 1),
        "carbs_within_15g_%": round(within(carb_err, 15), 1),
        "protein_median_bias_g": round(st.median(prot_err), 1),
        "fat_mean_abs_err_g": round(st.mean(abs(x) for x in fat_err), 1),
        "calibration_ratio": round(ratio, 3),
        "holdout_kcal_within_25%_raw": round(within([pct(e(r, 'calories_kcal'), t(r, 'kcal')) for r in test], 25), 1),
        "holdout_kcal_within_25%_calibrated": round(within(cal_ape, 25), 1),
        "holdout_kcal_median_abs_err_%_raw/cal": [round(st.median(raw_test_ape), 1), round(st.median(cal_ape), 1)],
        "cost_per_photo_usd": round(cost, 5),
        "median_seconds": round(secs, 1),
    }


if __name__ == "__main__":
    out = [score(p) for p in sys.argv[1:]]
    print(json.dumps(out, indent=1))
