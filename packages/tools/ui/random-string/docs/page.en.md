---
title: Random string and token generator
description: 'Generate random strings from a chosen alphabet, or random bytes in hex or Base64, for tokens, keys and test data. Made in the tab, never sent anywhere.'
draft: true
keywords: [random string generator, random token, random hex, random bytes, api key generator, secret generator]
params:
  keyphrases: [random string generator, random hex generator]
---

# Random string and token generator

{{facts.summary}}

{{media.demo}}

The Random String tool makes strings for programs: tokens, secrets, identifiers, test data. Draw characters from a
ready alphabet or your own, or take raw bytes written in hex or Base64. One string or thousands at once.

Everything is made in the browser tab with the browser's cryptographic random generator. Nothing is sent anywhere, and
the tool works offline.

## How it works {#how}

The tool opens with strings ready. In {{ui:mode.characters}} mode choose the {{ui:options.alphabet}} and the
{{ui:options.length}}; in {{ui:mode.bytes}} mode choose how many {{ui:options.bytes}} and the {{ui:options.encoding}}.
Every change makes new strings at once, and {{ui:result.generate}} makes new ones with the same settings. A line under
the buttons gives the entropy of each string in bits.

Up to {{facts.limits.LIVE_TOTAL}} characters in all are made on every change; a larger batch is made a moment after you
stop typing. A long batch is shown in one field, ready to copy.

## Step by step {#steps}

### Strings, then a key in hex {#tour.main}

1. Ten strings of letters and digits are ready at once. {#step.main.strings}
2. {{ui:mode.bytes}} gives random bytes in hex instead. {#step.main.bytes}
3. Set {{ui:options.count}} to 1 for a single key. {#step.main.count}
4. {{ui:result.copy}} puts it on the clipboard. {#step.main.copy}

### Choose the alphabet {#tour.alphabet}

1. {{ui:presets.crockford}} leaves out I, L, O and U. {#step.alphabet.crockford}
2. A shorter {{ui:options.length}} gives codes easy to read out. {#step.alphabet.length}
3. {{ui:presets.custom}} takes any characters you type. {#step.alphabet.custom}
4. Four letters: two bits of entropy a character. {#step.alphabet.acgt}

## Settings {#settings}

{{facts.settings}}

- {{ui:mode.characters}} draws characters from an alphabet. {{ui:mode.bytes}} takes random bytes and writes them in an
  encoding. {#setting.mode}
- The characters to draw from: a ready alphabet, or {{ui:presets.custom}}. {#setting.preset}
- Your own alphabet for {{ui:presets.custom}}: at least two different characters, no spaces. A repeated character is
  used once. {#setting.custom}
- How many characters each string has, in {{ui:mode.characters}} mode. {#setting.length}
- How many random bytes each string holds, in {{ui:mode.bytes}} mode. {#setting.bytes}
- How the bytes are written. {#setting.encoding}
- How many strings to make at once, one per line when copied. {#setting.count}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
