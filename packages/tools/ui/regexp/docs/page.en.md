---
title: Regex tester for JavaScript regular expressions
description: 'Test a JavaScript regular expression on your text: matches highlighted, groups by number and name, and replacement. It runs in the tab, nothing is sent.'
draft: true
keywords: [regex tester, regexp tester, javascript regex, regular expression, regex replace, named groups]
params:
  keyphrases: [regex tester, javascript regex tester]
---

# Regex tester for JavaScript regular expressions

{{facts.summary}}

{{media.demo}}

The RegExp tool runs a regular expression on a text and shows every match, the groups of each match and, if you ask,
the text after a replacement. It runs in the browser tab and works offline: the pattern and the text are never sent
anywhere.

The expression is the browser's own: what JavaScript's `new RegExp` accepts in this browser works here, and nothing
else. There is no emulation of other dialects (PCRE, Python, Java).

## How it works {#how}

Write the pattern into {{ui:panes.pattern}} without the slashes, and paste the text into {{ui:panes.testText}}. Turn
the flags on and off with the buttons next to {{ui:options.flags}}. The pattern is checked as you type: an error of its
syntax is shown under the field at once.

The matches appear a moment after the last edit: highlighted in {{ui:panes.matchesInText}} and listed in
{{ui:panes.matches}} with their line, column and range. Choose a match in either place to see its groups in
{{ui:panes.groups}}, by number and by name. A group that took no part in the match says {{ui:table.noMatch}}.

Matching runs in a background worker. A pattern that takes too long on the text, such as `(a+)+`, is stopped, and the
page keeps answering; you may let it run longer once.

Turn on {{ui:options.replace}} to write a replacement: `$1` or `$<name>` is a group, `$&` is the whole match. The
result appears below. {{ui:options.copyRegex}} copies the pattern as a literal, `/source/flags`; {{ui:options.copyMatches}}
copies every match, one per line.

## Step by step {#steps}

### Find dates and reorder them {#tour.main}

1. Paste a text. {#step.main.text}
2. Write a pattern: both dates are highlighted. {#step.main.pattern}
3. Choose the second match to see its groups. {#step.main.select}
4. With {{ui:options.replace}} on, $3.$2.$1 puts the day first. {#step.main.replacement}

### Named groups {#tour.named}

1. Named groups show their names in {{ui:panes.groups}}. {#step.named.pattern}
2. In the replacement, $<host> and $<user> take the groups by name. {#step.named.replacement}

### A pattern that takes too long {#tour.stopped}

{{media.shot.stopped}}

1. A pattern that backtracks for ever is stopped, and the page keeps answering. {#step.stopped.pattern}

## Settings {#settings}

{{facts.settings}}

- The flags of the expression: {{ui:flags.g}}, {{ui:flags.i}}, {{ui:flags.m}}, {{ui:flags.s}}, {{ui:flags.u}},
  {{ui:flags.v}} and {{ui:flags.y}}. `u` and `v` cannot be on together: turning one on turns the other off.
  {#setting.flags}
- Shows the replacement field and the result of the replacement. {#setting.replace}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
