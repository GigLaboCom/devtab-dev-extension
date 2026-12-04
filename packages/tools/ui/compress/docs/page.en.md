---
title: Decompress gzip, zlib, zstd and brotli online
description: 'Decompress gzip, zlib, deflate, zstd or brotli from Base64, hex or a file, and compress text for tests. It all runs in your browser tab: nothing is uploaded.'
draft: true
keywords: [gzip decompress, gunzip online, decompress base64 gzip, zlib inflate, zstd decompress, brotli decode, gzip compress]
params:
  keyphrases: [gzip decompress, decompress base64 gzip]
---

# Decompress gzip, zlib, zstd and brotli online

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
