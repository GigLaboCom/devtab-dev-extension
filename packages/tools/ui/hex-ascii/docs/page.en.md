---
title: Hex to text and text to hex converter
description: 'Turn text into hex bytes and hex back into text, in UTF-8, UTF-16 or ISO-8859-1. Spaced, C array or dump formats, a byte count, and nothing is sent.'
draft: true
keywords: [hex to text, text to hex, hex to ascii, ascii to hex, hex decoder, utf-8 to hex, hexdump]
params:
  keyphrases: [hex to text, text to hex]
---

# Hex to text and text to hex converter

{{facts.summary}}

{{media.demo}}

The Hex and Text tool shows the bytes of a text in hex and reads hex back as text. It counts the bytes, says where the
bytes are not valid in the chosen encoding, and shows control characters as symbols.

It works in the browser tab, offline: nothing you paste is sent anywhere.

## How it works {#how}

In {{ui:options.toHex}} mode the text is turned into bytes in the chosen {{ui:options.encoding}} and written in hex in
the chosen {{ui:options.format}}. The text is taken as it is, without trimming; a line break is the byte `0a`.

In {{ui:options.toText}} mode the tool reads hex in many shapes: `48656c6c6f`, `48 65 6c`, `0x48, 0x65`, `\x48\x65`, a
C array with its braces. Spaces, commas and line breaks separate bytes. An error names the line and the column. Bytes
that are not valid in the encoding are shown as U+FFFD, and a note names the first one.

{{ui:options.swap}} puts the result into the input and turns the direction around. The result follows every edit up to
{{facts.limits.LIVE_INPUT}} characters; a larger input is converted after a short pause.

## Step by step {#steps}

### Text to hex and back {#tour.main}

1. Type text: its bytes appear in hex, with their count. {#step.main.text}
2. {{ui:options.format}} writes the bytes spaced, with colons, as a C array or as a dump. {#step.main.format}
3. {{ui:options.swap}} reads the hex back as text. {#step.main.swap}
4. Copy the result. {#step.main.copy}

### Bytes from another encoding {#tour.encoding}

{{media.shot.not-utf8}}

1. {{ui:options.toText}} reads bytes written in hex. {#step.encoding.direction}
2. A byte that is not UTF-8 shows as U+FFFD, and a note names its place. {#step.encoding.bytes}
3. In ISO-8859-1 every byte is one character. {#step.encoding.latin1}

## Settings {#settings}

{{facts.settings}}

- Whether the tool turns text into hex or hex into text. {{ui:options.swap}} changes it too. {#setting.mode}
- How text becomes bytes and back. One encoding serves both directions. {#setting.encoding}
- How {{ui:options.toHex}} writes the bytes: together, spaced, with colons or commas, as a C array, as `\x` escapes,
  or as a dump with offsets and text. {#setting.format}
- Writes the hex digits in upper case. {#setting.uppercase}
- Breaks the hex into lines of so many bytes. Not used by {{ui:formats.dump}}, which always has 16. {#setting.bytesPerLine}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Why does the text show � instead of some characters? {#faq.replacement}

The bytes are not valid text in the chosen {{ui:options.encoding}}. Each invalid sequence is shown as U+FFFD, the
replacement character, and a note names the byte where the trouble starts. In UTF-8 it may be text written in another
encoding, such as `e9` for é in ISO-8859-1, or a character cut in the middle
([RFC 3629, section 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)). In UTF-16 it is an unpaired surrogate or an
odd last byte ([RFC 2781, section 2](https://www.rfc-editor.org/rfc/rfc2781.html#section-2)). Choose ISO-8859-1 to see every
byte as one character.

### What forms of hex can it read? {#faq.input}

Digits together (`48656c6c6f`) or in groups, with `0x` before each byte or a whole run, `\x` escapes, and a C array with
its braces. Spaces, line breaks, commas, colons, semicolons, hyphens and brackets separate bytes, and the forms can be
mixed; upper and lower case are both read. The output of `xxd` or `hexdump -C` is not: {{ui:errors.dump}}

### What do the error messages mean? {#faq.errors}

Each error names the line and the column.

- A character is not a hex digit: a typo, or a letter after `f`. A character nobody can see is named by its code point,
  such as U+200B.
- An odd number of hex digits: a group lacks half of a byte, and the error quotes the group.
- {{ui:errors.prefixEmpty}}, {{ui:errors.escapeEmpty}}: a prefix with nothing after it.
- In {{ui:options.toHex}}, a character is not in ISO-8859-1: that encoding has only the first 256 code points. Choose
  UTF-8 or UTF-16 for it.

### What is the difference between hex and text? {#faq.bytes}

Text is characters; a file or a message holds bytes, and hex writes each byte as two digits from `00` to `ff`. An
encoding maps one to the other. An ASCII character ([RFC 20](https://www.rfc-editor.org/rfc/rfc20.html)) is one byte in
UTF-8 and in ISO-8859-1: `H` is `48`. Other characters take two to four bytes in UTF-8, so `é€😀` is 9 bytes. In UTF-16
every character takes two or four. The tool counts the bytes under the hex.

### Which encoding should I choose? {#faq.encodings}

The one the bytes were written in. UTF-8 ([RFC 3629](https://www.rfc-editor.org/rfc/rfc3629.html)) is the default. UTF-16
LE and BE ([RFC 2781](https://www.rfc-editor.org/rfc/rfc2781.html)) differ in the order of the two bytes of each code unit;
{{ui:options.toHex}} writes them with no byte order mark. ISO-8859-1 makes each byte one character, byte for code
point; it is not windows-1252, which browsers mean by the label `latin1`
([MDN: encodings](https://developer.mozilla.org/en-US/docs/Web/API/Encoding_API/Encodings)). {{ui:options.toText}}
keeps a byte order mark at the start and says {{ui:notes.bom}}

### Why do some characters show as symbols? {#faq.controls}

They are control characters, such as NUL, a carriage return or DEL, which have no shape of their own. The result shows
them as symbols such as ␀ and ␍, and a note says how many; tabs and line feeds stay as they are. C1 control characters
(U+0080 to U+009F) have no symbols and stay invisible. {{kit:copy.copy}} and {{ui:options.swap}} take the real
characters, not the symbols.

### Can it convert a hex number to decimal? {#faq.number}

No: it reads hex as bytes of text. {{tool:number-base}} converts a number between hex, decimal and other bases.

### How large an input can it take? {#faq.limits}

{{ui:options.toHex}} takes up to {{facts.limits.MAX_TEXT_INPUT}} characters; more, and the tool says
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} {{ui:options.toText}} takes up to {{facts.limits.MAX_HEX_INPUT}} characters; more:
{{ui:errors.hexTooLarge max=MAX_HEX_INPUT}} The result follows every edit up to {{facts.limits.LIVE_INPUT}} characters, and a larger
input is converted {{facts.limits.SETTLE_MS}} ms after the last edit.

### Is what I paste sent anywhere? {#faq.sent}

No. The tool converts in the browser tab, and its code makes no network request, so it works offline too. With Pro,
the history keeps the text or the hex you typed, with the options and the result, in this browser. They are kept in
clear: a master password does not encrypt them. An input over the limits is not kept.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
