---
title: Base64 encoder and decoder, also URL-safe
description: 'Encode text to Base64 or decode it back, in the standard or the URL-safe alphabet, with or without padding. It all happens in the tab: nothing is sent.'
draft: true
keywords: [base64 encode, base64 decode, base64url, url-safe base64, base64 converter, decode base64 to text]
params:
  keyphrases: [base64 encode, base64 decode]
---

# Base64 encoder and decoder

{{facts.summary}}

{{media.demo}}

The Base64 tool turns text into Base64 and Base64 back into text. The text is taken as UTF-8, so any language and any
emoji come back the same.

It works in the browser tab, offline: neither the text nor the Base64 is sent anywhere.

## How it works {#how}

In {{ui:options.encode}} mode, type or paste text into {{ui:panes.input}}; the Base64 appears in {{ui:panes.result}}
as you type. Choose the {{ui:options.alphabet}}, whether to add {{ui:options.padding}}, and a {{ui:options.lineLength}}
if the Base64 should be cut into lines.

In {{ui:options.decode}} mode there is nothing to choose: the tool takes both alphabets, with or without padding, and
skips spaces and line breaks, so a block copied from a PEM file decodes whole. An error names the line and the column of
the first wrong character, and the result stays empty. Bytes that are not UTF-8 text are shown as hex, and a note says
so.

{{ui:options.swap}} moves the result into the input and turns to the other mode. Input of up to
{{facts.limits.LIVE_INPUT}} characters is worked on as you type, a larger one a moment after you stop. The tool takes up
to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Encode, make it URL-safe, decode back {#tour.main}

1. Paste text: it is encoded at once. {#step.main.paste}
2. {{ui:options.urlSafe}} writes `-` and `_` instead of `+` and `/`, and turns {{ui:options.padding}} off.
   {#step.main.alphabet}
3. {{ui:options.swap}} decodes the result: the same text comes back. {#step.main.swap}

### Decode, and a wrong character {#tour.decode}

{{media.shot.error}}

1. In {{ui:options.decode}} mode, paste Base64: the text appears. {#step.decode.paste}
2. An `=` where no padding belongs: the error names the line and the column. {#step.decode.padding}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.encode}} turns text into Base64, {{ui:options.decode}} turns Base64 back into text. {#setting.mode}
- {{ui:options.standard}} uses `+` and `/`. {{ui:options.urlSafe}} uses `-` and `_`, which can stand in a web address
  or a file name without escaping. Changing it also sets {{ui:options.padding}} the way that alphabet usually has it.
  {#setting.alphabet}
- Adds `=` at the end so the length is a multiple of four. {#setting.padding}
- Cuts the Base64 into lines of 64 characters (as in PEM files) or 76 (as in email), or leaves it on one line.
  {#setting.lineLength}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Is Base64 encryption? {#faq.encryption}

No. Base64 writes bytes with 64 printable characters, and anyone can turn it back without a key: paste
`YWRtaW46c2VjcmV0` in {{ui:options.decode}} mode and `admin:secret` appears. The standard says so: Base64 hides
easily recognized information such as passwords from the eye, but gives no confidentiality
([RFC 4648, section 12](https://www.rfc-editor.org/rfc/rfc4648.html#section-12)).

### Is the text I paste sent anywhere? {#faq.sent}

No. The tool encodes and decodes in the browser tab, and its code makes no network request, so it works offline too.
With Pro, the history keeps the text or Base64, the options and the result in this browser, in clear: a master password
does not encrypt them. An input larger than the tool takes is not kept.

### What is the difference between {{ui:options.standard}} and {{ui:options.urlSafe}}? {#faq.alphabets}

Only two characters. {{ui:options.standard}} uses `+` and `/`
([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)); {{ui:options.urlSafe}}, also called
base64url, uses `-` and `_`, which can stand in a web address or a file name without escaping
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)). The parts of a JSON Web Token are base64url
([RFC 7515, section 2](https://www.rfc-editor.org/rfc/rfc7515.html#section-2)). Choosing an
alphabet also sets {{ui:options.padding}}: on for {{ui:options.standard}}, off for {{ui:options.urlSafe}}. In
{{ui:options.decode}} mode the tool takes both alphabets, even mixed in one input.

### What is the = at the end, and can I leave it out? {#faq.padding}

Base64 turns every 3 bytes into 4 characters. When the last group has only 1 or 2 bytes, it ends with `==` or `=` so
the length is a multiple of four ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)). Padding can
be left out where the length is known some other way, as base64url in addresses usually does
([RFC 4648, sections 3.2 and 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.2)). {{ui:options.padding}} decides it
when encoding; decoding takes Base64 with or without it.

### What do the error messages mean? {#faq.messages}

An error names the line and the column of the first wrong character, and the result stays empty.

- {{ui:errors.misplacedPadding}}: an `=` stands before the end, or the length with it is not a multiple of four. Typing
  `=` after `YWRtaW46c2VjcmV0` gives it at line 1, column 17.
- {{ui:errors.oneTooMany}}: one character is left over after the groups of four. One character holds 6 bits, less than
  a byte ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), so a character was lost or added.
- An invalid character, quoted: it is in neither alphabet, and Base64 must be refused then
  ([RFC 4648, section 3.3](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.3)). Spaces, tabs and line breaks are
  skipped; a character you cannot see, such as a no-break space, is named by its code point (`U+00A0`).
- {{ui:errors.dataUrl}} The input starts with `data:`; {{tool:base64-image}} shows the image in it.

### Why is the result shown as hex? {#faq.hex}

The decoded bytes are not UTF-8 text: an image, an archive, a key, or a broken UTF-8 sequence. The tool shows them
as hex, and a note says so and counts the bytes. {{tool:base64-file}} saves such bytes as a file. When the text starts
with a byte order mark, it stays in the text and the tool says {{ui:messages.bom}}

### Does it work with emoji and text in any language? {#faq.unicode}

Yes. The text is taken as UTF-8 both ways, so any language and any emoji come back the same after a round trip. A lone
surrogate, half of a character that UTF-8 cannot write, is encoded as U+FFFD, the replacement character.

### Why cut Base64 into lines of 64 or 76 characters? {#faq.lines}

Some formats ask for it: PEM files use lines of 64 characters and MIME email lines of 76. Elsewhere Base64 should have
no line breaks ([RFC 4648, section 3.1](https://www.rfc-editor.org/rfc/rfc4648.html#section-3.1)), so
{{ui:options.lineLength}} is {{facts.defaults.lineLength}} by default. Decoding skips line breaks, so a block copied
from a PEM file decodes whole.

### How long a text can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:messages.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters are worked on as you type, a larger input a moment after you stop.

### Which standard does it follow? {#faq.standard}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html): Base64 in section 4, base64url in section 5, padding in section
3.2. The tool's tests check the standard's test vectors
([section 10](https://www.rfc-editor.org/rfc/rfc4648.html#section-10)) both ways, in both alphabets.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
