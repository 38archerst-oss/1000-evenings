# CGM brands, and how 1000 Evenings starts on CGM

Researched 23 December 2026 (two web batches, about 130 Firecrawl credits). Full table with a source for every row: `tools/cgm/brands.csv` (25 sensors from 18 makers). Public datasets: `tools/cgm/datasets.csv`. Facts for the AI coach: `tools/cgm/coach_knowledge.md`.

## The short answer

- **Two brands matter in Australia: Abbott FreeStyle Libre and Dexcom.** Medtronic sensors are tied to Medtronic pumps. The Chinese and Korean brands (SiBionics, Sinocare/iCan, CareSens Air, Medtrum, Yuwell, Syai, Linx, Aidex) are sold in the UK, Europe and India but mostly not here.
- **The wellness CGMs that match 1000 Evenings' idea (Abbott Lingo, Dexcom Stelo, Ultrahuman M1) are not sold in Australia.** Here, anyone can buy a normal CGM without a prescription. Only the government subsidy needs type 1 diabetes.
- **The cheapest way in:** a Libre 2 Plus trial sensor for A$15 (15 days), then Dexcom ONE+ at A$66.90 per 10-day sensor (about A$200 a month).
- **Nothing needs training.** The coach reads glucose numbers with the facts in `coach_knowledge.md`. The test is whether it describes real meals correctly, which needs paired meal-and-glucose data, from you first.
- **Regulation is the big question.** The TGA's wellness exemption (item 14B, guidance of 16 March 2026) covers only **non-invasive** sensors, and names diabetes as a serious condition. A CGM sits under the skin, so an app that reads CGM data may not count as wellness software. Get advice before building this into the app (see step 5).

## Australia at a glance

| Sensor | Days | Reading every | Accuracy (within 20%) | Subsidy (type 1) | Self-funded price found |
|---|---|---|---|---|---|
| FreeStyle Libre 3 Plus | 15 | 1 min | 94% | NDSS from 1 Oct 2026 | not found |
| FreeStyle Libre 2 Plus | 15 | 1 min | 94% | Yes | A$15 first-sensor trial |
| Dexcom G7 | 10 (+12 h) | 5 min | 95% | Yes | not found |
| Dexcom ONE+ | 10 (+12 h) | 5 min | 95% | — | A$66.90 each, A$200.70 per 30 days |
| Medtronic Simplera / Instinct | 7 / 15 | 5 min | 89% (Simplera) | Yes | not found |

The old Libre 2 leaves the NDSS on 1 July 2026. The subsidy is only for type 1 (and some under-21s), so 1000 Evenings' users would pay full price.

## Getting the data into an app

| Route | Works with | Delay | Effort | Notes |
|---|---|---|---|---|
| CSV export the user uploads | Libre (LibreView), Dexcom (Clarity) | Days | Lowest | Good enough for a pilot |
| Apple Health / Android Health Connect | Dexcom (G6, G7, ONE+), SiBionics; Libre to check | 3 hours (Dexcom) | Low | Fine for reviewing meals; no partnership needed |
| Dexcom Developer Program (Web API) | All Dexcom | Hours (retrospective) | Medium | Apply as a developer; real-time access is invite-only |
| Abbott LibreView partner API | All Libre | Near real time | High | Partnership with Abbott; used by clinical platforms such as CCN Health |
| Data aggregators (Junction, Terra, Thryve and others) | Varies | Varies | Medium, paid | Not checked this round: confirm which ones carry Libre and Dexcom in Australia |

## Competitors worth knowing

- **Abbott Lingo** (US$54 per 14-day sensor, US) and **Dexcom Stelo** (about US$100 a month, US): wellness CGM plus coaching.
- **Abbott Libre Assist** (US): photograph a meal, and it predicts the glucose impact. The same idea as 1000 Evenings, inside Abbott's own app.
- **SiBionics GS3:** its app already has AI meal-impact analysis and voice logging.
- **Ultrahuman M1** (US$99 for 2 sensors a month): a metabolic-fitness subscription.

Where 1000 Evenings is different: South Asian and vegetarian home food in Australia, family support, and no need to buy a sensor. Glucose would be an optional extra, not the product.

## How to start, in order

1. **You wear one first (about A$15–70).** Start with the A$15 Libre 2 Plus trial, or a Dexcom ONE+ sensor. Wear it for its full 15 or 10 days while you keep logging weighed meals in the Weighed Meals Log. Your weighed meals plus your glucose make the first real "meal to glucose" data, from the food 1000 Evenings is for.
2. **Export your data at the end.** LibreView (Libre) or Dexcom Clarity both download a CSV. Save it in `tools/cgm/data/`, which stays out of git. Claude matches each meal to its glucose curve and works out the rise, time to peak and time back to baseline.
3. **Test the coach on public data at the same time.** CGMacros (PhysioNet, open access) has 45 people with pre-diabetes, type 2 or neither, plus meal photos, macros and two CGMs. Claude can check whether "photo to predicted rise" works before any user wears a sensor. About 628 MB to download; free.
4. **Build the simplest import first.** CSV upload, then Apple Health / Health Connect. Apply to the Dexcom Developer Program early, since approval takes time. Approach Abbott only once there are users.
5. **Get regulatory advice before CGM goes in the app.** Ask a TGA regulatory consultant, or the TGA itself, whether "show glucose next to meals, with wellness coaching" is excluded or needs listing on the ARTG. Bring `coach_knowledge.md` (what the coach will and won't say). Until then, CGM stays a founder-only experiment.

## Weak spots in this research

- Self-funded Australian prices for Libre 3 Plus, G7 and Simplera weren't found online.
- Whether the Libre app writes glucose to Apple Health or Health Connect in Australia wasn't confirmed.
- Australian availability for Medtrum Nano is marked "check". Others are marked "not found", which is not proof they're unavailable.
- Accuracy figures come from makers' studies and a UK nurses' comparison chart. Studies differ, so compare within a source.
