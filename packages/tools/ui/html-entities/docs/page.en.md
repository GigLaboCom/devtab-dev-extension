---
title: HTML entities encoder and decoder
description: 'Escape text for HTML and decode &amp;, &eacute; and &#233; back to characters, the way a browser reads them. Runs in a browser tab, offline.'
draft: true
keywords: [html entities, html encode, html decode, html escape, html unescape, decode html entities, encode html entities]
params:
  keyphrases: [html entities, html decode, html encode]
---

# HTML entities encoder and decoder

{{facts.summary}}

{{media.demo}}

The HTML Entities tool turns text into text that is safe to put into HTML, and turns character references back into
text. It runs in the browser tab and works offline: the text is never sent anywhere.

{{ui:options.decode}} reads references the way a browser reads the text of a page: named ones such as `&eacute;`,
numbers such as `&#233;` and `&#xE9;`, and the old names a browser accepts without a semicolon, such as `&copy 2024`.

## How it works {#how}

Choose {{ui:options.encode}} or {{ui:options.decode}}, then paste or type into {{ui:panes.input}}. The result appears in
{{ui:panes.result}} at once.

{{ui:options.encode}} replaces `&`, `<`, `>`, `"` and `'` with references. With {{ui:scopes.nonAscii}} it also writes
every character outside ASCII as a number. Notes under the result say what to check: references in the input that were
encoded again, or names {{ui:options.decode}} does not know, which stay as they are.

{{ui:options.swap}} moves the result into the input and changes the direction, so you can check the way back.

Input of up to {{facts.limits.LIVE_INPUT}} characters is processed on every change; a larger one a moment after you stop
typing. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Escape text for HTML {#tour.main}

1. Paste text. The characters that HTML treats as markup become references at once. {#step.main.paste}
2. With {{ui:scopes.nonAscii}}, every character outside ASCII becomes a number too. {#step.main.scope}
3. {{ui:formats.hex}} writes the numbers in hexadecimal. {#step.main.format}
4. {{kit:copy.copy}} puts the result on the clipboard. {#step.main.copy}

### Decode references {#tour.decode}

{{media.shot.decoded}}

1. Text that is already escaped gets escaped again, and a note says so. {#step.decode.again}
2. {{ui:options.decode}} gives the text back. A name the tool does not know stays as it is, and a note names it.
   {#step.decode.decode}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.encode}} escapes text for HTML. {{ui:options.decode}} turns references back into characters.
  {#setting.mode}
- {{ui:scopes.special}} replaces only the characters that HTML treats as markup. {{ui:scopes.nonAscii}} also writes every
  other character outside ASCII as a numeric reference, for a page or an email that must stay plain ASCII.
  {#setting.scope}
- How {{ui:scopes.nonAscii}} writes the numbers: `&#233;` or `&#xE9;`. {#setting.format}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
