---
title: Base64 file encoder and decoder, Base64 to PDF
description: 'Turn any file into Base64 or a data URI, and Base64 back into a file. The tool names the type by its bytes, and the file never leaves your computer.'
draft: true
keywords: [base64 file, file to base64, base64 to file, data uri, decode base64 to file, base64 pdf]
params:
  keyphrases: [file to base64, base64 to file]
---

# Base64 file encoder and decoder, Base64 to PDF

{{facts.summary}}

{{media.demo}}

Base64 File encodes a file of any kind as Base64 or as a data URI, and turns Base64 back into a file you can save. It is
for a certificate, an archive, a PDF or a font that has to go into JSON, YAML, an environment variable or a Kubernetes
secret, or that came out of one.

It works in the browser tab, offline. The file is read on your computer and is never sent anywhere. What is decoded is
never shown, run or loaded: it is only named and saved.

## How it works {#how}

In {{ui:options.encode}} mode, drop a file on the page, paste it, or press {{ui:drop.choose}}. The tool names its type
by its first bytes; when the bytes say nothing, by the file's extension. It shows the type, the size and the length of
the Base64, and the Base64 in {{ui:panes.result}}. A name that does not match the bytes, such as a PDF called
photo.png, gets a note.

In {{ui:options.decode}} mode, paste Base64 in either alphabet, with or without padding and line breaks, a data URI or a
PEM block, or open a text file with {{ui:buttons.openTextFile}}. The tool names the type and the size of the bytes and
suggests a {{ui:options.fileName}} with the right extension; {{ui:buttons.saveFile}} saves them. For text,
{{ui:buttons.showText}} shows it in a read-only field.

A large file is read in parts in a background worker, so the page keeps answering. {{kit:copy.copy}} takes a result of
up to {{facts.limits.COPY_MAX_CHARS}} characters; a longer one is saved as a text file with {{ui:buttons.save}}.

## Step by step {#steps}

### Encode a file {#tour.main}

