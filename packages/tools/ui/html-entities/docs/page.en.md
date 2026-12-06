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

## Questions and answers {#faq}

### Which characters does it escape? {#faq.which}

{{ui:options.encode}} always replaces `&` with `&amp;`, `<` with `&lt;`, `>` with `&gt;`, `"` with `&quot;` and `'`
with `&#39;`: `<` starts a tag, `&` starts a reference, and the quotes end an attribute value
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). Every other
character stays as it is. With {{ui:scopes.nonAscii}}, every character outside ASCII becomes a number as well, for a
page or an email that must stay plain ASCII; the controls U+0080–U+009F stay as they are, and a note counts them,
because HTML has no reference for them.

### Why `&#39;` and not `&apos;`? {#faq.apos}

`&apos;` is not in HTML 4 ([HTML 4.01, character entity references](https://www.w3.org/TR/html401/sgml/entities.html)),
while XML has it ([XML 1.0, section 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)); `&#39;` is read by every
HTML and XML. Beyond the five, {{ui:options.encode}} writes numbers, never names: a character often has several names,
and a number is read by HTML and XML alike. {{ui:options.decode}} reads `&apos;` too.

### Is the result safe to put into a page? {#faq.safe}

In the text of an element and in an attribute value in double or single quotes, yes: the five characters that HTML
treats as markup are all replaced, so the text cannot open a tag, start a reference or end the value. The tool does not
know where the text goes, and escapes for these two places only.

### Why does `&copy 2024` decode without a semicolon? {#faq.semicolon}

Browsers read 106 old names without the semicolon, and {{ui:options.decode}} reads text as a browser reads the text
of a page: `&copy 2024` is `© 2024`, and `&notin` is `¬in`, the longest old name that fits. Other names need the
semicolon: `&hellip` stays as it is. So a link written in page text as `?a=1&copy=2` reads `?a=1©=2`: write `&` in
an address as `&amp;`.

### Why is a reference left as it is? {#faq.unknown}

{{ui:options.decode}} knows every named reference of the HTML Standard, 2,125 names. A name it does not know is kept as
written, and a note under the result lists it. Names are case-sensitive: `&eacute;` is `é`, `&Eacute;` is `É`, and
`&EACUTE;` is not a name. A misspelling such as `&nbps;` stays too.

### Why do I still see `&amp;` after decoding? {#faq.again}

The text was escaped twice: `&amp;amp;` decodes once, as a browser does, to `&amp;`. Paste the result into
{{ui:panes.input}} and decode it again. The other way, if you encode text that already has references, the tool
says {{ui:notes.encodedAgain}}

### What is the difference between {{ui:formats.decimal}} and {{ui:formats.hex}}? {#faq.numbers}

Only the way the number is written: `é` is `&#233;` in {{ui:formats.decimal}} and `&#xE9;` in {{ui:formats.hex}},
without leading zeros and with capital letters. Both mean the same character
([MDN: Character reference](https://developer.mozilla.org/en-US/docs/Glossary/Character_reference)). A character
outside the Basic Multilingual Plane, such as an emoji, is one reference, never two halves of a surrogate pair.

### Why does `&#150;` decode to a dash? {#faq.c1}

A number from 128 to 159 is read as the Windows-1252 character with that code, as a browser reads it (the five codes
Windows-1252 leaves empty stay controls): `&#128;` is `€` and `&#150;` is `–`. A number that is not a character — 0, a
surrogate, or one past U+10FFFF — becomes `�`.

### Is the text I paste sent anywhere? {#faq.sent}

No. The tool encodes and decodes in the browser tab, its code makes no network request, and the table of names comes
with the extension, so it works offline. With Pro, the history keeps the text and the result in this browser, in clear:
a master password does not encrypt it.

### How large a text can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:errors.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters the result follows every change; a larger text is processed a moment after you
stop typing.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
