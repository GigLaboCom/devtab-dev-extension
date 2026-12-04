---
title: 'String inspector: characters, bytes, invisible characters'
description: 'Count characters, code points and UTF-8 bytes of a string, and find invisible characters, direction controls and look-alikes. Nothing leaves your computer.'
draft: true
keywords: [character counter, string length, utf-8 byte counter, invisible characters, zero width space, homoglyph detector, unicode inspector]
params:
  keyphrases: [string length, invisible character detector]
---

# String inspector: characters, bytes, invisible characters

{{facts.summary}}

{{media.demo}}

The String Inspector says how long a text is in every sense that matters to a programmer: characters as a reader sees
them, Unicode code points, UTF-16 code units, UTF-8 and UTF-16 bytes, words and lines. It also shows what the eye does
not: zero width spaces, byte order marks, controls that reorder the text, and letters of other scripts that look like
Latin ones.

It runs in the browser tab and works offline: the text is never sent anywhere. The counts follow the Unicode data of
this browser, and the tool says which version that is.

## How it works {#how}

Paste or type a string into {{ui:panes.text}}. {{ui:panes.summary}} gives the counts at once, and says whether the text
is already in the NFC or NFD normalization form. When something in the text is suspicious, a line under the summary
says what: invisible characters, bidirectional controls, words that mix scripts, characters that look like ASCII, lone
surrogates, private-use or unassigned code points.

{{ui:panes.visible}} shows the text with each invisible character replaced by a small mark with its short name, such as
ZWSP or RLO. No direction control reaches the page, so a hidden one cannot reorder what you read. Below it,
{{ui:panes.characters}} has a row per code point: its number, category, script, UTF-8 and UTF-16 bytes and an escape for
code. Names are given for printable ASCII and for the characters the tool marks.

{{ui:panes.copySummary}} and {{ui:panes.copyTable}} copy the counts and the table, the table as tab-separated text.

A text of up to {{facts.limits.LIVE_INPUT}} UTF-16 code units is inspected on every change; a longer one a moment after
the last edit, in a background worker, so the page keeps answering. The tool takes up to {{facts.limits.MAX_INPUT}}
code units.

## Step by step {#steps}

### Count a string and find what is hidden in it {#tour.main}

1. Paste a text: 10 characters take 19 bytes in UTF-8. {#step.main.counts}
2. An invisible character gets a warning and a mark in the text. {#step.main.invisible}
3. The table shows each code point: its number, script and bytes. {#step.main.table}

### Direction controls {#tour.bidi}

{{media.shot.bidi}}

1. Controls that reorder the text, as in Trojan Source, are named. {#step.bidi.controls}

### Look-alike characters {#tour.lookalikes}

1. Typographic quotes and dashes that look like ASCII are listed. {#step.lookalikes.quotes}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
