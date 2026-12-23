"""What all-day glucose looks like in people without diagnosed diabetes, from open CGM data.

Datasets (raw files in tools/cgm/data/, git-ignored):
  Colas et al. 2019, PLoS ONE 14(12): e0225817, supporting file S1 (CC BY 4.0)
      208 adults at risk but without diabetes at the start, about 2 days of Medtronic iPro CGM each; 17 later developed type 2.
  BIG IDEAs Lab, PhysioNet v1.1.2 (ODC-By 1.0): 16 adults, about 10 days of Dexcom G6 each, HbA1c 5.3-6.4.
  Shah et al. 2019, JAEB public dataset 559 (use allowed with attribution; see shah_data.py): healthy children and adults,
      about 10 days of Dexcom G6 each.

Per person: average, spread (SD and CV), share of time at 3.9-7.8, above 7.8, above 10 and below 3.9 mmol/L.
Writes tools/cgm/derived/daily_profiles.csv and prints a summary by HbA1c group.
Run: python3 analyse_daily.py
"""
import csv, glob, os, re, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")
OUT = os.path.join(HERE, "derived", "daily_profiles.csv")
MMOL = 18.0
COLS = ["dataset", "person", "age", "bmi", "hba1c", "group", "later_type2", "days", "mean_mmol", "sd_mmol", "cv_pct",
        "pct_3.9_7.8", "pct_above_7.8", "pct_above_10", "pct_below_3.9", "p95_mmol"]


def group_of(a1c):
    return "normal (HbA1c <5.7)" if a1c < 5.7 else "pre-diabetes range (5.7-6.4)" if a1c <= 6.4 else "diabetes range (6.5+)"


def profile(values_mgdl, step_min):
    v = [x / MMOL for x in values_mgdl if x > 0]
    if len(v) < 200:
        return None
    pct = lambda cond: round(sum(1 for x in v if cond(x)) / len(v) * 100, 1)
    sd = st.pstdev(v)
    return {"days": round(len(v) * step_min / 1440, 1), "mean_mmol": round(st.mean(v), 2), "sd_mmol": round(sd, 2),
            "cv_pct": round(sd / st.mean(v) * 100, 1), "pct_3.9_7.8": pct(lambda x: 3.9 <= x <= 7.8),
            "pct_above_7.8": pct(lambda x: x > 7.8), "pct_above_10": pct(lambda x: x > 10), "pct_below_3.9": pct(lambda x: x < 3.9),
            "p95_mmol": round(sorted(v)[int(0.95 * len(v))], 2)}


def colas():
    d = os.path.join(DATA, "colas2019", "x", "S1")
    lines = open(os.path.join(d, "clinical_data.txt")).read().strip().split("\n")[1:]
    rows = []
    for idx, line in enumerate(lines, start=1):  # row labels skip 79; the readme says files follow row order
        parts = line.split()
        sex, age, bmi, gly, a1c, fu, t2 = parts[1:8]
        vals = []
        with open(os.path.join(d, f"case  {idx}.csv")) as fh:
            for r in list(csv.reader(fh))[1:]:
                try:
                    vals.append(float(r[2]))
                except (ValueError, IndexError):
                    pass
        p = profile(vals, 5)
        if p and a1c != "NA":
            rows.append({"dataset": "Colas 2019 (PLoS ONE, CC BY)", "person": f"colas-{idx}", "age": age, "bmi": bmi, "hba1c": float(a1c),
                         "group": group_of(float(a1c)), "later_type2": t2 == "TRUE", **p})
    return rows


def big_ideas():
    d = os.path.join(DATA, "bigideas")
    a1c = {int(r["ID"]): float(r["HbA1c"]) for r in csv.DictReader(open(os.path.join(d, "Demographics.csv"), encoding="utf-8-sig"))}
    rows = []
    for path in sorted(glob.glob(os.path.join(d, "Dexcom_*.csv"))):
        pid = int(re.search(r"(\d{3})", os.path.basename(path)).group(1))
        vals = []
        for r in csv.DictReader(open(path, encoding="utf-8-sig")):
            if r["Event Type"] == "EGV":
                v = r["Glucose Value (mg/dL)"]
                vals.append(40.0 if v == "Low" else 400.0 if v == "High" else float(v or 0))
        p = profile(vals, 5)
        if p:
            rows.append({"dataset": "BIG IDEAs (PhysioNet, ODC-By)", "person": f"bi-{pid:03d}", "age": "", "bmi": "", "hba1c": a1c[pid],
                         "group": group_of(a1c[pid]), "later_type2": "", **p})
    return rows


def shah():
    import shah_data
    ppl, gl = shah_data.people(), shah_data.glucose()
    rows = []
    for pid, series in gl.items():
        info = ppl.get(pid)
        if not info or info["hba1c"] is None:
            continue
        p = profile([g for _, g in series], 5)
        if p:
            rows.append({"dataset": "Shah 2019 (JAEB, attribution)", "person": f"shah-{pid}", "age": info["age"], "bmi": "", "hba1c": info["hba1c"],
                         "group": group_of(info["hba1c"]), "later_type2": "", **p})
    return rows


def summary(rows, label):
    print(f"\n{label}: {len(rows)} people")
    for g in ("normal (HbA1c <5.7)", "pre-diabetes range (5.7-6.4)", "diabetes range (6.5+)"):
        gg = [r for r in rows if r["group"] == g]
        if not gg:
            continue
        med = lambda k: st.median(r[k] for r in gg)
        print(f"  {g:30} n={len(gg):3}  average {med('mean_mmol'):.1f} mmol/L, time 3.9-7.8 {med('pct_3.9_7.8'):.0f}%, "
              f"above 7.8 {med('pct_above_7.8'):.1f}%, above 10 {med('pct_above_10'):.1f}%, below 3.9 {med('pct_below_3.9'):.1f}%, CV {med('cv_pct'):.0f}%")


def main():
    c, b, sh = colas(), big_ideas(), shah()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", newline="") as fh:
        w = csv.DictWriter(fh, COLS)
        w.writeheader()
        w.writerows(c + b + sh)
    summary(c, "Colas 2019 (about 2 days each)")
    yes = [r for r in c if r["later_type2"]]
    no = [r for r in c if not r["later_type2"]]
    for name, grp in (("later developed type 2", yes), ("did not", no)):
        med = lambda k: st.median(r[k] for r in grp)
        print(f"  {name:24} n={len(grp):3}  HbA1c {med('hba1c'):.1f}, average {med('mean_mmol'):.1f} mmol/L, "
              f"above 7.8 {med('pct_above_7.8'):.1f}%, CV {med('cv_pct'):.0f}%")
    summary(b, "BIG IDEAs (about 10 days each)")
    adults = [r for r in sh if r["age"] >= 18]
    kids = [r for r in sh if r["age"] < 18]
    summary(adults, "Shah 2019 adults (healthy, about 10 days each)")
    summary(kids, "Shah 2019 children 7-17 (healthy)")
    for lo, hi in ((18, 30), (30, 45), (45, 60), (60, 120)):
        g = [r for r in adults if lo <= r["age"] < hi]
        if g:
            med = lambda k: st.median(r[k] for r in g)
            print(f"  age {lo}-{hi if hi < 120 else '+'}: n={len(g):3}  average {med('mean_mmol'):.1f}, above 7.8 {med('pct_above_7.8'):.1f}%, p95 {med('p95_mmol'):.1f} mmol/L")


if __name__ == "__main__":
    main()
