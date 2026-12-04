---
title: JSON formatter and validator
description: 'Format, validate and minify JSON in a browser tab. Numbers and key order stay as written, errors name the line, and nothing you paste leaves your computer.'
draft: true
keywords: [json formatter, json validator, json beautifier, minify json, sort json keys, jsonc]
params:
  keyphrases: [json formatter, json validator]
---

# JSON formatter and validator

{{facts.summary}}

{{media.demo}}

The JSON tool formats, checks and minifies JSON as you paste it. It runs in the browser tab and works offline: the text
is never sent anywhere.

It changes the layout and nothing else. Numbers stay as written, so a 20-digit id is not rounded. Keys keep their order
unless you ask to sort them, and a key that repeats is kept and reported.

## How it works {#how}

Paste or type JSON into {{ui:panes.input}}, or open a file with {{ui:options.openFile}}. The result appears in
{{ui:panes.result}} at once. Under the input the tool says {{ui:messages.valid}} or names the line and the column of the
first error; press the error to put the caret there.

Input of up to {{facts.limits.LIVE_INPUT}} characters is checked on every change. A larger one waits for
{{ui:options.run}} and is processed in a background worker, so the page keeps answering. The tool takes up to
{{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Format, sort and minify {#tour.main}

1. Paste JSON. It is formatted at once, and the tool says {{ui:messages.valid}}. {#step.main.paste}
2. Turn on {{ui:options.sortKeys}}: the keys go in alphabetical order, arrays stay as they are. {#step.main.sort}
3. Choose {{ui:options.minify}} for one line without spaces. {#step.main.minify}
4. {{kit:copy.copy}} puts the result on the clipboard. {#step.main.copy}

### JSON with comments {#tour.comments}

{{media.shot.comment-refused}}

1. A comment is not JSON: the tool names the line and the column. {#step.comments.refused}
2. With {{ui:options.allowComments}} on, the result is strict JSON, without the comment and the trailing comma.
   {#step.comments.allowed}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.format}} prints the JSON with indentation. {{ui:options.minify}} removes every space and line break the
  syntax does not need. {#setting.mode}
- How far each level is indented in {{ui:options.format}} mode. {#setting.indent}
- Puts the keys of every object in alphabetical order, on every level. Arrays keep their order. Useful before comparing
  two documents. {#setting.sortKeys}
- Takes JSON with comments and trailing commas, such as a tsconfig.json. The result is strict JSON: the comments and the
  trailing commas are removed, and a note says how many. {#setting.allowComments}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
