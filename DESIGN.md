---
version: alpha
name: 1000-evenings
description: 1000 Evenings is a calm, warm blood sugar wellness app for South Asian and vegetarian families in Australia. The system sits on Warm Sand ({colors.canvas}) with Nightfall ink ({colors.ink}), uses Walking Path Teal ({colors.primary}) for every primary action and the "steady" target zone, and keeps Dusk Saffron ({colors.accent}) for the evening sun and small warm highlights. Crimson ({colors.spike}) appears only on a glucose spike. Headings are Figtree, body is Plus Jakarta Sans. The signature is the logo's world, a winding path climbing gentle teal hills toward a setting saffron sun, reused at large scale behind the hero. Surfaces are flat and soft: mint-tinted cards, hairline dividers, rounded corners, no glass, no glows, no gradients on type.

colors:
  canvas: "#FAF6F0"          # Warm Sand: page and screen background
  surface: "#EBF2EE"         # Soft Mint Tint: cards, coach bubbles, chart backgrounds
  surface-raised: "#FFFDF9"  # inputs and panels lifted off a mint card
  ink: "#142A36"             # Nightfall Green-Blue: main text, dark bands, icon backdrop
  ink-2: "#3E5560"           # secondary text (7.3:1 on canvas)
  muted: "#5C6E74"           # captions, hints (4.9:1 on canvas, 4.7:1 on surface)
  hairline: "#E2DCD1"        # dividers on canvas
  hairline-strong: "#C9C1B4" # input borders
  primary: "#3A7A6E"         # Walking Path Teal: buttons, links, active states, target zone
  primary-pressed: "#2F665C"
  on-primary: "#FFFDF9"      # 5.0:1 on primary
  primary-tint: "#D6E7E1"    # target-zone fill on charts, selected chips
  accent: "#E89E34"          # Dusk Saffron: the sun, small highlights; never text on light
  accent-ink: "#9B5A12"      # saffron-family text when a warm word is needed (5.0:1 on canvas)
  coral: "#D9735A"           # Coral Blush: supportive tags, warm callouts (fills only)
  spike: "#C93B2B"           # Crimson Spike: glucose spike ONLY (4.7:1 on canvas)
  on-dark: "#FFFFFF"
  on-dark-muted: "#A9B8BD"   # 7.3:1 on ink
  sky-top: "#A9CFC4"         # logo sky, top
  sky-bottom: "#FAD3A5"      # logo sky, horizon
  path: "#F8F4EA"            # the winding path

typography:
  display:
    fontFamily: Figtree
    fontSize: clamp(2.5rem, 4.2vw + 1rem, 4.5rem)
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: -0.02em
  section:
    fontFamily: Figtree
    fontSize: clamp(1.9rem, 2vw + 1rem, 2.75rem)
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.015em
  title:
    fontFamily: Figtree
    fontSize: clamp(1.15rem, 0.6vw + 0.95rem, 1.4rem)
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: Plus Jakarta Sans
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.6
  lead:
    fontFamily: Plus Jakarta Sans
    fontSize: clamp(1.125rem, 0.35vw + 1rem, 1.3rem)
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
  button:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1
  number:
    fontFamily: Plus Jakarta Sans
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
    line: "{colors.primary}"
    targetZone: "{colors.primary-tint}"
    spikeMarker: "{colors.spike}"
    gridline: "{colors.hairline}"
---

# 1000 Evenings design system

Source: `brand/brand.md` (Direction 3, The Evening Walk, option 3A). This file turns it into tokens for the landing page and the app. If the two ever disagree, `brand/brand.md` wins for brand rules and this file wins for UI detail.

## Logo
- Symbol: a circle holding a mint-to-peach sky, a saffron sun, two teal hills and a sand-white path winding up to the horizon. A vector copy lives in `landing/assets/symbol.svg`; the generated originals are in `brand/logo/`.
- Wordmark: "1000 Evenings" set live in Figtree 700 in {colors.ink} (white on dark). Horizontal lock-up: symbol left, gap of one "0" width. Stacked: symbol centred above.
- Minimum: symbol 16 px; lock-ups 120 px wide. Clear space: one "0" width around lock-ups, 25% of the diameter around the symbol alone.
- Never stretch, rotate, outline, shadow or recolour the symbol. No gradients, glows or shadows on the wordmark.

## Colour jobs
- Canvas is always Warm Sand. Big dark moments use Nightfall, never black.
- Teal is the only action colour: buttons, links, toggles, the "steady" target band on charts.
- Saffron is the sun. Use it for the sun motif, a small highlight or a progress dot, not for text on light backgrounds (use {colors.accent-ink} if a warm word is needed).
- Coral is for gentle tags ("Walked after dinner"), as a fill with ink text.
- Crimson is reserved for a glucose spike: a dot on the chart, the spike number. Never a button, banner or general error. Form errors use {colors.ink} text with a {colors.spike} left border only if nothing else will do; prefer plain clear wording.

## Type
- Figtree 700 for display and section heads, 600 for titles. Plus Jakarta Sans 400 body, 500 labels, 600 buttons and glucose numbers (tabular).
- Sentence case everywhere. No tracked capitals, no eyebrows above headings.

## Shape and surface
- Pills for buttons and chips. 12 px inputs, 20 px cards, 28 px app screens.
- Cards are flat mint, no shadow. Only app-screen mock-ups lift, with one soft ink-tinted shadow.
- Hairline dividers in {colors.hairline}. No glass, no blur, no glow.

## Imagery
- The hero uses the logo's world at large scale: sky, sun, hills and the winding path, drawn in SVG, with the app screen resting on it.
- Photography (when supplied): warm evening light, real home settings, no text in images. Never put the logo over a busy photo without a solid sand or ink panel.
- Food is shown home-style. No medical imagery: no crosses, blood drops, syringes, meters or heartbeat lines.

## Voice
Calm, warm, encouraging, plain. Talk about evenings, dinner, walks and family. Never preachy, never "diet culture", never medical claims.
