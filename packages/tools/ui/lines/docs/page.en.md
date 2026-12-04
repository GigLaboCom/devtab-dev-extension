---
title: Sort, deduplicate and clean up lines of text
description: 'Sort lines, remove duplicates and blank lines, trim, filter, number and join a list in a browser tab. Nine steps, one result; the text stays on your computer.'
draft: true
keywords:
  [sort lines, remove duplicate lines, natural sort, remove blank lines, trim lines, number lines, join lines, count occurrences]
params:
  keyphrases: [sort lines, remove duplicate lines]
---

# Sort, deduplicate and clean up lines of text

{{facts.summary}}

{{media.demo}}

Lines takes a list, such as addresses, ids, file names or log lines, and runs it through steps you turn on: split,
trim, filter, remove blank lines, handle duplicates, sort, add a prefix and a suffix, number, join. It runs in the
browser tab and works offline: the text is never sent anywhere.

## How it works {#how}

Paste or type the text into {{ui:panes.input}}. The result appears in {{ui:panes.result}} at once and follows every
change. Each step under {{ui:steps.title}} is a checkbox with its options; the steps are applied from top to bottom, in
the order the page shows. With every step off, the result is the input.

The steps that change the number of lines, {{ui:steps.split}}, {{ui:steps.filter}}, {{ui:steps.blank}} and
{{ui:steps.duplicates}}, say how many lines they added or removed. Under the result the tool says how many lines came in
and how many went out. {{ui:panes.useAsInput}} puts the result into the input and turns every step off, for a second
pass in another order.

A text of up to {{facts.limits.LIMITS.liveLines}} lines and {{facts.limits.LIMITS.liveChars}} characters is processed
on every change. A larger one is processed in a background worker {{facts.limits.SETTLE_MS}} ms after the last change,
so the page keeps answering. The tool takes up to {{facts.limits.LIMITS.maxLines}} lines and
{{facts.limits.LIMITS.maxChars}} characters.

## Step by step {#steps}

### Clean up a list of addresses {#tour.main}

1. Paste a list, one item per line. {#step.main.paste}
2. {{ui:steps.trim}} takes the spaces off both ends. {#step.main.trim}
3. {{ui:steps.duplicates}} drops the repeats and counts them. {#step.main.duplicates}
4. {{ui:steps.order}} sorts what is left from A to Z. {#step.main.order}

### Natural order {#tour.natural}

{{media.shot.natural}}

1. Paste file names. {#step.natural.paste}
2. {{ui:steps.order}} sorts them character by character: file10 before file2. {#step.natural.order}
3. {{ui:choices.sortBy.natural}} reads the numbers as numbers. {#step.natural.natural}

### A list for SQL {#tour.sql}

{{media.shot.joined}}

1. Paste ids, one per line. {#step.sql.paste}
2. Turn on {{ui:steps.affix}}. {#step.sql.affix}
3. Put a quote in {{ui:options.prefix}}. {#step.sql.prefix}
4. And one in {{ui:options.suffix}}. {#step.sql.suffix}
5. {{ui:steps.join}}: the list for an SQL IN (…). {#step.sql.join}

## Settings {#settings}

{{facts.settings}}

- Splits every line at a separator, so a comma-separated list becomes one item per line. {#setting.splitEnabled}
- The separator {{ui:steps.split}} cuts at. {#setting.splitOn}
- The separator for {{ui:choices.splitOn.custom}}, taken literally. {#setting.splitCustom}
- Removes spaces, tabs and other blank characters at the ends of every line. {#setting.trimEnabled}
- Which ends {{ui:steps.trim}} cleans. {#setting.trimEnds}
- Also turns every run of spaces inside a line into one space. {#setting.trimCollapse}
- Keeps or removes the lines that contain a text. The text itself is not saved. {#setting.filterEnabled}
- Whether {{ui:steps.filter}} keeps or removes the lines that match. {#setting.filterMode}
- Tells capital letters from small ones when {{ui:steps.filter}} looks for its text. {#setting.filterMatchCase}
- Removes empty lines and lines of spaces only. {#setting.blankEnabled}
- Every blank line, or only the second and later ones of each run. {#setting.blankMode}
- Finds lines that repeat anywhere in the list, not only next to each other. {#setting.duplicatesEnabled}
- What to keep: the first of each line, only the lines that repeat, only the lines that do not, or each line once with
  the number of times it occurs and a tab before it. {#setting.duplicatesMode}
- Treats Apple and apple as the same line. {#setting.duplicatesIgnoreCase}
- Treats lines that differ only in spaces and tabs as the same line. {#setting.duplicatesIgnoreWhitespace}
- Sorts, reverses or shuffles the lines. {#setting.orderEnabled}
- {{ui:choices.orderKind.sort}}, {{ui:choices.orderKind.reverse}} or {{ui:choices.orderKind.shuffle}}. A shuffle stays
  the same while you edit other steps; {{ui:options.shuffleAgain}} draws a new one. {#setting.orderKind}
- How {{ui:choices.orderKind.sort}} compares lines: as text, with numbers inside read as numbers, by the number at the
  start, by length, or by Unicode code point (the order of `LC_ALL=C sort`). Lines that compare equal keep their order.
  {#setting.orderSort}
- Sorts from the end: Z to A, the largest number first. {#setting.orderDescending}
- For {{ui:choices.sortBy.alphabetical}} and {{ui:choices.sortBy.natural}}: when two lines differ only in case, the one
  with the capital comes first. {#setting.orderUppercaseFirst}
- Adds a text before and after every line. {#setting.affixEnabled}
- The text before every line, taken literally. {#setting.affixPrefix}
- The text after every line, taken literally. {#setting.affixSuffix}
- Puts a number at the start of every line. {#setting.numberEnabled}
- What follows the number. {#setting.numberFormat}
- The first number. {#setting.numberStart}
- Lines the numbers up when they have different widths. {#setting.numberPad}
- Joins all the lines into one, with a separator between them. {#setting.joinEnabled}
- The separator {{ui:steps.join}} puts between the lines. {#setting.joinWith}
- The separator for {{ui:choices.joinWith.custom}}, taken literally. {#setting.joinCustom}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
