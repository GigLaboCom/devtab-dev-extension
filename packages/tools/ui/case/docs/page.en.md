---
title: Case converter for camelCase and snake_case
description: 'Convert names and text to camelCase, PascalCase, snake_case, kebab-case, Title Case and eight other cases at once, line by line, in a browser tab.'
draft: true
keywords: [case converter, camelcase converter, snake case converter, kebab case, pascal case, title case, convert case]
params:
  keyphrases: [case converter, camelcase to snake_case]
---

# Case converter

{{facts.summary}}

{{media.demo}}

{{facts.title}} shows a name or a text in thirteen cases at once, from camelCase to UPPER CASE, each with its own
{{kit:copy.copy}} button. There is nothing to choose: paste, and copy the form you need.

It works in the browser tab, offline: the text is never sent anywhere.

## How it works {#how}

Type or paste into {{ui:panes.text}}. Each line is converted on its own, so a list of names stays a list. A name is cut
into words at spaces, at punctuation, at `_ - . /` and where the case changes; letters in capitals stay one word, so
`XMLHttpRequest` is `XML`, `Http` and `Request`, and a digit stays with the word before it.

The forms built from words drop the punctuation between them. lower case and UPPER CASE only change the letters and keep
everything else as it is. A line with no words gives an empty form, and its {{kit:copy.copy}} is off.

Text of up to {{facts.limits.LIVE_INPUT}} characters is converted as you type; a larger one a moment after you stop. The
tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Convert a name {#tour.main}

1. Paste a name: every case is shown at once, one under another. {#step.main.paste}
2. Title Case keeps a word in capitals as it is: `XML Http Request`. {#step.main.title}
3. Each case has its own {{kit:copy.copy}} button. {#step.main.copy}

### Convert a list {#tour.lines}

{{media.shot.lines}}

1. Paste several names, one per line: each line is converted on its own. {#step.lines.paste}
2. {{kit:copy.copy}} takes every line of the form. {#step.lines.copy}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Questions and answers {#faq}

### What is the difference between camelCase, PascalCase, snake_case and kebab-case? {#faq.cases}

They join the same words in different ways. For `user id`:

- {{logic:camelCase}}: the first word in lower case, the others with a capital, nothing between: `userId`.
- {{logic:PascalCase}}: every word with a capital: `UserId`.
- {{logic:snake_case}} and {{logic:CONSTANT_CASE}}: words joined with `_`, in lower or in upper case: `user_id`,
  `USER_ID`.
- {{logic:kebab-case}}, {{logic:UPPER-KEBAB-CASE}} and {{logic:Train-Case}}: words joined with `-`: `user-id`,
  `USER-ID`, `User-Id`.
- {{logic:dot.case}} and {{logic:path/case}}: words joined with `.` or `/`: `user.id`, `user/id`.
- {{logic:Title Case}} and {{logic:Sentence case}}: words with spaces, for text: `User Id`, `User id`.
- {{logic:lower case}} and {{logic:UPPER CASE}}: the whole line with only its letters changed.

The tool shows all of them at once.

### How does it split a name into words? {#faq.words}

At spaces, at punctuation, at `_ - . /` and where the case changes: `firstName` is `first` and `Name`. Capitals in a row
are one word, and the last of them starts the next word when a lower-case letter follows: `XMLHttpRequest` is `XML`,
`Http` and `Request`. A digit stays with the letters before it: `base64Encode` is `base64` and `Encode`, and `v2Api` is
`v2` and `Api`. Separators at the start or the end, or several in a row, make no empty words, so `_private` gives
`private`.

### What happens to acronyms like ID or HTTP? {#faq.acronyms}

In the forms for code an acronym becomes a word like the others: `getID` gives `getId` in {{logic:camelCase}} and
`get_id` in {{logic:snake_case}}; `HTTPServer` gives `httpServer` and `HttpServer`. {{logic:Title Case}} and
{{logic:Sentence case}} keep an acronym in capitals: `Get ID`, `HTTP server`. A line written all in capitals is not kept
that way: `USE HTTP` gives `Use Http` in {{logic:Title Case}}.

### Which words does Title Case keep in lower case? {#faq.title}

Inside a line, the articles `a`, `an` and `the`; the conjunctions `and`, `but`, `or`, `nor`, `for`, `so` and `yet`; and
the short prepositions `as`, `at`, `by`, `in`, `of`, `off`, `on`, `per`, `to`, `up`, `via` and `vs`. The first and the
last word always get a capital: `of mice and men` gives `Of Mice and Men`. {{logic:Sentence case}} gives a capital only
to the first word and adds no full stop.

### Can I convert camelCase back to snake_case? {#faq.back}

Yes: paste the camelCase name, and {{logic:snake_case}} is among the forms. Some names do not come back exactly, because
joining words with nothing between them loses where they met: `a b c` in {{logic:camelCase}} is `aBC`, which reads back
as `a` and `BC`, and `version 2` is `version2`, one word.

### Can it convert a list of names at once? {#faq.lines}

Yes. Each line is converted on its own, and the line breaks stay where they were, so a list stays a list. Empty lines
stay too; in the forms built from words, spaces at the start of a line go. {{kit:copy.copy}} takes every line of the form.

### What happens to apostrophes, punctuation and emoji? {#faq.punctuation}

The forms built from words keep only the words. An apostrophe inside a word stays in {{logic:Title Case}} and
{{logic:Sentence case}} and goes in the forms for code: `don't` gives `DONT` in {{logic:CONSTANT_CASE}}. An emoji or
another sign between letters separates words: `foo😀bar` gives `fooBar`. {{logic:lower case}} and {{logic:UPPER CASE}}
change only the letters and keep everything else, emoji included.

### Does it work with letters other than English? {#faq.unicode}

Yes. Letters of any script are word characters, so `привет мир` gives `приветМир` in {{logic:camelCase}}. Letters are
changed by the Unicode case mappings, the same in every language
([ECMA-262, String.prototype.toLowerCase](https://tc39.es/ecma262/#sec-string.prototype.tolowercase)): `istanbul` gives
`ISTANBUL`, not the Turkish `İSTANBUL`, and Greek `ΟΣ` gives `Ος` with its final sigma. Letters without case, such as
Chinese, are not split by case.

### Is the text I paste sent anywhere? {#faq.sent}

No. The tool converts in the browser tab, and its code makes no network request, so it works offline too. With Pro, the
history keeps the text you typed or pasted and which case you copied, in this browser; the converted forms are never
kept, they are worked out again from the text.

### How much text can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:messages.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters are converted as you type, a larger text a moment after you stop.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