1. Choose a file: the tool names its type by the bytes and shows its Base64. {#step.main.file}
2. Choose {{ui:options.dataUri}} in {{ui:options.output}}: the Base64 gets the file's type in front. {#step.main.dataUri}
3. {{kit:copy.copy}} puts the result on the clipboard. {#step.main.copy}

### Decode Base64 into a file {#tour.decode}

{{media.shot.decoded}}

1. {{ui:options.decode}} takes Base64 or a data URI. {#step.decode.mode}
2. Paste a data URI: the tool names the file and takes its name from the URI. {#step.decode.paste}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.encode}} turns a file into Base64; {{ui:options.decode}} turns Base64 into a file. {#setting.mode}
- Base64 alone, or a data URI: `data:`, the type, `;base64,` and the Base64. The type can be corrected in
  {{ui:options.type}}. A data URI always uses the standard alphabet with padding and no line breaks, so the other options
  are hidden. {#setting.form}
- {{ui:options.urlSafe}} writes `-` and `_` instead of `+` and `/`, for addresses and file names. Changing it sets
  {{ui:options.padding}} to the alphabet's usual choice. {#setting.alphabet}
- Adds `=` at the end so the length is a multiple of 4. {#setting.padding}
- Breaks the Base64 into lines: 64 characters, as in PEM, or 76, as in e-mail. {#setting.lineLength}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Is my file uploaded anywhere? {#faq.sent}

No. The file is read in the browser tab, and the tool's code makes no network request, so it works offline too. An
address pasted in {{ui:options.decode}} mode is not fetched: {{ui:errors.address}} With Pro, the history keeps the file
of up to 1 MiB in this browser, with its type, size and the options; bytes of an unknown type, which may be a key, only
with a master password. It never keeps a private key, the file's name or the Base64 text.

### How do I turn Base64 back into a PDF or another file? {#faq.to-file}

In {{ui:options.decode}} mode, paste the Base64, a data URI or a PEM block, or open a text file with
{{ui:buttons.openTextFile}}. The tool names the type by the bytes, for example a PDF by its `%PDF-` header, suggests a
{{ui:options.fileName}} with the right extension, and {{ui:buttons.saveFile}} saves the file. A data URI's `name` or
`filename` parameter becomes the file's name.

### How does it know what kind of file it is? {#faq.type}

By the bytes, not by the name: the first bytes of most formats are a fixed signature. Archives such as DOCX, XLSX, EPUB
or JAR are told apart by the ZIP directory inside them; certificates and keys by their structure; SVG, HTML, XML, JSON
and plain text by their text. Only when the bytes say nothing does the file's extension, or the type a data URI
declares, name it. A name or a declared type that does not match the bytes gets a note: a PDF called photo.png is a PDF.
Bytes of no known type are {{ui:types.unknown}}.

### Is it safe to decode a file someone sent me? {#faq.safe}

The tool never shows, runs or loads what it decodes: it names the bytes and saves them as a download. Only text can be
shown, with {{ui:buttons.showText}}, in a read-only field. The suggested name is cleaned of anything that could steer
the save to another folder or hide in a name: path separators, control and invisible characters, names Windows
reserves. Opening the saved file is up to you.

### What is a data URI? {#faq.data-uri}

A file written into an address: `data:`, the type, `;base64,` and the Base64
([RFC 2397, section 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)). Choose {{ui:options.dataUri}} in
{{ui:options.output}}, and the type the tool named goes in front; you can correct it in {{ui:options.type}}, where a type
must look like `type/subtype`. A data URI always uses the standard alphabet with padding and no line breaks. For an
image, {{tool:base64-image}} also shows the picture.

### Why is the Base64 larger than the file? {#faq.size}

Base64 writes every 3 bytes as 4 characters ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), so
it is about a third longer than the file, more with line breaks or the data URI's prefix. The tool shows both:
{{ui:facts.size}} and {{ui:facts.base64Length}}. The 21-byte PDF in the steps above becomes 28 characters.

### What do the error messages mean? {#faq.messages}

An error in the Base64 names the line and the column of the first wrong character.

- An invalid character, quoted: it is in neither alphabet. Spaces, tabs and line breaks are skipped; an invisible
  character is named by its code point.
- {{ui:errors.misplacedPadding}}: an `=` stands before the end, or the length with it is not a multiple of four.
- {{ui:errors.oneTooMany}}: one character is left over after the groups of four, so a character was lost or added in
  copying ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.noComma}}: the input starts with `data:`, but nothing separates the type from the data.
- {{ui:errors.pemBegin}}: the BEGIN line of a PEM block is broken
  ([RFC 7468, section 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)).
- That PEM text needs its END line, with the label: the block is cut before its END line, or the END line has another
  label.
- {{ui:errors.address}}

### Can it decode a PEM certificate or key? {#faq.pem}

Yes. From a PEM block the tool takes the Base64 between the BEGIN and the END line
([RFC 7468, section 2](https://www.rfc-editor.org/rfc/rfc7468.html#section-2)), names what it is, such as
{{ui:types.x509}} or {{ui:types.pkcs8}}, and saves the bytes; the label gives the file's name. A private key is never
kept in the history. {{tool:x509}} reads a certificate's fields.

### How large a file can it take? {#faq.limits}

Up to {{facts.limits.MAX_FILE_BYTES}} bytes to encode, and a text file of Base64 of up to
{{facts.limits.MAX_TEXT_BYTES}} bytes to decode. A large file is read in parts in a background worker, so the page keeps
answering, and {{ui:buttons.cancel}} stops it. Pasted Base64 of up to {{facts.limits.LIVE_CHARS}} characters is decoded
on every change. A result too long for the clipboard is saved as a text file with {{ui:buttons.save}}.

### Which standards does it follow? {#faq.standards}

[RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html) for Base64 (section 4) and base64url (section 5),
[RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html) for data URIs and [RFC 7468](https://www.rfc-editor.org/rfc/rfc7468.html)
for PEM blocks.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
