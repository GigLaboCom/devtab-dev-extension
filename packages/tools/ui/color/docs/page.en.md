---
title: CSS colour converter and contrast checker
description: 'Convert a CSS colour between hex, rgb, hsl, oklch, lab and Display P3, see its nearest name and check its WCAG contrast. Nothing leaves your computer.'
draft: true
keywords: [color converter, hex to rgb, rgb to hex, hex to oklch, hsl converter, contrast checker, wcag contrast]
params:
  keyphrases: [color converter, contrast checker]
---

# CSS colour converter and contrast checker

{{facts.summary}}

{{media.demo}}

The Color tool reads a colour in any CSS Color 4 notation and writes it in all the others: HEX, RGB, HSL, HWB, LAB,
LCH, OKLAB, OKLCH and Display P3, with the CSS name of the colour or the nearest one. Below, it checks the colour as
text on a background against the WCAG contrast levels.

It works in the browser tab, offline. Nothing you type is sent anywhere.

## How it works {#how}

Type or paste a colour into {{ui:panes.color}}, or choose one with {{ui:options.pickColor}}. Where Chrome allows it,
{{ui:options.pickFromScreen}} takes the colour of any pixel on the screen. A hex without `#`, such as `ff8800`, is read
as hex, and the tool says so under the field.

The table shows the colour in every notation, each with its own {{kit:copy.copy}} button. LAB, LCH, OKLAB and OKLCH
describe the colour as written. HEX, RGB, HSL and HWB are sRGB: a colour outside sRGB is brought into it by the gamut
mapping of CSS Color 4, and a line under the swatch says so and names the colour a browser would paint instead.

{{ui:panes.contrast}} takes the colour as the text and {{ui:options.background}} as what is behind it, white at first.
It shows a sample, the contrast ratio and five WCAG checks. A semi-transparent colour is blended first, and a note
says with what. {{ui:options.swap}} exchanges the two fields.

## Step by step {#steps}

### Convert a colour and check its contrast {#tour.main}

