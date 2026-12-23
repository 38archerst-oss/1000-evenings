# What finger-prick meters show

24 December 2026. What the common blood glucose meters in Australia show on screen, so a photo of any of them can be read in full. Written from general knowledge of these meters: **check each against its user manual before launch**, and add any meter people actually use.

## Meters

| Brand | Common models in Australia | Notes |
|---|---|---|
| Accu-Chek (Roche) | Guide, Guide Me, Instant, Performa, Mobile | Meal markers on Guide and Performa; Instant shows a range bar |
| FreeStyle (Abbott) | Freedom Lite, Optium Neo | Optium Neo also reads blood ketones, and can log insulin doses |
| Contour (Ascensia) | Next One, Next, Plus One | "smartLIGHT": green, amber or red for in, above or below range |
| OneTouch (LifeScan) | Verio Reflect, Verio Flex, Select Plus Flex | Colour range indicator; Verio Reflect shows short messages and averages |
| CareSens (i-SENS) | N, Dual | Dual also reads blood ketones |
| GlucoMen (Menarini) | Areo, Areo 2K | 2K also reads blood ketones |
| Keto-Mojo | GK+ | Glucose and ketones, and a glucose-ketone index |
| Libre reader | FreeStyle Libre reader | A CGM reader that also takes strip readings; Libre scans belong with CGM data |

## What can be on the screen

- **The glucose number.** Australian meters show mmol/L, usually with one decimal (6.4). Imported or US meters show mg/dL as a whole number (115). mg/dL ÷ 18.016 = mmol/L.
- **HI or LO** instead of a number: the reading is above or below what the meter can measure (often above 33.3 or below 1.1 mmol/L).
- **Date and time** of the reading. The meter's clock can be wrong (not set after a battery change), so the photo's own time is kept too.
- **Meal markers:** before meal (whole apple), after meal (bitten apple), fasting, bedtime or night (moon), and general or none.
- **Blood ketones** (mmol/L) on ketone meters, often marked "KET" or with a separate strip symbol.
- **Control solution** marker ("C", a bottle, or "Ctl"): a check of the meter, not the person's blood. Never put on the curve.
- **Range indicators:** colours, arrows or a bar for below, in or above the meter's own target range. Kept as the meter showed them; the app doesn't judge them.
- **Tags or notes** some meters allow: exercise, illness, stress, medicine taken (the tag only, never a dose).
- **Averages:** 7, 14, 30 or 90 day averages, sometimes split by before and after meals, with the number of readings.
- **Memory or logbook screens** with several past readings in a list.
- **Error codes** (E-1, E-3, Er4 and so on), strip, temperature and battery warnings. These are not readings.
- **Insulin doses** on some meters. **Not recorded by the app**: 1000 Evenings doesn't record or advise on medicine.

## How the app uses this

- `supabase/staging/functions/read-meter` reads one or more photos of a meter screen with Claude Haiku 5.5 and returns every reading, average and warning it can see. The prompt is built from the lists above.
- The person always checks what was read before it's saved.
- The glucose goes into `glucose_readings` (source `fingerprick`) for the curves, and the full detail into `meter_readings`. Control-solution checks are kept but never drawn on the curve.
