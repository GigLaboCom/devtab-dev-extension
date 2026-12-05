---
title: 'String inspector: bytes, invisible characters'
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

## Questions and answers {#faq}

### Why is the character count different from the length in JavaScript? {#faq.length}

They count different things, and the tool gives each. {{ui:summary.graphemes}} are what a reader sees as one
character ([UAX #29, grapheme clusters](https://www.unicode.org/reports/tr29/#Grapheme_Cluster_Boundaries)).
{{ui:summary.codePoints}} are Unicode characters. {{ui:summary.utf16Units}} are what
[`String.length`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length) gives
in JavaScript. A thumbs-up 👍 is 1 character, 1 code point and 2 UTF-16 code units. With a skin tone 👍🏽 it is still
1 character, but 2 code points and 4 code units. `é` written as `e` and a combining accent is 1 character and 2 code
points.

### How many bytes does a string take in UTF-8? {#faq.bytes}

{{ui:summary.utf8Bytes}} gives it. A code point takes 1 to 4 bytes in UTF-8 ([RFC 3629, section
3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)): ASCII 1, Cyrillic 2, Chinese 3, and a code point above U+FFFF, as
most emoji are, 4. So `Привет мир`, 10 characters, takes 19 bytes. {{ui:summary.utf16Bytes}} are always twice the UTF-16
code units. A lone surrogate, half of a UTF-16 pair, is not valid Unicode: the tool warns of it, and counts it in UTF-8
as U+FFFD, 3 bytes, as the browser's encoder writes it.

### How do I find a zero width space or other invisible characters? {#faq.invisible}

Paste the text. A warning lists the invisible characters by their short names and how many times each occurs, and
{{ui:panes.visible}} shows each one in its place as a mark: ZWSP for a zero width space, BOM for U+FEFF, NBSP for a
no-break space, TAB, CR, SHY for a soft hyphen. Marked are control characters, spaces other than the plain space, format
characters, joiners, direction controls, fillers, variation selectors and tag characters. The plain space and the line
break are never marked. A joiner or a variation selector inside an emoji is part of the emoji and is not marked. The
tool does not change the text, and there is no button that removes them: {{ui:panes.characters}} gives each character's
{{ui:table.escape}}, such as `\u200B`, to search for in your code.

### What is the BOM character at the start of a text? {#faq.bom}

U+FEFF, the byte order mark. Some programs write it at the start of a UTF-8 file, such as a CSV, as a signature
([RFC 3629, section 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)); a program that does not expect it reads it as
part of the first value. The tool marks it as BOM, warns of it as an invisible character, and counts it as 1 code point
and 3 UTF-8 bytes.

### What are bidirectional controls, and why does the tool warn about them? {#faq.bidi}

They are invisible characters that change the order in which text is displayed, such as RLO, the right-to-left
override, and the isolates LRI, RLI, FSI and PDI
([UAX #9, section 2](https://www.unicode.org/reports/tr9/#Directional_Formatting_Characters)). Hidden in source code,
they can make it read differently from what it does, as in the Trojan Source attack. The tool names every one it finds.
None of them reaches the page: {{ui:panes.visible}} shows a mark in its place, so a hidden one cannot reorder what you
read.

### Can it detect look-alike characters? {#faq.lookalikes}

Yes, two kinds. Characters that look like ASCII are listed with the character they look like: typographic quotes, dashes
and the minus sign, and full-width forms such as `Ａ`. A word that mixes letters of Latin, Cyrillic, Greek or Armenian,
such as `pаypal` with a Cyrillic `а`, is quoted with the scripts it mixes. A word wholly in Cyrillic or Greek is
ordinary text and gets no warning. In {{ui:panes.characters}}, the {{ui:table.script}} column shows which script each
letter belongs to.

### What do NFC and NFD mean? {#faq.normalization}

They are the Unicode normalization forms ([UAX #15](https://www.unicode.org/reports/tr15/#Norm_Forms)). `é` can be one
code point, U+00E9 (NFC), or `e` followed by U+0301 (NFD): both look the same, but compare as different strings. The
{{ui:summary.normalization}} line says whether the text is already NFC, NFD, {{ui:summary.nfcAndNfd}}, or
{{ui:summary.neither}}. A line under the summary says what NFC, NFD, NFKC and NFKD would change, in code points and
UTF-8 bytes. NFKC and NFKD also replace compatibility characters, such as a full-width `Ａ` with `A`. A run of more than
{{facts.limits.MAX_MARK_RUN}} combining marks is {{ui:summary.notChecked}}: normalizing it would hold the tool for
seconds.

### How long a text can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} UTF-16 code units; above that the tool says {{ui:panes.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} code units are inspected on every change. A longer text is inspected a moment after the last
edit, in a background worker, and {{ui:panes.counting}} shows meanwhile. The counts and the warnings cover the whole
text; {{ui:panes.visible}} shows the first {{facts.limits.MAX_VISIBLE}} code points and {{ui:panes.characters}} the
first {{facts.limits.MAX_ROWS}}.

### Is the text I paste sent anywhere? {#faq.sent}

No. The tool counts in the browser tab, its code makes no network request, and the table of character names is part of
the tool, so it works offline too. With Pro, the history keeps the text you inspected in this browser, in clear: a
master password does not encrypt it. The History list shows only the counts, never the text.

### Which standards and Unicode version does it follow? {#faq.standards}

The Unicode data of this browser, and the summary says which version that is. Characters and words follow
[UAX #29](https://www.unicode.org/reports/tr29/), normalization [UAX #15](https://www.unicode.org/reports/tr15/),
direction controls [UAX #9](https://www.unicode.org/reports/tr9/), and the {{ui:table.category}} column the General
Category values of [UAX #44](https://www.unicode.org/reports/tr44/#General_Category_Values). Bytes are counted as
[RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html#section-3) (UTF-8) and
[RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html#section-2) (UTF-16) define them. A code point that is private-use,
unassigned in this browser's Unicode version, or a noncharacter gets a warning of its own.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
