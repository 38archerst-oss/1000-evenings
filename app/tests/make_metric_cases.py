"""Writes made-up meal curves plus the Python answers (tools/cgm/analyse_meals.py) for tests/metrics.test.mts."""
import json, math, os, random, sys
from datetime import datetime, timedelta
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "tools", "cgm"))
import analyse_meals as am

random.seed(7)
cases = []
for c in range(40):
    t0 = datetime(2026, 12, 20, 12, 0)
    step = random.choice([5, 5, 5, 1, 15])
    base = random.uniform(4.5, 7); rise = random.uniform(0, 6); peak_at = random.uniform(30, 110); dip = random.random() < .3
    pts, t = [], t0 - timedelta(minutes=45)
    while t <= t0 + timedelta(minutes=200):
        m = (t - t0).total_seconds() / 60
        g = base + (rise * math.exp(-((m - peak_at) / 35) ** 2) if m > 0 else 0) - (0.8 if dip and m > 150 else 0) + random.uniform(-.15, .15)
        if random.random() > 0.05 or c % 7:
            pts.append((t, round(g, 1)))
        t += timedelta(minutes=step)
    if c % 9 == 0:
        pts = [p for p in pts if p[0] > t0 + timedelta(minutes=90)]  # too little data on purpose
    r = am.response([(t, g * am.MMOL) for t, g in pts], t0, step)
    cases.append({"step": step, "t0": t0.isoformat() + "Z", "pts": [[p[0].isoformat() + "Z", p[1]] for p in pts], "expected": r})
json.dump(cases, open(sys.argv[1], "w"))
