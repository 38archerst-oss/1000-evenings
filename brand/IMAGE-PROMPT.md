# 1000 Evenings: prompt for the image and branding AI

How to use this:
1. Copy everything inside **Part A** into your image AI (ChatGPT, Gemini, Midjourney, Ideogram or similar).
2. It gives you 3 brand directions. Pick one, refine it, then ask it for the full asset list in Part A, step 2.
3. Put the files and a filled-in `brand.md` into this `brand/` folder, laid out as in **Part B**. Claude reads it from there.

---

## Part A: paste this into the AI

> You are a senior brand designer. Create a brand identity for a new mobile app called **1000 Evenings**.
>
> **What it is:** a blood sugar wellness app for South Asian and vegetarian families in Australia. People photograph their meals, see what their blood sugar did afterwards (from a finger-prick meter or a glucose sensor), see how walks and exercise from their smartwatch help, and chat with a friendly AI coach who knows their numbers. It's a wellness app, not a medical one: no diagnosis, no medication.
>
> **The idea behind the name:** evenings are when it matters. Dinner is the biggest meal, the walk after dinner is the habit that helps most, families cook and eat together, and a good evening sets up a steadier morning. "1000" means a long, healthy life of evenings to come. Tagline in use: "Steady sugar, on the food you love."
>
> **Audience:** Sri Lankan, Indian, Pakistani, Bangladeshi and Nepali families in Australia, aged 35 to 65, often the person who cooks for the household, plus vegetarians of any background. Many are not tech-savvy. They want to keep eating their own food (rice and curry, roti, dal, thosai, idli, kottu, biryani), just smarter.
>
> **Personality:** calm, warm, encouraging, grown-up, a bit sensory (the hour, the light, the smell of dinner). Trustworthy without looking clinical. Never preachy, never "diet culture".
>
> **Current working look (you may keep it, change it or replace it):** a dusk palette. Evening white #FBF6F2, twilight ink #1B1C34, indigo #4A4B96, sunset peach #E5B099, lilac #A08DC3, soft indigo tint #E9E9FC, with a warm red #C64E31 used only to flag a glucose spike. Fonts: Funnel Display for headings and Funnel Sans for text (both Google Fonts).
>
> **Avoid:** medical crosses, blood drops, syringes, pills, glucose meters, sugar cubes or donuts in the logo; heartbeat lines; anything clinical, blue-and-white "hospital" styling or purple-to-blue gradients; religious or national symbols (the audience spans many faiths and countries); clichéd mandalas, paisley or henna patterns; anything resembling the separate brand "1000 Autumns" (cream and brown, a tree, autumn leaves); text baked into photos.
>
> **Step 1. Give me 3 distinct brand directions.** For each one provide:
> 1. A short name for the direction and a 2 to 3 sentence idea.
> 2. A logo: a symbol (works on its own as an app icon at small sizes) plus the "1000 Evenings" wordmark, shown horizontally and stacked, on light and on dark backgrounds.
> 3. A colour palette of 5 to 7 colours with hex codes and a job for each (background, text, primary button, accent, chart line, "spike" warning). Text and buttons must meet WCAG AA contrast.
> 4. Two fonts, both free on Google Fonts: one for headings, one for body text, with the reason.
> 5. A mock-up of the app icon on a phone home screen, and one app screen (a "How lunch landed" glucose chart after a meal) in that style.
> 6. A sample hero banner for the website, with the tagline.
> Make the three directions genuinely different from each other (for example, one built on evening light, one on the shared family table, one on the path of an evening walk).
>
> **Step 2. Once I pick a direction, produce the full asset set** in that direction:
> - **Logo files:** symbol, horizontal lock-up and stacked lock-up, each in full colour, all-dark and all-white. SVG if you can, otherwise transparent PNG at least 2048 px wide.
> - **App icon:** 1024 × 1024 PNG, no transparency, no text, the symbol filling a safe area with simple background. Plus an Android adaptive icon: foreground layer (transparent PNG, 1024 × 1024, symbol inside the central 66%) and a plain background colour.
> - **Favicon:** the symbol at 512 × 512 PNG, simplified so it still reads at 16 px.
> - **Social share image:** 1200 × 630 PNG with the logo, the tagline and a little of the brand's visual world.
> - **Website hero background:** 2400 × 1600, no text, suited to having a heading laid over its left side.
> - **Food photos for examples** (realistic, top-down or 45 degrees, warm evening light, home-style plates and steel or ceramic ware, no text, no hands holding brand logos), 1600 × 1200 each: Sri Lankan rice and curry with dal and greens; thosai with sambar and coconut chutney; chicken kottu; idli with sambar; roti with dal and a vegetable curry; vegetable biryani with raita; kiribath with lunu miris; a plate showing a smaller rice portion with paneer, dal and beans (the "healthier swap").
> - **Lifestyle photos** (realistic, natural, warm evening light, ordinary Australian suburban settings, no text), 2000 × 1333 each: a South Asian family eating dinner together at home; a couple in their 40s or 50s walking together after dinner at dusk; someone photographing their dinner plate with a phone; a parent and adult child cooking together in a home kitchen.
> - **Three simple spot visuals** for app onboarding, in the brand style, 1200 × 1200 PNG with transparent background: "snap your meal", "see how it landed", "talk to your coach".
>
> Also give me, as plain text, the final palette (name, hex, use), the two fonts with the weights to use, the minimum logo size, clear-space rule, and 5 do's and don'ts for using the brand.

---

## Part B: what to give back to Claude

Put everything in this folder (`metabolic-app/brand/`), with these names, so Claude can find it:

```
brand/
  brand.md                      ← fill in the template below
  logo/
    symbol.svg (or .png)
    symbol-white.svg
    symbol-dark.svg
    logo-horizontal.svg
    logo-horizontal-white.svg
    logo-stacked.svg
  icon/
    app-icon-1024.png
    android-foreground.png
    favicon-512.png
  social/
    og-image-1200x630.png
  web/
    hero-background.png
  photos/
    food-rice-and-curry.jpg
    food-thosai.jpg
    food-kottu.jpg
    food-idli.jpg
    food-roti-dal.jpg
    food-biryani.jpg
    food-kiribath.jpg
    food-swap-plate.jpg
    life-family-dinner.jpg
    life-evening-walk.jpg
    life-photographing-plate.jpg
    life-cooking-together.jpg
  spots/
    onboarding-snap.png
    onboarding-landed.png
    onboarding-coach.png
```

Missing a file? That's fine. Leave it out and Claude will use stand-ins until it arrives.

### brand.md template

```markdown
# 1000 Evenings brand

Direction chosen: <name of the direction>
Idea: <2–3 sentences>

## Colours
| Name | Hex | Used for |
|---|---|---|
| | | background |
| | | main text |
| | | primary buttons and links |
| | | accent |
| | | chart line |
| | | spike warning |

## Fonts (Google Fonts)
- Headings: <font>, weights <e.g. 400, 500>
- Body: <font>, weights <e.g. 400, 500>

## Logo rules
- Minimum size: <e.g. 24 px tall>
- Clear space: <e.g. the height of the "1" on every side>
- Do: ...
- Don't: ...

## Anything else
<notes, things you liked or didn't, what to keep from the current dusk look>
```
