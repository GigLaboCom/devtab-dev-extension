---
title: String escape and unescape for JSON, JavaScript, Python, C
description: 'Escape text for a string literal or turn \n, \" and \u escapes back into text, in the rules of JSON, JavaScript, Python or C. Nothing leaves the tab.'
draft: true
keywords: [escape string, unescape string, json escape, json unescape, backslash escape, string literal, escape quotes]
params:
  keyphrases: [escape string, unescape string]
---

# String escape and unescape

{{facts.summary}}

{{media.demo}}

{{facts.title}} writes text as the inside of a string literal, or reads a literal back into text. Line breaks, tabs,
quotes and backslashes get the escapes the chosen language uses, and an error names the line and the column of the
escape that is wrong.

It works in the browser tab, offline: the text is never sent anywhere.

## How it works {#how}

Choose {{ui:options.escape}} or {{ui:options.unescape}} and the {{ui:options.dialect}}: JSON, JavaScript, Python or
C / C++. Each has its own set of escapes, and the result is what that language itself would write or read. Type or
paste into {{ui:panes.input}}; the result appears in {{ui:panes.result}} as you type.

In {{ui:options.unescape}} mode an escape the dialect does not know is an error, shown under the input with its line and
column, and the result stays empty. When the escape exists in another dialect, the message says in which. Python keeps an
unknown escape with its backslash, as Python does, and a note under the result says so.

{{ui:options.swap}} moves the result into the input and turns to the other mode, to check that the text comes back the
same. Input of up to {{facts.limits.LIVE_INPUT}} characters is worked on as you type; a larger one a moment after you
stop, in a background worker. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Escape text and get it back {#tour.main}

1. Paste text: the line break and the quotes are escaped for a JSON string. {#step.main.paste}
2. {{ui:options.nonAscii}} writes € as `\u20ac`. {#step.main.ascii}
3. {{ui:options.swap}} unescapes the result back: it is the same text as at the start. {#step.main.swap}

### An unfinished escape {#tour.unescape}

{{media.shot.error}}

1. `\u` needs four hex digits: the error names the line and the column. {#step.unescape.broken}
2. Add the missing digit, and the result appears. {#step.unescape.fix}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.escape}} turns text into the inside of a literal. {{ui:options.unescape}} reads a literal back into text.
  {#setting.mode}
- Whose rules to follow: which escapes are written and which are read. {#setting.dialect}
- In {{ui:options.escape}} mode, the quote that gets a backslash and, with {{ui:options.withQuotes}}, goes around the
  result. Only JavaScript and Python have a choice; a new dialect starts from the double quote. {#setting.quote}
- In {{ui:options.escape}} mode, writes every character above U+007F as an escape, so the result is plain ASCII.
  {#setting.nonAscii}
- {{ui:options.escape}} puts the quotes around the result. {{ui:options.unescape}} expects the input in quotes and takes
  them off. {#setting.withQuotes}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
