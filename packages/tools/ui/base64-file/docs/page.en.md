---
title: Base64 file encoder and decoder
description: 'Turn any file into Base64 or a data URI, and Base64 back into a file. The tool names the type by its bytes, and the file never leaves your computer.'
draft: true
keywords: [base64 file, file to base64, base64 to file, data uri, decode base64 to file, base64 pdf]
params:
  keyphrases: [file to base64, base64 to file]
---

# Base64 file encoder and decoder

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
up to 16 Mi characters; a longer one is saved as a text file with {{ui:buttons.save}}.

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
