---
title: JSON formatter & validator, Chrome extension
description: 'JSON beautifier online and Chrome extension: format, validate, minify JSON. Numbers and key order stay as written, and nothing you paste leaves your computer.'
keywords: [json formatter, json validator, json beautifier, minify json, sort json keys, jsonc]
params:
  keyphrases: [json formatter, json validator]
---

# JSON formatter and validator — also a Chrome extension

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

## Use it as a Chrome extension {#extension}

DevTab.Dev is an extension for Chrome, Edge and Firefox, and this JSON formatter is one of its tools. Installed from the Chrome Web Store, Microsoft Edge Add-ons or Firefox Add-ons, it opens in a browser tab without this site, works offline and keeps JSON on your computer.

## Questions and answers {#faq}

### Why is my JSON invalid? {#faq.invalid}

The tool names the line and the column of the first error and says what is wrong; press the error to put the caret
there. The usual causes, in the tool's words:

- {{logic:trailing comma}}: a comma after the last item of an object or an array. JSON has none
  ([RFC 8259, sections 4 and 5](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- {{logic:strings must be in double quotes}} or {{logic:property names must be in double quotes}}: single quotes are
  JavaScript, not JSON ([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)).
- {{logic:expected a property name in double quotes}}: a key without quotes.
- {{ui:messages.commentsNotAllowed}}: a comment.

### What do the other error messages mean? {#faq.messages}

- {{logic:unexpected end of input}}: the text stops before an object, an array or a string is closed.
- {{logic:unexpected text after the JSON value: several values, one per line, are JSON Lines, which this tool does not read}}:
  the tool reads one JSON value.
- {{logic:leading zeros are not allowed}}: a number such as `01`
  ([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{logic:empty input}}: there is nothing, or only spaces and line breaks.
- A character you cannot see, such as a no-break space copied from a web page, is named by its code point and
  {{logic:(an invisible character)}}.
- {{ui:messages.notUtf8}}: a file must be UTF-8 ([RFC 8259, section 8.1](https://www.rfc-editor.org/rfc/rfc8259.html#section-8.1)).

### Can JSON have comments? {#faq.comments}

Not strict JSON: [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) has no comments, and the tool says
{{ui:messages.commentsNotAllowed}}. Files such as tsconfig.json are JSON with comments and trailing commas. With
{{ui:options.allowComments}} on, the tool says {{ui:messages.validWithComments}}, and the result is strict JSON without
the comments and the trailing commas; a note says how many were removed.

### Will it change my numbers or the order of keys? {#faq.numbers}

No. Numbers are copied as written, so `12345678901234567890` is not rounded and `1.0` stays `1.0`. When a number cannot
be held exactly by a double, a note says that `JSON.parse` in JavaScript would change it
([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). Keys keep their order unless
{{ui:options.sortKeys}} is on. A key that repeats is kept and reported: parsers disagree on which one wins
([RFC 8259, section 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).

### What is the difference between {{ui:options.format}} and {{ui:options.minify}}? {#faq.modes}

{{ui:options.format}} prints the JSON with indentation: {{facts.defaults.indent}} by default, or {{ui:indents.spaces4}}
or {{ui:indents.tab}} in {{ui:options.indent}}. {{ui:options.minify}} removes every space and line break the syntax does
not need and gives one line. Both check the JSON the same way and copy numbers, strings and their escapes as written.

### How large a JSON can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:messages.tooLarge max=MAX_INPUT}} A file of
more bytes than that is not read: {{ui:messages.fileTooLarge max=MAX_INPUT}} Up to {{facts.limits.LIVE_INPUT}}
characters are checked on every change. A larger input says {{ui:messages.large}}, and is
processed in a background worker, so the page keeps answering. Nesting deeper than {{facts.limits.MAX_DEPTH}} levels
stops the check.

### Is the JSON I paste sent anywhere? {#faq.sent}

No. The tool formats and checks in the browser tab, and its code makes no network request, so it works offline too.
With Pro, the history keeps what you work on in this browser, and keeps JSON in clear: a master password does not
encrypt it.

### Can it validate JSON against a schema? {#faq.schema}

No, this tool checks the syntax only. {{tool:json-schema}} checks JSON against a JSON Schema.

### Which standard does it follow? {#faq.standard}

[RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html), the JSON standard. Its notes name the sections they rest on: a
byte order mark at the start is skipped with {{ui:notes.bom}}

### Is there a JSON formatter Chrome extension? {#faq.extension}

Yes: DevTab.Dev. Add it to Chrome from the Chrome Web Store, to Edge from Microsoft Edge Add-ons or to Firefox from Firefox Add-ons, and the same JSON formatter opens from the new tab, offline, with nothing sent anywhere.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
