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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
