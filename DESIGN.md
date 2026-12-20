---
version: alpha
name: 1000-evenings
description: 1000 Evenings is a calm, warm blood sugar wellness app for South Asian and vegetarian families in Australia. The system sits on Warm Sand ({colors.canvas}) with Nightfall ({colors.ink}) for text, the logo and every primary action, and keeps Amber ({colors.accent}) for the setting sun and small warm highlights. Crimson ({colors.spike}) appears only on a glucose spike. The wordmark is lowercase Outfit; headings are Figtree; body is Plus Jakarta Sans. The signature is the Sunset lines logo, a half sun over three shortening reflection lines, reused at large scale on a Nightfall band in the hero. Surfaces are flat and soft: sand cards, hairline dividers, rounded corners, no glass, no glows, no gradients.

colors:
  canvas: "#FAF6F0"          # Warm Sand: page and screen background
  surface: "#F1EBE2"         # Sand Deep: cards, coach bubbles, chart backgrounds
  surface-raised: "#FFFDF9"  # inputs and panels lifted off a card
  ink: "#142A36"             # Nightfall: main text, logo lines, dark bands, icon backdrop
  ink-2: "#3E5560"           # secondary text (7.3:1 on canvas)
  muted: "#4F6470"           # Dusk Grey: captions, hints (5.8:1 on canvas)
  hairline: "#E2DCD1"        # dividers on canvas
  hairline-strong: "#C9C1B4" # input borders
  primary: "#142A36"         # Nightfall: buttons, links, active states
  primary-pressed: "#22404F"
  on-primary: "#FFFDF9"      # 14.6:1 on primary
  primary-tint: "#FBE7CB"    # Amber Tint: target-zone fill on charts, selected chips
  accent: "#EFA84F"          # Amber: the sun, small highlights; fill only, never text on light
  accent-ink: "#9B5A12"      # amber-family text when a warm word is needed (5.0:1 on canvas)
  spike: "#C93B2B"           # Crimson Spike: glucose spike ONLY (4.7:1 on canvas)
  on-dark: "#FAF6F0"
  on-dark-muted: "#A9B8BD"   # 7.3:1 on ink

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
    line: "{colors.ink}"
    targetZone: "{colors.primary-tint}"
    spikeMarker: "{colors.spike}"
    gridline: "{colors.hairline}"
---

# 1000 Evenings design system

Source: `brand/brand.md` (version 2: Sunset lines, Nightfall and amber). This file turns it into tokens for the landing page and the app. If the two ever disagree, `brand/brand.md` wins for brand rules and this file wins for UI detail.

## Logo
- Sunset lines: a half Amber sun on the horizon over three rounded Nightfall lines that shorten, flat, no gradients. Files in `brand/logo/`; the web copy is `landing/assets/symbol.svg`.
- Wordmark: `1000 evenings` set in Outfit 600, lowercase, letter spacing -0.03em, in {colors.ink} (Warm Sand on dark).
- Minimum: symbol 16 px; lock-ups 120 px wide. Clear space: one "0" width around lock-ups, 20% of the width around the symbol alone.
- Never add gradients, outlines, shadows or a fourth line; never recolour the sun.

## Colour jobs
- Canvas is always Warm Sand. Big dark moments use Nightfall, never black.
- Nightfall is the action colour: buttons, links, toggles. The "steady" target band on charts is Amber Tint.
- Amber is the sun. Use it for the sun motif, a small highlight or a progress dot, not for text on light backgrounds (use {colors.accent-ink} if a warm word is needed).
- Gentle tags ("Walked after dinner") use Sand Deep or Amber Tint fills with ink text.
- Crimson is reserved for a glucose spike: a dot on the chart, the spike number. Never a button, banner or general error. Form errors use {colors.ink} text with a {colors.spike} left border only if nothing else will do; prefer plain clear wording.

## Type
- Figtree 700 for display and section heads, 600 for titles. Plus Jakarta Sans 400 body, 500 labels, 600 buttons and glucose numbers (tabular).
- Sentence case everywhere. No tracked capitals, no eyebrows above headings.

## Shape and surface
- Pills for buttons and chips. 12 px inputs, 20 px cards, 28 px app screens.
- Cards are flat Sand Deep, no shadow. Only app-screen mock-ups lift, with one soft ink-tinted shadow.
- Hairline dividers in {colors.hairline}. No glass, no blur, no glow.

## Imagery
- The hero uses the logo at large scale: a Nightfall band with a big Amber half sun and Warm Sand reflection lines, with the app screen resting on it.
- Photography (when supplied): warm evening light, real home settings, no text in images. Never put the logo over a busy photo without a solid sand or ink panel.
- Food is shown home-style. No medical imagery: no crosses, blood drops, syringes, meters or heartbeat lines.

## Voice
Calm, warm, encouraging, plain. Talk about evenings, dinner, walks and family. Never preachy, never "diet culture", never medical claims.
