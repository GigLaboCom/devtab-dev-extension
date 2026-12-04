---
title: Lorem ipsum generator
description: 'Make Lorem ipsum placeholder text: a number of words, sentences or paragraphs, as plain text or HTML. It is made in the tab, offline, and sent nowhere.'
draft: true
keywords: [lorem ipsum, lorem ipsum generator, placeholder text, dummy text, filler text]
params:
  keyphrases: [lorem ipsum generator, placeholder text]
---

# Lorem ipsum generator

{{facts.summary}}

{{media.demo}}

The Lorem Ipsum tool makes placeholder text of the length you need: for a layout, an email template, a test of a page or
a row of a database. Nobody will take it for real text.

The words come from the classic Lorem ipsum paragraph, put together at random. The text is made in the browser tab and
works offline.

## How it works {#how}

The tool opens with three paragraphs already made. Choose {{ui:units.words}}, {{ui:units.sentences}} or
{{ui:units.paragraphs}} and type how many into {{ui:options.count}}: the text follows at once. The line under the result
counts its words and characters.

A change of a setting keeps the random choices made so far. Ask for four paragraphs instead of three, and the first
three stay as they were. {{ui:options.generate}} makes a new text with the same settings. {{kit:copy.copy}} puts the
whole result on the clipboard.

## Step by step {#steps}

### Words, the classic opening and a random one {#tour.main}

1. {{ui:units.words}}: three words, from the classic opening. {#step.main.words}
2. More words: after the opening, they are random. {#step.main.count}
3. Turn off {{ui:options.startWithLorem}}: all random. {#step.main.opening}
4. {{kit:copy.copy}} takes the whole text. {#step.main.copy}

### A count out of range {#tour.count}

1. More than {{facts.limits.MAX_PARAGRAPHS}} paragraphs is refused: the text stays as it was. {#step.count.tooMany}
2. In range again: the first paragraph is the same. {#step.count.inRange}
3. {{ui:options.generate}} makes a new text with the same settings. {#step.count.generate}

## Settings {#settings}

{{facts.settings}}

- What the count counts: words, sentences or paragraphs. A count above the new unit's limit becomes that limit.
  {#setting.unit}
- How many words, sentences or paragraphs to make. {#setting.count}
- Starts the text with `Lorem ipsum dolor sit amet, consectetur adipiscing elit.` Turned off, every word is random.
  {#setting.startWithLorem}
- {{ui:formats.plain}} puts an empty line between paragraphs. HTML puts each paragraph in a `<p>` tag. {#setting.format}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
