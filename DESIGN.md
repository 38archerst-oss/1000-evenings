---
version: alpha
name: 1000-evenings
description: 1000 Evenings is a calm blood sugar wellness app for South Asian and vegetarian families in Australia. Brand v3 (Turquoise) sits on Lagoon ({colors.canvas}) with Ink ({colors.ink}) for text and the logo lines, Teal ({colors.primary}) for every primary action, and Turquoise ({colors.accent}) for the sun and the key number on dark. Deep Lagoon ({colors.night}) carries the big dark moments. Gold ({colors.meal}) marks meals and Coral ({colors.spike}) only a glucose spike. Everything is set in Onest, with JetBrains Mono for numbers that matter. The signature is the Sunset lines logo, a half sun over three shortening reflection lines. Surfaces are flat: white cards, hairline dividers, rounded corners, no glass, no glows, no gradients.

colors:
  canvas: "#E7F6F3"          # Lagoon: page background
  surface: "#FFFFFF"         # cards
  surface-raised: "#FFFFFF"  # inputs and panels
  ink: "#0B3533"             # Ink: main text, logo lines (12.0:1 on canvas)
  ink-2: "#2C4E4B"           # secondary text
  muted: "#466764"           # Lagoon Grey: captions, hints (5.6:1 on canvas)
  hairline: "#CBE4DF"        # dividers
  hairline-strong: "#9CC7C0" # input borders
  primary: "#0D7A71"         # Teal: buttons, links, active states (4.7:1 on canvas)
  primary-pressed: "#0A6159"
  on-primary: "#FFFFFF"      # 5.2:1 on primary
  primary-tint: "#C9EBE5"    # target band on charts, selected chips
  accent: "#5EE0D3"          # Turquoise: the sun and key numbers on dark; fill only on light
  sun-light: "#22B3A6"       # the sun on light backgrounds (fill only)
  meal: "#E7A332"            # Gold: meals only
  spike: "#D2453A"           # Coral: glucose spike ONLY (4.5:1 on white)
  night: "#0A2426"           # Deep Lagoon: dark bands, app icon, share images
  on-dark: "#EAF6F5"         # Mist (14.7:1 on night)
  on-dark-muted: "#93B5B2"   # Mist Grey (7.3:1 on night)

typography:
  display:
    fontFamily: Onest
    fontSize: clamp(2.5rem, 4.2vw + 1rem, 4.5rem)
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.02em
  section:
    fontFamily: Onest
    fontSize: clamp(1.9rem, 2vw + 1rem, 2.75rem)
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.015em
  title:
    fontFamily: Onest
    fontSize: clamp(1.15rem, 0.6vw + 0.95rem, 1.4rem)
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: Onest
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
  lead:
    fontFamily: Onest
    fontSize: clamp(1.125rem, 0.35vw + 1rem, 1.3rem)
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Onest
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
  button:
    fontFamily: Onest
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1
  number:
    fontFamily: Onest
    fontWeight: 600
    fontFeature: tabular-nums

rounded:
  sm: 8px
  md: 12px
  lg: 20px
  xl: 28px
  full: 9999px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 40px
  xxl: 64px
  section: 112px

components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: 48px
  button-primary-pressed:
    backgroundColor: "{colors.primary-pressed}"
  button-primary-disabled:
    backgroundColor: "{colors.hairline}"
    textColor: "{colors.muted}"
  button-secondary:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline-strong}"
    rounded: "{rounded.full}"
  input:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline-strong}"
    rounded: "{rounded.md}"
    height: 48px
    focusRing: "2px solid {colors.primary}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "24px"
    shadow: none
  app-screen:
    backgroundColor: "{colors.surface-raised}"
    rounded: "{rounded.xl}"
    padding: "16px"
    shadow: "0 24px 48px -28px rgba(20, 42, 54, 0.35)"
  coach-bubble-ai:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
  coach-bubble-user:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  chart:
    line: "{colors.ink}"
    targetZone: "{colors.primary-tint}"
    spikeMarker: "{colors.spike}"
    gridline: "{colors.hairline}"
---

# 1000 Evenings design system

Source: `brand/brand.md` (version 3: Sunset lines, Turquoise). This file turns it into tokens for the landing page and the app. If the two ever disagree, `brand/brand.md` wins for brand rules and this file wins for UI detail.

## Logo
- Sunset lines: a half turquoise sun on the horizon over three rounded Ink lines that shorten, flat, no gradients. Files in `brand/logo/`; the web copy is `landing/assets/symbol.svg`.
- Wordmark: `1000 evenings` set in Onest 600, lowercase, letter spacing -0.02em, in {colors.ink} ({colors.on-dark} on dark).
- Minimum: symbol 16 px; lock-ups 120 px wide. Clear space: one "0" width around lock-ups, 20% of the width around the symbol alone.
- Never add gradients, outlines, shadows or a fourth line; never recolour the sun.

## Colour jobs
- Canvas is Lagoon. Big dark moments use Deep Lagoon, never black.
- Teal is the action colour: buttons, links, toggles. The target band on charts is {colors.primary-tint}.
- Turquoise is the sun. On light it is a fill only ({colors.sun-light}); use Teal for anything that must be read.
- Gentle tags ("Walked after dinner") use {colors.primary-tint} fills with ink text. Gold marks meals only.
- Coral is reserved for a glucose spike: a dot on the chart, the spike number. Never a button, banner or general error. Form errors use {colors.ink} text with a {colors.spike} left border only if nothing else will do; prefer plain clear wording.

## Type
- Onest 600 for display, section heads and titles; 400 body, 500 labels, 600 buttons. JetBrains Mono 500 for glucose numbers and other figures that should line up.
- Sentence case everywhere. No tracked capitals, no eyebrows above headings.

## Shape and surface
- Pills for buttons and chips. 12 px inputs, 20 px cards, 28 px app screens.
- Cards are flat white on Lagoon, no shadow. Only app-screen mock-ups lift, with one soft ink-tinted shadow.
- Hairline dividers in {colors.hairline}. No glass, no blur, no glow.

## Imagery
- The hero uses the logo at large scale: a Deep Lagoon band with a big turquoise half sun and Mist reflection lines, with the app screen resting on it.
- Photography (when supplied): warm evening light, real home settings, no text in images. Never put the logo over a busy photo without a solid Lagoon or Deep Lagoon panel.
- Food is shown home-style. No medical imagery: no crosses, blood drops, syringes, meters or heartbeat lines.

## Voice
Calm, warm, encouraging, plain. Talk about evenings, dinner, walks and family. Never preachy, never "diet culture", never medical claims.