1. Paste a colour: every notation is worked out at once, with the nearest CSS name. {#step.main.color}
2. Each row has its own {{kit:copy.copy}} button. {#step.main.copy}
3. On black the contrast is 8.77:1, and every WCAG check passes. {#step.main.background}

### Just enough contrast {#tour.contrast}

1. Grey `#777777` on white gives 4.47:1: not enough for normal text at level AA. {#step.contrast.grey}
2. One step darker, `#767676` gives 4.54:1 and passes. {#step.contrast.darker}

### A colour outside sRGB {#tour.gamut}

{{media.shot.gamut}}

1. A colour no sRGB screen can show: the swatch shows it as written beside its closest sRGB colour. {#step.gamut.wide}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Which notations can I type? {#faq.notations}

Every notation of [CSS Color 4](https://www.w3.org/TR/css-color-4/): hex with 3, 4, 6 or 8 digits, the CSS names and
`transparent`, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` and `color()`
with the spaces {{logic:srgb}}, {{logic:srgb-linear}}, {{logic:display-p3}}, {{logic:a98-rgb}},
{{logic:prophoto-rgb}}, {{logic:rec2020}}, {{logic:xyz}}, {{logic:xyz-d50}} and {{logic:xyz-d65}}
([section 10.1](https://www.w3.org/TR/css-color-4/#color-function)). The modern syntax with spaces and the old one
with commas both read, in any case. A value out of range is clamped as CSS clamps it: `rgb(300 -5 0)` is red; inside
`color()` nothing is clamped. A hex without `#`, such as `ff8800` or `f80`, is read as hex, and the line under the
field says so.

### Why does it say the text is not a CSS colour? {#faq.invalid}

{{ui:errors.notAColour}} The tool refuses what CSS refuses: a hex with 5 digits or a letter after `f` (`#12345`,
`#ggg`), a function that is not closed, `rgb(255, 136, 0 / 0.5)` with commas and a slash mixed, `calc()` inside a
function, a word that is not a colour name, or two colours at once. The other messages:

- {{ui:errors.unsupported}}
- `currentcolor`, `inherit`, `initial`, `unset`, `revert` and `revert-layer` take their colour from the page, so the
  tool asks for a concrete colour instead.
- A colour longer than {{facts.limits.MAX_INPUT}} characters is refused; spaces at the edges do not count.

### How is transparency written in hex? {#faq.alpha}

With 8 digits, `#RRGGBBAA`, or 4, `#RGBA`: the last pair is the alpha, `00` fully transparent and `ff` opaque
([CSS Color 4, section 5.2](https://www.w3.org/TR/css-color-4/#hex-notation)). The tool writes HEX with the alpha only
when the colour is not opaque, and the other notations with ` / ` and the alpha to three digits: `#ff880080` is
`rgb(255 136 0 / 0.502)`. An alpha in percent reads too: `rgb(255 136 0 / 50%)` is `#ff880080`.

### What does it mean when a colour is outside sRGB? {#faq.gamut}

OKLCH, OKLAB, LAB, LCH and `color()` can describe colours an sRGB screen cannot show. HEX, RGB, HSL and HWB are sRGB,
so the tool brings such a colour into sRGB by the gamut mapping of CSS Color 4: lightness and hue stay, chroma is
lowered ([section 14.2](https://www.w3.org/TR/css-color-4/#css-gamut-mapping)). The line under the swatch says whether
the colour is still inside Display P3, gives the mapped hex, and gives the hex browsers paint instead, because they
clip each channel: `oklch(70% 0.4 150)` maps to `#00c248` and is clipped to `#00d600`. The swatch shows the colour as
written beside its sRGB colour. LAB, LCH, OKLAB and OKLCH keep the colour as written; Display P3 is mapped into its own
gamut the same way. A colour less than half an 8-bit step outside sRGB counts as inside.

### How is the contrast ratio worked out? {#faq.ratio}

By WCAG 2.2: the [relative luminance](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) of both colours as 8-bit
sRGB, then `(L1 + 0.05) / (L2 + 0.05)` with the lighter one on top
([contrast ratio](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio)), from 1:1 to 21:1. Swapping the colours gives the
same ratio. The ratio is shown cut to two decimals, never rounded up, and the checks use the exact ratio: `#777777` on
white is 4.478, shown as 4.47:1, and fails 4.5:1; `#767676` gives 4.54:1 and passes. A colour outside sRGB is measured
by its mapped sRGB colour.

### What do the five WCAG checks mean? {#faq.checks}

- {{ui:checks.aaNormal}}: at least 4.5:1, and {{ui:checks.aaLarge}}: at least 3:1
  ([success criterion 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)).
- {{ui:checks.aaaNormal}}: at least 7:1, and {{ui:checks.aaaLarge}}: at least 4.5:1
  ([success criterion 1.4.6](https://www.w3.org/TR/WCAG22/#contrast-enhanced)).
- {{ui:checks.nonText}}: at least 3:1 for what people need to see to use a control or understand a graphic
  ([success criterion 1.4.11](https://www.w3.org/TR/WCAG22/#non-text-contrast)).

Large text is at least 18 point, or 14 point bold ([WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-large-scale)).

### How does it check a semi-transparent colour? {#faq.translucent}

Contrast is measured between opaque colours, so the tool blends first: a semi-transparent background over white, then
a semi-transparent text colour over that background. A note under the ratio says so and names the blended colour.
Black at half opacity, `#00000080`, as text on white is measured as `#7f7f7f`: 4.00:1.

### How does it find the colour's name? {#faq.name}

The last row of the table gives the CSS name of the colour
([CSS Color 4, section 6.1](https://www.w3.org/TR/css-color-4/#named-colors)), and every name when it has two:
`#00ffff` is `aqua / cyan`. Otherwise it gives the nearest name, marked `≈`, with its distance ΔE in OKLab:
`#123456` is `≈ midnightblue (ΔE 0.087)`. A semi-transparent or mapped colour is named by its 8-bit sRGB value; only
`#00000000` is `transparent`.

### Can I pick a colour from the screen? {#faq.pick}

Yes, where the browser allows it. {{ui:options.pickFromScreen}} uses the
[EyeDropper API](https://developer.mozilla.org/en-US/docs/Web/API/EyeDropper_API) and takes the colour of any pixel on
the screen; the button is there only when the browser has it, and Esc closes it without a change.
{{ui:options.pickColor}} opens the browser's own colour picker; it shows the colour's hex without the alpha.

### Is the colour I type sent anywhere? {#faq.sent}

No. The tool converts and checks in the browser tab, the pickers are the browser's own, and its code makes no network
request, so it works offline too. With Pro, the history keeps the colour and the background as you typed them, in
this browser, and keeps them in clear: a master password does not encrypt them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
