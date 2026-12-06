---
title: Decompress gzip, zlib, zstd and brotli offline
description: 'Decompress gzip, zlib, deflate, zstd or brotli from Base64, hex or a file, and compress text for tests. It all runs in your browser tab: nothing is uploaded.'
draft: true
keywords: [gzip decompress, gunzip, decompress base64 gzip, zlib inflate, zstd decompress, brotli decode, gzip compress]
params:
  keyphrases: [gzip decompress, decompress base64 gzip]
---

# Decompress gzip, zlib, zstd and brotli offline

{{facts.summary}}

{{media.demo}}

The tool opens compressed values found in a log, a cookie, a message queue or a response body (`H4sI…`, `eJz…`,
`KLUv/…`) and shows what is inside, with the sizes before and after. It also goes the other way and prepares such a
value for a test.

It works in the browser tab, offline. Neither the input nor the result is sent anywhere.

## How it works {#how}

In {{ui:options.decompress}} mode, paste Base64 or hex into {{ui:panes.input}}, or give it a file: choose
{{ui:inputs.file}} and drop one, or paste a file anywhere on the page. With the format on {{ui:formats.auto}}, gzip,
zlib and zstd are recognised by their first bytes. Raw deflate and brotli have no signature: choose them in
{{ui:options.format}}.

The result is shown as text when its bytes are UTF-8 text, otherwise in hex; {{ui:options.view}} switches between
them. The line under the panes gives the format, the sizes and the ratio, and for gzip the fields of its header follow.
When the result is compressed data itself, {{ui:buttons.decompressAgain}} opens it the same way.

A result too large to show is previewed, and {{ui:buttons.save}} writes it to a file as it is made. The work runs in
background workers, so the page keeps answering. The tool stops at {{facts.limits.MAX_OUTPUT}} bytes of output, so a
decompression bomb cannot fill the memory.

In {{ui:options.compress}} mode, text, hex, Base64 or a file becomes gzip, zlib, raw deflate, zstd or brotli, shown in
Base64 or hex. The same input always gives the same bytes: the gzip header carries no name and no time unless you ask
for them.

## Step by step {#steps}

### Decompress a gzip value {#tour.main}

