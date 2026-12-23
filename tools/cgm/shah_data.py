"""Readers for the Shah 2019 healthy-participant CGM dataset (JAEB public dataset 559, "CGMND").

The source of the data is the Jaeb Center for Health Research, "Continuous Glucose Monitoring Profiles in Healthy
Nondiabetic Participants" (Shah VN et al., J Clin Endocrinol Metab 2019;104(10):4356-4364), public dataset retrieved from
https://public.jaeb.org/dataset/559. The analyses, content and conclusions presented here are solely the responsibility
of 1000 Evenings and have not been reviewed or approved by the study group or sponsor.

Dates in the files are days from enrolment, so a fixed base date is used; only time differences matter.
"""
import csv, os
from collections import defaultdict
from datetime import datetime, timedelta

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "shah2019", "x")
BASE = datetime(2000, 1, 1)


def _read(name):
    return list(csv.DictReader(open(os.path.join(D, name), encoding="utf-8-sig", errors="replace")))


def people():
    """PtID -> {age, hba1c, race, status}"""
    out = {}
    for r in _read("NonDiabPtRoster.csv"):
        out[r["PtID"]] = {"age": int(r["AgeAsOfEnrollDt"]), "status": r["PtStatus"], "hba1c": None, "race": ""}
    for r in _read("NonDiabScreening.csv"):
        if r["PtID"] in out:
            try:
                out[r["PtID"]]["hba1c"] = float(r["HbA1c"])
            except ValueError:
                pass
            out[r["PtID"]]["race"] = r["Race"]
    return out


def glucose():
    """PtID -> sorted [(datetime, mg/dL)] of CGM readings (calibrations left out)."""
    s = defaultdict(list)
    for r in _read("NonDiabDeviceCGM.csv"):
        if r["RecordType"] != "CGM":
            continue
        try:
            t = BASE + timedelta(days=int(r["DeviceDtDaysFromEnroll"])) + (datetime.strptime(r["DeviceTm"], "%H:%M:%S") - datetime(1900, 1, 1))
            s[r["PtID"]].append((t, float(r["Value"])))
        except ValueError:
            continue
    for v in s.values():
        v.sort()
    return s


MEAL_COLS = {"Breakfast_Time": "breakfast", "Lunch_Time": "lunch", "Dinner_Time": "dinner",
             **{f"Snack{i}_Time": "snack" for i in range(1, 7)}}


def eating_times():
    """PtID -> sorted [(datetime, meal type)] from the daily paper logs."""
    out = defaultdict(list)
    for r in _read("NonDiabParticipantLogs.csv"):
        day = BASE + timedelta(days=int(r["DateDaysFromEnroll"]))
        for col, kind in MEAL_COLS.items():
            v = (r.get(col) or "").strip()
            if not v:
                continue
            try:
                t = datetime.strptime(v, "%I:%M %p")
            except ValueError:
                continue
            out[r["PtID"]].append((day + timedelta(hours=t.hour, minutes=t.minute), kind))
    for v in out.values():
        v.sort()
    return out
