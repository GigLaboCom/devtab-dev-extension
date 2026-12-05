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

## Questions and answers {#faq}

### What does Lorem ipsum mean? {#faq.meaning}

Nothing as a whole. The classic paragraph is a garbled passage of Cicero's "De finibus bonorum et malorum" (sections
1.32–33, 45 BC): Latin words, cut and changed, that no longer make sentences. It fills a layout like real text, and
nobody stops to read it.

### Which words does it use? {#faq.words}

Only the words of the classic paragraph that starts `Lorem ipsum dolor sit amet`, each counted once, in lower case. The
tool picks them at random, all equally likely, and never the same word twice in a row. Every text starts with the words
of the classic first sentence, `Lorem ipsum dolor sit amet, consectetur adipiscing elit.`, unless
{{ui:options.startWithLorem}} is off.

### How long are its sentences and paragraphs? {#faq.length}

A sentence has 5 to 14 words, with a comma somewhere in the middle when it has 9 or more. A paragraph has 3 to 6
sentences. For an exact length, choose {{ui:units.words}}: the line under the result counts the words and the
characters.

### How much text can it make? {#faq.limits}

Up to {{facts.limits.MAX_WORDS}} words, {{facts.limits.MAX_SENTENCES}} sentences or {{facts.limits.MAX_PARAGRAPHS}}
paragraphs. A count above the limit is refused with a message under {{ui:options.count}}; a switch to a unit with a
smaller limit lowers the count to it.

### Can it make HTML? {#faq.html}

Yes. With {{ui:options.format}} set to HTML, each paragraph is in a `<p>` tag, one paragraph a line.
{{ui:formats.plain}} puts an empty line between paragraphs instead. The words are the same in both.

### Why does the text change when I change a setting, and when does it not? {#faq.random}

A change of a setting keeps the random choices made so far: ask for four paragraphs instead of three, and the first
three stay as they were. {{ui:options.generate}} makes a new text with the same settings. The choices come from the
browser's cryptographic random generator. With Pro, the history keeps the settings, not the text: an entry opens with a
new text.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
