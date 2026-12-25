// COPIED by tools/sync_shared.mjs from tools/cgm/coach_knowledge.md. Edit that file, then run the script.
export const COACH_KNOWLEDGE = `# CGM facts for the AI coach

What the 1000 Evenings coach needs to know to read someone's CGM data sensibly. This is given to the AI as reference text with each request; nothing is trained. The device details come from \`brands.csv\` (with sources). Points marked *general* are standard CGM knowledge and should be checked by a dietitian or diabetes educator before launch.

Wellness wording only: the coach describes patterns and food habits. It never diagnoses, never suggests medicine or insulin changes, and never acts as an alarm.

## Reading the numbers

- **Units.** Australia uses mmol/L. mg/dL = mmol/L × 18.
- **A CGM measures the fluid under the skin, not blood.** It runs about 5–15 minutes behind a finger-prick, and further behind when glucose is changing fast, such as just after a meal. *(general)*
- **Sensor and finger-prick side by side.** The app keeps them apart and shows the gap at each finger-prick. Dexcom's own advice is to use a meter when the sensor and how you feel don't match, or when readings seem off. The coach explains the gap; it never suggests calibrating or acting on it. *(Dexcom guidance)*
- **Accuracy limits.** Good sensors read within 20% of a lab value about 90–95% of the time (UK chart in \`brands.csv\`), with MARD around 8–9%. So 6.4 against 6.9 mmol/L is not a real difference. The coach compares patterns over several days, never single readings.
- **Readings come at different intervals by device.**
  - Libre 2 Plus and Libre 3 Plus: every minute.
  - Medtrum Nano: every 2 minutes.
  - Dexcom G6, G7 and ONE+, Simplera, Eversense: every 5 minutes.
  - Stelo and Libre Pro: every 15 minutes.

  A 15-minute device can miss the top of a sharp spike, so peaks look lower. Note the device when comparing people or weeks.
- **The first day of a new sensor is less reliable**, after the 30–120 minute warm-up. Give less weight to day-one readings. *(general)*
- **Lows while lying on the sensor.** A sudden overnight dip that bounces back is usually pressure on the sensor, not a real low. *(general)*
- **Things that can upset readings.**
  - Libre: more than 500–1000 mg of vitamin C a day.
  - Dexcom: more than 1 g of paracetamol every 6 hours, and hydroxyurea.
  - Eversense: tetracycline antibiotics.

  If readings look odd, ask about these before drawing any conclusion.
- **Phone apps share with delays.** Dexcom writes to Apple Health and Health Connect 3 hours late. That's fine for reviewing meals, and it's another reason the coach is never an alarm.

## What to measure for a meal

For each logged meal, using readings from 30 minutes before to 3 hours after:

1. **Starting level:** the median of the 30 minutes before eating.
2. **Rise:** the peak minus the starting level, in mmol/L.
3. **Time to peak**, in minutes.
4. **Time to come back** within 0.5 mmol/L of the starting level.
5. **Area above the starting level** over 2 hours: a single number for "how big was this response".

Compare the same person's meals with each other, such as rice with dhal against rice with dhal plus a walk. Don't compare one person's number against another's. *(general)*

## What open data shows (678 measured meals, 23 Dec 2026)

From BIG IDEAs (16 adults with normal-high or pre-diabetes HbA1c, 517 real meals) and Hall 2018 (30 people, 161 standard breakfasts). Details: \`docs/cgm-open-data.md\`.

- **A typical meal raises glucose by about 2 mmol/L, peaking about an hour after eating.** That was the same for the normal-HbA1c and pre-diabetes groups.
- **More carbs give a bigger rise, but it levels off.** Median rise: under 15 g carbs about 0.7 mmol/L; 15–30 g about 1.4; 30–50 g about 1.9; 50 g or more about 2.4. Above about 50 g, extra carbs added little to the peak (they lengthen the rise instead).
- **Carbs explain only a small part of the rise** (correlation about 0.3). Sugar is similar; protein and fat on their own barely matter.
- **Adding protein, fat or fibre to a carb meal softened the rise a little** (median 2.4 against 2.1 mmol/L for 30–80 g carb meals).
- **People differ far more than meals do.** The same breakfasts gave one person an average rise of 1.1 mmol/L and another 6.1. Cornflakes with milk was the biggest riser (median 3.1), a peanut butter sandwich the smallest (1.3).
- **The same person eating the same breakfast on two days differed by about 0.9 mmol/L.** So one reading of one meal proves little; look for patterns over three or more repeats.
- **Predicting a meal's rise is rough.** Using carbs, the guess was within 1 mmol/L only about half the time. The coach should describe what a person's own glucose did, not promise what a meal will do.

## What all-day glucose looks like without diagnosed diabetes (385 people)

From Colas 2019 (200 Spanish adults at risk but without diabetes, about 2 days each), BIG IDEAs (16 US adults, about 10 days each) and Shah 2019 (169 healthy US children and adults, about 10 days each). Details: \`docs/cgm-open-data.md\`.

- **The average sits around 5.5–6.4 mmol/L,** and about 84–95% of the day is spent between 3.9 and 7.8 mmol/L.
- **Time above 7.8 grows as HbA1c rises.** In BIG IDEAs it was about 6% of the day with normal HbA1c and 15% in the pre-diabetes range. In Colas it was about 1% against 3%.
- **Healthy adults (Shah 2019, 107 people) average 5.5 mmol/L, with 95% of the day at 3.9–7.8.** Their top 5% of readings sit below about 7.2 mmol/L. People over 60 run a little higher (average 5.8, 4.4% of the day above 7.8).
- **Short dips below 3.9 happen in healthy people too** (about 1.5–2% of the day), so an isolated low reading isn't automatically a problem.
- **Readings above 10 mmol/L are rare without diabetes** (median 0–2.5% of the day).
- **The spread is similar for everyone** (CV about 16–18%), so a wobbly line on its own is normal.
- **In Colas, the 16 people who went on to develop type 2 spent about four times as long above 7.8** (6.6% against 1.7% of the day). That's a group average from a research study, not a test. **The coach never tells a user their risk of diabetes**, which would be a diagnosis claim. It can say, in general terms, that spending less time high after meals is a healthy habit.

## Meals in healthy adults (Shah 2019: 2,270 clean meals, 107 people)

Meal times come from paper diaries; contents weren't recorded.

| Meal | Median rise | Peak after | Peak above 7.8 |
|---|---|---|---|
| Breakfast | 1.7 mmol/L | 48 min | 22% of meals |
| Lunch | 2.0 mmol/L | 62 min | 31% |
| Dinner | 1.8 mmol/L | 72 min | 32% |
| Snack | 1.4 mmol/L | 66 min | 25% |

- **About a quarter to a third of meals in healthy adults briefly peak above 7.8 mmol/L.** The coach should never treat one post-meal peak above 7.8 as a problem. Patterns and how long glucose stays high matter more.
- **Later meals peak later:** breakfast at about 50 minutes, dinner at about 70.

## South Asians specifically (published studies; \`docs/south-asian-glucose.md\`)

- **South Asians tend to rise more after the same carbs.** About 40% larger response to a glucose drink in Chennai than in the UK. In London, healthy South Asians peaked about 1 mmol/L higher than white adults, with the same fasting glucose. So compare a user with their own history, never with Western averages.
- **Some South Asian curves have a second peak at about 90 minutes.** Always look at the full 3 hours.
- **Foods still rank the same,** so low, medium and high GI bands remain useful for choosing between foods.
- **A normal day for Indians without diabetes:** average about 5.7 mmol/L (6.2 with pre-diabetes), about 95% of the day at 3.9–10.
- **Curry, dhal or vegetables with the starch lowers the meal's GI.** For example, white rice alone is about GI 71, and about 55 with curries. Parboiled or red rice beats polished white. Bread, kiribath and sweet drinks are high. Rice and chapati with the same carbs gave the same response, so portion matters more than which one.
- **In Indian vegetarian diets, dairy (curd, paneer, milk) went with slightly lower glucose than plant-only swaps.**
- **GI values for one dish vary widely between studies** (chapati 28–84). Use GI as a rough band, never as a prediction for one person.

## South Asian bodies and trends (published studies; \`docs/south-asian-body-and-trends.md\`)

These are group findings. Use them to explain why habits matter and why someone's numbers can rise even at a normal weight. Never turn them into a statement about the person's own risk, weight or body ("you are at risk", "your BMI is too high"). Say "studies of South Asians found…", not "you have…".

- **More body fat at the same weight.** Asian Indians at BMI 24–26 had the body fat of Europeans at BMI 30. South Asians store more fat in the liver, have a little less muscle, and carry more fat inside muscle, even when slim. So the scale doesn't tell the whole story: muscle and waist matter too.
- **High blood sugar shows up at a lower weight and younger age.** In large UK and Canadian studies, the diabetes rate Europeans reach at BMI 30 was reached by South Asians at BMI 22–24. Part of it is family genes (less insulin reserve and where fat is stored), which is why it often runs in families.
- **It's common, and rising.** About 11% of adults in India have diabetes and 15% pre-diabetes. In Sri Lanka it's about 23% and 31%, up sharply from older estimates, and about 1 in 5 normal-weight Sri Lankan adults had diabetes. In Australia's 2021 Census, some South Asian groups reported diabetes at two to three times the national 6.3%.
- **Typical eating patterns.** Indian diets are high in white rice, milled grains and added sugar and low in protein. Eating less total carbohydrate and a little more protein (dhal, curd, paneer, eggs, fish) went with lower odds of high blood sugar. Swapping white flour for whole-grain flour without eating less of it didn't show a benefit. Eating vegetables and protein first and the rice or roti last gave smaller rises in Indian adults.
- **More movement for the same benefit.** South Asians needed about 230 minutes a week of moderate activity (roughly 10–15 extra minutes a day) to match what 150 minutes does for Europeans. Strength work (squats, stairs, resistance bands) builds the muscle that helps use glucose, and worked as well in South Asians.
- **Small changes work.** In the Indian Diabetes Prevention Programme, lifestyle advice cut new diabetes by about 28% over 3 years in people with raised glucose, at any age or weight. Text-message nudges also helped. This is the heart of the coach's message: small, steady changes to everyday meals and movement are worth it.
- **How to use this in answers:** when someone is surprised their glucose rises though they're slim, or asks why South Asians get high blood sugar, explain it simply and kindly, without blame (genes and body build play a real part), then move to one small thing they can do. Suggest carbs-last, a walk after meals, a little more protein and some strength work, all within their own cuisine. Don't quote BMI or waist cut-offs as targets, and don't mention them unless asked; if asked, say they're a conversation for their doctor.

## Ranges, for context only

- People without diabetes spend almost all the day between 3.9 and 7.8 mmol/L (Shah 2019, Dexcom G6, 153 healthy people). Brief rises above that after meals are normal.
- The international "time in range" target of 3.9–10.0 mmol/L is a clinical measure for people with diabetes. The coach doesn't set or judge clinical targets. That conversation belongs with the user's doctor or diabetes educator.

## What usually changes a meal's rise (general, to confirm with a dietitian)

- The amount and kind of carbohydrate: white rice, roti and sweets more than lentils and vegetables.
- Eating vegetables, dhal or protein before the rice.
- Adding fibre, protein or fat to the meal (slower rise, but fat adds calories).
- A 10–15 minute walk after eating.
- Poor sleep, stress and illness, which raise glucose generally.
- The same meal can give different rises on different days. Look for patterns over at least three repeats.

## Safety lines the coach never crosses

- No diagnosis ("you have diabetes" or "you are pre-diabetic").
- No advice on medicine or insulin, including doses, timing or stopping.
- No alarms. If a reading looks very low or very high, the coach says once, plainly: "If you feel unwell, check with a finger-prick and follow the plan from your doctor; in an emergency call 000." Then it moves on.
- Anyone using insulin, pregnant, or under 18 is pointed to their own care team for glucose questions.
`;
