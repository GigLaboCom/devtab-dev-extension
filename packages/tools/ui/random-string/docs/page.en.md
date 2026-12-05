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

## Questions and answers {#faq}

### Are the strings secure enough for tokens and secrets? {#faq.secure}

They come from the browser's cryptographic random generator
([`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues)), not from
`Math.random`, which is not meant for security
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random)). Every character
is drawn with rejection sampling, so each character of the alphabet is equally likely, whatever its size; in
{{ui:mode.bytes}} mode the bytes are written as the generator gives them. The tool's code makes no network request, and
it works offline.

### How many bits of entropy does a string have? {#faq.entropy}

The line under the buttons gives it for each string. In {{ui:mode.characters}} mode it is the length times log2 of the
alphabet's size: a hex character gives 4 bits, a {{ui:presets.base64url}} character 6. In {{ui:mode.bytes}} mode every
byte gives 8 bits, whatever the encoding. More bits make a string harder to guess: each bit doubles the number of
strings someone would have to try.

### What is the difference between {{ui:mode.characters}} and {{ui:mode.bytes}}? {#faq.modes}

{{ui:mode.characters}} draws each character from an alphabet, so you choose the length of the string. {{ui:mode.bytes}}
takes random bytes and writes them in an encoding, so you choose how much randomness it holds: hex writes each byte as
two characters, Base64 as about one and a third ([RFC 4648](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), with `=`
padding at the end when the bytes do not fill a group. Base64url uses `-` and `_` instead of `+` and `/` and has no
padding, so the string can go into a URL or a file name
([RFC 4648, section 5](https://www.rfc-editor.org/rfc/rfc4648.html#section-5)).

### What is Crockford Base32? {#faq.crockford}

An alphabet of the digits and the capital letters without `I`, `L`, `O` and `U`. A string copied by hand has no `O` to
take for `0` and no `I` or `L` to take for `1`.

### Can two strings be the same? {#faq.repeat}

Yes, in principle: every string is drawn on its own, and the tool does not remove repeats. With few bits, such as a
short string of {{ui:presets.digits}}, a repeat in a large batch is likely; with many bits it is not to be expected.

### What does a custom alphabet accept? {#faq.custom}

At least two different characters and no spaces or line breaks; a character typed twice is used once.

- {{ui:errors.customEmpty}}
- {{ui:errors.customTwo}}
- {{ui:errors.customSpace}}
- A combining mark or half of a surrogate pair is refused: it is not a whole character, or it joins the character next
  to it.

### How many strings can it make at once? {#faq.limits}

Up to {{facts.limits.LIMITS.count}} strings, each of up to {{facts.limits.LIMITS.length}} characters or
{{facts.limits.LIMITS.bytes}} bytes, and {{facts.limits.LIMITS.total}} characters or bytes in all. A custom alphabet has
up to {{facts.limits.LIMITS.alphabet}} characters. Up to {{facts.limits.LIVE_TOTAL}} characters in all are made on every
change; a larger batch is made {{facts.limits.SETTLE_MS}} ms after you stop typing.

### Does the tool keep the strings? {#faq.kept}

Only with Pro, a master password set and the history unlocked, and then only encrypted. Without a master password, or
while the history is locked, nothing is kept, and a batch over 1 MiB is never kept.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