1. Paste Base64. gzip is recognised by its first bytes, and the text inside is shown. {#step.main.paste}
2. The gzip header: no file name and no time here, written on Unix. {#step.main.header}
3. {{kit:copy.copy}} puts the text on the clipboard. {#step.main.copy}

### Brotli has no signature {#tour.brotli}

{{media.shot.not-recognised}}

1. brotli has no signature, so the format is not recognised. {#step.brotli.paste}
2. Choose brotli in {{ui:options.format}}: the text appears. {#step.brotli.choose}

### Compress text {#tour.compress}

1. Switch to {{ui:options.compress}}. {#step.compress.direction}
2. Enter text: the gzip data appears in Base64, with its sizes. {#step.compress.text}

## Settings {#settings}

{{facts.settings}}

- Which way the tool works. Each direction keeps its own input. {#setting.direction}
- {{ui:options.decompress}}: the format of the data. {{ui:formats.auto}} reads the first bytes. {#setting.dFormat}
- {{ui:options.compress}}: the format to write. {#setting.cFormat}
- zstd only: a higher level gives smaller data and takes longer. {#setting.zstdLevel}
- brotli only: a higher quality gives smaller data and takes longer. {#setting.brotliQuality}
- gzip of a file only: writes the file's name and modification time into the header, as gzip does by default.
  {#setting.keepName}
- {{ui:options.decompress}}: how the input is written, or a file. {#setting.dInput}
- {{ui:options.compress}}: how the input is written, or a file. {#setting.cInput}
- {{ui:options.decompress}}: how the result is shown. Text when its bytes are UTF-8 text, otherwise hex, unless you
  choose. {#setting.view}
- {{ui:options.compress}}: how the compressed bytes are written. {#setting.encoding}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Why does it say the format is not recognised? {#faq.unrecognised}

{{ui:formats.auto}} looks only at the first bytes: gzip starts with `1f 8b`
([RFC 1952, section 2](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)), zlib with a two-byte header whose check
holds ([RFC 1950, section 2](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)), zstd with `28 b5 2f fd`
([RFC 8878, section 3.1.1](https://www.rfc-editor.org/rfc/rfc8878.html#section-3.1.1)). Raw deflate and brotli start with
no such bytes, so the tool says {{ui:errors.notRecognised}} Choose the format in {{ui:options.format}}. If the input is
written the other way, the tool says {{ui:hints.base64}} or {{ui:hints.hex}}

### What do H4sI, eJz and KLUv/ at the start mean? {#faq.prefixes}

They are the first bytes of a format written in Base64. gzip's `1f 8b 08` becomes `H4sI`, zlib's usual header `78 9c`
becomes `eJ`, as in `eJz…`, and zstd's `28 b5 2f fd` becomes `KLUv/`. Paste such a value with
{{ui:options.inputEncoding}} on Base64 and {{ui:formats.auto}} finds the format.

### What is the difference between gzip, zlib and raw deflate? {#faq.wrappers}

All three hold the same deflate data ([RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html)). Raw deflate is that data
alone. zlib adds a two-byte header and an Adler-32 checksum at the end
([RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html#section-2)). gzip adds a longer header, which can carry a file name
and a time, and a CRC-32 and the length at the end ([RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html#section-2)); the
tool shows the header's fields under the result. The HTTP coding called `deflate` is zlib, not raw deflate
([RFC 9110, section 8.4.1.2](https://www.rfc-editor.org/rfc/rfc9110.html#section-8.4.1.2)).

### What do the error messages mean? {#faq.messages}

- {{ui:errors.truncated}} zstd and brotli say it in their own words: {{ui:errors.zstdTruncated}}
  {{ui:errors.brotliTruncated}}
- {{ui:errors.gzipCrc}} {{ui:errors.gzipLength}} {{ui:errors.zlibAdler}} {{ui:errors.zstdChecksum}} The checksum
  at the end is the format's own check that the data came through whole.
- {{ui:errors.invalidDeflate}}
- {{ui:errors.notGzip}} {{ui:errors.notZstd}} The format was chosen by hand, and the data starts otherwise.
- A zlib stream may need a preset dictionary that is not part of the data; the tool names its id and cannot go on.
- An error in the Base64 or the hex names the line and the column of the first wrong character.

### Why did the decompression stop? {#faq.bomb}

Small compressed data can unpack to an enormous result. The tool stops at {{facts.limits.MAX_OUTPUT}} bytes of output
and says how much input gave that much output, and at what ratio, so a page never fills the memory. For the same
reason it refuses a zstd frame that asks for a large window: {{ui:errors.zstdWindow}}

### Why is the result shown in hex and not as text? {#faq.hex}

The result is shown as text only when its bytes are valid UTF-8; otherwise it is hex, and a note says from which byte
it is not text, or where a NUL byte is. {{ui:options.view}} shows it as text, hex or Base64 anyway. When the result is
compressed data itself, a note says so and {{ui:buttons.decompressAgain}} opens it.

### Can I choose the compression level? {#faq.level}

For zstd, choose its {{ui:options.level}}, {{facts.defaults.zstdLevel}} by default; for brotli, its
{{ui:options.quality}}, {{facts.defaults.brotliQuality}} by default. gzip, zlib and raw deflate are made by the
browser's [CompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream/CompressionStream), which takes
no level. The same input always gives the same bytes: the gzip header carries no name and no time unless
{{ui:options.keepName}} is on.

### How large an input can it take? {#faq.limits}

In the text field, up to {{facts.limits.MAX_TEXT_INPUT}} characters; above that the tool says
{{ui:errors.textTooLarge max=MAX_TEXT_INPUT}} A file has no such limit: it is read a piece at a time. The output stops at
{{facts.limits.MAX_OUTPUT}} bytes. Brotli compression is the exception: {{ui:errors.brotliTooLarge}} Up to
{{facts.limits.LIVE_INPUT}} characters the result follows every change; a larger input is worked on when you stop
typing.

### Is my data uploaded anywhere? {#faq.sent}

No. The tool decompresses and compresses in the browser tab, in background workers; the zstd and brotli code is part of
the tool, and its code makes no network request, so it works offline too. With Pro, the history keeps in this browser
what you decompressed or compressed, the format, the options and the sizes, in clear: a master password does not
encrypt them. An input over {{facts.limits.MAX_KEPT_INPUT}} bytes, a file's name and the result are never kept.

### Which standards does it follow? {#faq.standards}

[RFC 1951](https://www.rfc-editor.org/rfc/rfc1951.html) (deflate), [RFC 1950](https://www.rfc-editor.org/rfc/rfc1950.html)
(zlib), [RFC 1952](https://www.rfc-editor.org/rfc/rfc1952.html) (gzip), [RFC 8878](https://www.rfc-editor.org/rfc/rfc8878.html)
(zstd) and [RFC 7932](https://www.rfc-editor.org/rfc/rfc7932.html) (brotli). Several gzip members are decompressed one after
another, and bytes after the end of the data are ignored with a note.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
