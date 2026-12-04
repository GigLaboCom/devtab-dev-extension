---
title: Case converter for camelCase, snake_case and kebab-case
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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
