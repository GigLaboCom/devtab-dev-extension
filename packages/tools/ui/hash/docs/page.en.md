---
title: Hash generator for MD5, SHA-1, SHA-256 and HMAC
description: 'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of text, hex, Base64 or a file, and their HMAC with your key. Compare with an expected hash. Nothing is sent.'
draft: true
keywords: [hash generator, sha256 hash, md5 hash, sha1 hash, sha512, hmac generator, checksum, file hash]
params:
  keyphrases: [hash generator, sha256 hash]
---

# Hash generator for MD5, SHA-1, SHA-256 and HMAC

{{facts.summary}}

{{media.demo}}

The Hash tool computes five hashes at once: MD5, SHA-1, SHA-256, SHA-384 and SHA-512. It hashes text, bytes written as
hex or Base64, or a file of any size. With {{ui:options.hmac}} on, it computes the HMAC of each with your key.

It works in the browser tab, offline. Neither the input nor the key is sent anywhere.

## How it works {#how}

Choose what {{ui:options.input}} is: {{ui:options.modeText}}, Hex, Base64 or {{ui:options.modeFile}}. Text is hashed
as UTF-8, exactly as it is in the field: spaces and line breaks are bytes too. The tool says so when the text ends
with a line break or starts or ends with a space. Text up to {{facts.limits.LIVE_BYTES}} bytes is hashed on every change; larger input waits for
a pause in typing. Text, hex and Base64 take up to {{facts.limits.MAX_INPUT_BYTES}} bytes.

A file is read in pieces in the background, with the percentage, the speed and the time left. Its size is not limited,
and its contents never go into the history.

Paste a hash you expect into {{ui:panes.compare}}: hex in any case or Base64, also with a file name after it as
checksum files write it. The row that matches is marked {{ui:compare.match}}.

MD5 and SHA-1 are not collision-resistant: use them only to compare with existing checksums.

## Step by step {#steps}

### Hash a text and check it {#tour.main}

1. Type or paste text: its five hashes appear at once. {#step.main.text}
2. A line break at the end is part of the hashed bytes, and the tool says so. {#step.main.newline}
3. Paste the expected hash into {{ui:panes.compare}}: the row that matches is marked. {#step.main.compare}
4. Copy the hash you need. {#step.main.copy}

### HMAC with a key {#tour.hmac}

{{media.shot.hmac}}

1. Type the message. {#step.hmac.text}
2. Turn on {{ui:options.hmac}}: the hashes wait for a key. {#step.hmac.on}
3. Type the key: each row shows its HMAC. {#step.hmac.key}

## Settings {#settings}

{{facts.settings}}

- How the input is read: as UTF-8 text, as bytes written in hex or Base64, or as a file. {#setting.inputFormat}
- How the hashes are written: hex in lower or upper case, or Base64. Changing it does not hash again.
  {#setting.output}
- Computes the HMAC of each algorithm with the key instead of the plain hash. The key itself is never saved.
  {#setting.hmac}
- How the HMAC key is read: as UTF-8 text, hex or Base64. {#setting.keyFormat}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
