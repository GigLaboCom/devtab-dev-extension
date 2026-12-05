---
title: Hash generator for MD5, SHA-256 and HMAC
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
- Computes the HMAC of each algorithm with the key instead of the plain hash. The saved settings never include the
  key; only the history keeps it, encrypted, when a master password is set. {#setting.hmac}
- How the HMAC key is read: as UTF-8 text, hex or Base64. {#setting.keyFormat}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Questions and answers {#faq}

### Can a hash be decrypted or reversed? {#faq.reverse}

No. A hash is not encryption: there is no key and nothing to decrypt, and this tool only computes hashes. The SHA-2
algorithms are called secure because it is computationally infeasible to find a message that gives a known digest
([RFC 6234, section 1](https://www.rfc-editor.org/rfc/rfc6234.html#section-1)). A hash of a short or common password can
still be found by hashing guesses until one matches, so a password needs a slow password hash: {{tool:password-hash}}
makes bcrypt, Argon2, scrypt and PBKDF2 hashes.

### Are {{logic:MD5}} and {{logic:SHA-1}} still safe to use? {#faq.weak}

For checksums, yes; for security, no. The tool says {{ui:notes.weak}} The published attacks on both show that they
should not be used where collision resistance is needed, that is where two inputs with one hash would do harm, such as
signatures ([RFC 6151, section 2](https://www.rfc-editor.org/rfc/rfc6151.html#section-2),
[RFC 6194, section 1](https://www.rfc-editor.org/rfc/rfc6194.html#section-1)). A checksum that guards only against errors
is still an acceptable use of {{logic:MD5}} ([RFC 6151, section 1](https://www.rfc-editor.org/rfc/rfc6151.html#section-1)).
For anything new, use {{logic:SHA-256}} or longer.

### Why is my hash different from sha256sum or another tool? {#faq.different}

Because the bytes differ. The tool hashes the text exactly as it is in the field, as UTF-8, with nothing added,
trimmed or normalized. `echo` in a shell adds a line break, which is a byte too; the tool says
{{ui:messages.trailingNewline}} or {{ui:messages.edgeSpace}} when the text has such a byte at its edge. Text that looks
like hex or Base64 is hashed as characters: to hash the bytes it stands for, set {{ui:options.input}} to Hex or Base64.
A hash in Base64 and the same hash in hex are the same bytes written two ways.

### How do I verify a downloaded file's checksum? {#faq.checksum}

Set {{ui:options.input}} to {{ui:options.modeFile}} and choose the file, then paste the published hash into
{{ui:panes.compare}}. It takes hex in any case, also with colons between the bytes, Base64, and a line of a checksum
file as `sha256sum` (the hash, then the file name) or BSD (`SHA256 (file) = …`) write it. The row whose hash matches is
marked {{ui:compare.match}}; otherwise the tool says {{ui:compare.noMatch}} The file is read in pieces in the
background, with the percentage, the speed and the time left, and its size is not limited.

### What is {{ui:options.hmac}}, and how is it different from a hash? {#faq.hmac}

HMAC is a hash computed with a secret key ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)): only someone who has
the key can compute it, so it shows that a message comes from a holder of the key and was not changed. A plain hash
anyone can compute. With {{ui:options.hmac}} on, every row shows the HMAC of its algorithm; until you type a
{{ui:options.key}}, the rows say {{ui:messages.enterKey}} {{ui:options.keyFormat}} says how the key is read: as UTF-8
text, hex or Base64. A JWT signed with HS256 carries the HMAC of {{logic:SHA-256}}: {{tool:jwt}} checks one with its
secret.

### Why is a {{logic:SHA-256}} hash 64 characters long? {#faq.length}

A {{logic:SHA-256}} digest is 32 bytes, and hex writes each byte as two digits. The digests are 16 bytes for
{{logic:MD5}}, 20 for {{logic:SHA-1}}, 32 for {{logic:SHA-256}}, 48 for {{logic:SHA-384}} and 64 for
{{logic:SHA-512}}: 32, 40, 64, 96 and 128 hex digits. {{ui:options.output}} writes them as hex in lower or upper case,
or as Base64 with padding ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), shorter: 44
characters for {{logic:SHA-256}}. Changing it does not hash again.

### What is the hash of an empty string? {#faq.empty}

With nothing in the field, the tool says {{ui:messages.empty}} and shows the hashes of zero bytes: for
{{logic:SHA-256}} `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`, for {{logic:MD5}}
`d41d8cd98f00b204e9800998ecf8427e` ([RFC 1321, appendix A.5](https://www.rfc-editor.org/rfc/rfc1321.html#appendix-A.5)). If
you see one of these where you expected the hash of something, the input was empty. An empty file gives the same.

### How large an input can it hash? {#faq.limits}

Text, hex and Base64 up to {{facts.limits.MAX_INPUT_BYTES}} bytes; above that the tool says {{ui:messages.tooLarge}}
Up to {{facts.limits.LIVE_BYTES}} bytes are hashed on every change, a larger input after a pause in typing. A file has
no limit: it is read a piece at a time, so a file of several gigabytes takes no more memory than a small one, and
{{ui:messages.cancel}} stops it.

### Is what I hash sent anywhere? {#faq.sent}

No. The tool computes the hashes in the browser tab: {{logic:SHA-1}} and SHA-2 of a text with the browser's Web Crypto,
{{logic:MD5}} and every hash of a file with WebAssembly built into the tool. Its code makes no network request, so it
works offline too. With Pro, the history keeps what you hash only with a master password, encrypted, and never a
file's contents; without a master password it keeps nothing. The saved options never include the key.

### Which algorithms and standards does it use? {#faq.standards}

{{logic:MD5}} ([RFC 1321](https://www.rfc-editor.org/rfc/rfc1321.html)), {{logic:SHA-1}}
([RFC 3174](https://www.rfc-editor.org/rfc/rfc3174.html)), {{logic:SHA-256}}, {{logic:SHA-384}} and {{logic:SHA-512}}
([RFC 6234](https://www.rfc-editor.org/rfc/rfc6234.html)), all five at once, and their HMAC
([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)). They are tested on the examples of these RFCs and on the HMAC
test cases of [RFC 2202](https://www.rfc-editor.org/rfc/rfc2202.html) and [RFC 4231](https://www.rfc-editor.org/rfc/rfc4231.html).
SHA-224, SHA-3 and CRC32 are not among them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
