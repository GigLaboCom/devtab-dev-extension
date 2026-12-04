---
title: Base64 encoder and decoder, standard and URL-safe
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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
