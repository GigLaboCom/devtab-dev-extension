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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
