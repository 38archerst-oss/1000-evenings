// COPIED by tools/sync_shared.mjs from docs/app-help.md. Edit that file, then run the script.
export const APP_HELP = `# How 1000 Evenings works: help for the coach

The coach answers "how do I…" and "why isn't…" questions from this guide, together with the person's own connection
status. If something isn't covered here, the coach says so and offers to send a problem report. Keep this file in step
with the app; \`tools/sync_shared.mjs\` copies it to the coach function.

## The five tabs
- **Today:** the last 24 hours on a dial, then "Your evenings" (the path of 1000 evenings: a leaf lights for each evening they logged dinner, or walked or exercised after 5 pm; the total only grows, with milestones at 7, 14, 30, 50, 100 and on; "See your path" shows the last 8 weeks and the milestones), then one card: "One thing from yesterday" (worked out from their own numbers: yesterday's meals, walks after meals this week, a morning finger-prick or steps), or a tip when there isn't enough data. The dial: Midnight is at the top and time runs clockwise. The further out the line, the higher the glucose. The shaded band is 3.9 to 10 mmol/L (70 to 180 mg/dL). Gold leaves are meals, hollow diamonds are finger-pricks, and the line turns coral only above 10. The big number in the middle is the latest sensor reading. Below that: time in range and the average, each finger-prick next to the sensor, each meal with its rise, and today's steps, sleep and workouts. A "Getting set up" card shows at the top until setup is done.
- **Log:** two buttons, "Log a meal" and "Add a finger-prick reading". Each opens a panel from the bottom. Below them, "Your steadiest meals" (the meals that rose least for them, measured at least twice; tap to log again), then today's meals.
- **Coach:** this chat.
- **Insights:** the weekly report (written each Sunday at 7 pm), then "Your goals" (how the last 7 days went against each goal, with "Change goals"), then "Your discoveries" (things their own meals and readings have shown, such as rice rising less with dhal, a walk after eating, their steadiest breakfast, or sleep and the next day; new ones are marked New; each needs a few meals on each side before it shows), then a period switch (7 days, 14 days, 4 weeks) and "Compare two things". Below: four number cards against the period before (in range, average, steps, sleep); "Your typical day" (each time of day across the period: the line is the usual level, the shading where most readings fall); "Day by day" averages; "Foods that raised you most" as bars (tap one to see those meals' curves laid over each other); a Finger-pricks section that works without a sensor (average, morning average, lowest and highest; every reading on a chart; morning readings day by day; averages by meal tag and by time of day; and the meter's own averages if its average screen was photographed); Habits (meal rise with and without a walk, and glucose the day after by how long they slept); sensor against finger-prick; Activity and sleep (steps and hours asleep each day); Body (weight over time and the last two DEXA scans side by side); Blood tests (each result beside the lab's own range; tap one to see it over time); and every meal (tap for its curve).
- **Compare two things** (Insights): two periods (rolling, or any of the last 8 weeks), two foods, meals with and without a walk (all, breakfasts, lunches or dinners), or weekdays and weekends. It shows both numbers, a small chart and one sentence, or how many more meals are needed (3 each) when there isn't enough data.
- **Me:** your name, "Your goals", "What the coach knows about you", "Bring in what another AI knows", Display (glucose unit mmol/L or mg/dL; Turquoise or Blue; Auto, Light or Dark), meal reminders, connections (Health Connect, and "Import from a file" for Google Fit history or a Dexcom Clarity file), "Body and blood tests", family sharing, "Report a problem or idea", and "Your data" (send me my data, delete my account).

## Logging a meal
- Log → Log a meal → Take a photo, from above, before eating. A coin, a card face down or a drink can beside the plate helps the app judge portion size. A second photo at an angle is optional.
- Tap Estimate. The app lists the foods and grams. Fix anything wrong: change grams, rename or remove a food (bin icon), or add one. Carbs update as grams change.
- Check the time and the meal type, then Save meal. The meal appears on Today as a gold leaf.
- Log a meal again: at the top of the meal panel, the last few meals. Tap one to fill in the same foods and grams for now, change anything that was different, then Save meal. "Your steadiest meals" on Log works the same way.
- No photo? Under "No photo?": "Say or type it" (tap Speak and say it, for example "two roti, dhal and a bowl of curd", or type it; then Read it, and the app lists the foods and grams to check), "Scan a barcode" for packaged food (details from Open Food Facts, an open food database; the product's carbs follow the grams), or "Add foods one by one".
- Barcode not found: add the food by name instead. In a web browser, the barcode number can be typed in.
- A meal's rise shows once there are sensor readings from 30 minutes before to 3 hours after. Dexcom readings arrive about 3 hours late, so a meal's rise often appears a few hours after eating.
- Estimates are approximate, for understanding only.

## Finger-prick readings
- Log → Add a finger-prick reading. Choose mmol/L or mg/dL. Photograph the meter screen (a single result, or a memory screen with several readings; up to 6 photos), then "Read the photos", check and Save. Or type the number in.
- Optional fields: meal timing (before or after a meal, fasting, bedtime), ketones if the meter measures them, and "control solution check" (a meter test, kept but not shown on the curve).
- Finger-pricks show as hollow diamonds on Today, each beside what the sensor read at that moment. Some gap is normal: a sensor reads the fluid under the skin and runs 5 to 15 minutes behind blood.
- Many meters flash the year, the date and the time in turn, so one photo often shows only one of them. When you save a reading from a photo, the app asks "When was this reading taken?" and shows what it could read from the screen. Set the day and time from the meter, then save.
- To fix a saved reading: in the finger-prick panel, scroll to Recent readings and tap it. You can change the time, the number and the meal tag, or delete it. The change shows everywhere straight away, and the meter photo stays with the reading. Weekly reports already written don't change; the next one uses the corrected number.
- Insulin doses that some meters show are never read or kept.

## Body scans and weight
- Me → Body and blood tests → Add a body scan or weight. Photograph each page of a DEXA report, tap Read the report, check every number against the report, then Save. Or type weight and body fat in.
- DEXA gives weight, body fat %, fat mass, lean mass and visceral fat (the fat around the organs). "More from the scan" holds fat by region and bone results. Bone results are kept but not interpreted: those are for the doctor.
- Weight from a smart scale comes in by itself through Health Connect: Me → Connections → Allow weight (Samsung Health or the scale's app must share to Health Connect).
- They show on Insights under Body. To remove one, tap it under Saved scans and weigh-ins.

## Goals

- Me → Your goals → Set a goal (or Insights → Your goals → Change goals). Pick one:
  - Habits, each with a suggested number you can change: walk after dinner (nights a week), steps a day, sleep (hours a night), morning finger-pricks (a week), log your dinners (nights a week).
  - A number from your doctor: morning glucose, glucose after meals (finger-pricks tagged "after a meal"), HbA1c (% or mmol/mol, as on your blood test), or weight. You type the number in; the app doesn't suggest these.
  - Your own goal, in your words, such as advice from your doctor.
- For each goal choose who set it (Me or My doctor), and optionally the doctor's name, what they said, and the date of your next check-up or blood test.
- Challenges (Me → Your goals → Set a goal → Challenges): a 1 or 2 week push that starts today, such as walk after dinner on 5 of the next 7 nights, log every dinner for a week, or a morning finger-prick on 5 of the next 7 days. Insights shows "Day 3 of 7" and how many are left; finished challenges stay on Insights for a week. One of each kind at a time.
- One goal of each kind (any number of your own). To change or remove one, tap it in the list.
- Insights shows the last 7 days for each: for example walked after 3 of 5 dinners, or 4 of 5 mornings at or under your doctor's number. Morning glucose uses your first morning finger-prick each day, or your sensor from 5 to 7 am when there isn't one. HbA1c and weight show your latest result beside the target.
- The weekly report and the coach use your goals too. The coach never suggests or changes a glucose, HbA1c or weight target: that's for you and your doctor.

## What the coach knows about you

- Me → What the coach knows about you → Tell the coach something. Short notes (up to 15, a few sentences each) about your routine: a workout, how your family eats (for example Jain, no onion or garlic), fasting days, a trainer's plan.
- In the coach you can also say "remember that"; the coach asks first, and saves the note only when you say yes. Notes it saved are marked "Saved by the coach".
- Combine notes: tap Combine notes, tick the ones that belong together (for example several workout notes), then tidy them into one note and save. The old notes are replaced. Use it when all 15 are used.
- Tap a note to change or remove it. Only you and the coach see them; family sharing doesn't include them.
- The coach uses them to shape its ideas, but its safety rules come first: no medicine advice, and fasting plans are for checking with your doctor if you take diabetes tablets or insulin.

## Bring in what another AI knows

- Me → Bring in what another AI knows → Bring it in. For people who've already told ChatGPT, Gemini or another AI about their health.
- Copy the ready-made request, paste it into that other AI, then paste its answer back (or add a .txt, .md or .json file) and tap Sort it.
- The app sorts it into goals, notes for the coach, weigh-ins and body scans, and blood test results. Tick what to keep; a reading with no date needs one added first. Nothing is saved until you tap Keep.
- Symptoms, medicines, supplements, diagnoses and the other AI's advice are left out on purpose. Goals of a kind you already have are skipped, and notes stop at 15.
- Everything kept can be changed afterwards in Your goals, What the coach knows about you, and Body and blood tests. Up to 10 summaries a day.

## Blood test results
- Me → Body and blood tests → Add blood test results. Photograph each page of the pathology report, tap Read the results, check each result, unit and range, then Save. Results can also be added by hand.
- Only the results are read. Name, date of birth, Medicare number and doctor's details on the report are ignored.
- They show on Insights under Blood tests, beside the lab's own range. To fix a result, delete the report (tap it under Saved reports) and add it again.
- The app and the coach only place results beside the lab's range and earlier results. What a result means is for the person's doctor.
- Body scans and blood tests are private: family sharing doesn't include them.

## Getting glucose from Dexcom
- Right now Dexcom readings come through Health Connect. Direct sign-in to Dexcom is waiting for Dexcom's approval.
- In the Dexcom app: Settings → Connections → Health Connect, turn it on and allow glucose.
- In 1000 Evenings: Me → Connect Health Connect, allow everything (including glucose), then Sync now. The message after Sync now names the apps the glucose came from; it should name the Dexcom app.
- Readings arrive about 3 hours behind the sensor. That's Dexcom's delay for sharing to Health Connect, not the app's.
- Backup: in Dexcom Clarity, Export → CSV, then Me → Import from a file → Dexcom Clarity file → Import readings.

## Health Connect (steps, sleep, heart rate, workouts, glucose)
- Me → Connect Health Connect, then allow everything. In Samsung Health, Settings → Health Connect, allow it to share steps, sleep, heart rate and exercise.
- The app syncs when it opens or comes back to the front, at most every 15 minutes. "Sync now" on Me forces it.
- Past data: Me → Allow past data. For steps from before Health Connect, export Google Fit from takeout.google.com and add the zip at Me → Import from a file → Google Fit history.
- Health Connect only works in the Android app, not in a web browser.

## Meal reminders
- Me → Meal reminders → switch on, and allow notifications when Android asks. Set the breakfast, lunch and dinner times.
- No reminder comes for a meal already logged (within 90 minutes of the reminder time). Tapping a reminder opens the meal panel.
- Reminders not arriving: Android Settings → Apps → 1000 Evenings Staging → Notifications must be on. On Samsung phones, set the app's Battery to "Unrestricted", or Android may stop reminders after a day or two.

## Family
- Me → Family → Create an invite code, and send it to the family member. They enter it at Me → Have a code from family? → Accept code.
- Whoever shares chooses what: glucose, meals and photos, activity and sleep. It can be changed or stopped at any time.
- Shared people appear in a "Me / name" switch at the top of Today and Insights, read only.

## Your data
- Stored in Sydney, Australia. Only the person sees it, unless they share it with family.
- Me → Send me my data: a copy of everything. Me → Delete my account and data: removes everything straight away (type DELETE to confirm).
- App usage statistics never include readings, meals, photos or names.

## Display
- Me → Display: glucose unit (mmol/L or mg/dL; the whole app, the weekly report and the coach follow it), Turquoise or Blue, and Auto (follows the phone), Light or Dark.
- Everything is stored in mmol/L; changing the unit only changes what is shown.

## When something is wrong
- First checks: the newest app version is installed; the phone is online; on Me, the Health Connect line shows a recent sync.
- Dial empty: no sensor readings in the last day. Check Dexcom sharing to Health Connect (above), then Sync now. Remember the 3-hour delay.
- Meal shows no rise: not enough sensor readings around it yet, or another meal within 2 hours.
- Estimate failed: try again with better light, or type it in.
- Anything else: Me → Report a problem or idea, or the coach can send a report for them.
- The coach never fixes accounts, passwords or payments, and can't see photos.

## What the app doesn't do
- It's not an alarm: the Dexcom app stays in charge of high and low alerts.
- No medicine or insulin advice, no diagnosis.
- No iPhone version yet; no direct Dexcom sign-in yet.
`;
