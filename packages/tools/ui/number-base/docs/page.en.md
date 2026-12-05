---
title: 'Number base converter: binary, octal, hex'
description: "Convert a whole number between binary, octal, decimal, hex and any base up to 36, with two's complement and bytes. Exact for any length, offline."
draft: true
keywords: [number base converter, binary converter, hex to decimal, decimal to binary, two's complement calculator, radix converter]
params:
  keyphrases: [number base converter, hex to decimal]
---

# Number base converter

{{facts.summary}}

{{media.demo}}

The Number Bases tool shows one whole number in binary, octal, decimal, hexadecimal and one more base of your choice, up
to 36. It reads negative numbers with a minus sign or as two's complement, and shows the number's bytes.

The numbers are exact at any length: a 30-digit number is not rounded. Everything happens in the browser tab, offline.

## How it works {#how}

Type or paste a number into any field: {{ui:fields.binary}}, {{ui:fields.octal}}, {{ui:fields.decimal}},
{{ui:fields.hexadecimal}} or {{ui:fields.base}}. That field keeps your text as typed; the other four show the number in
their base. The base of the last field is the number beside its name, from {{facts.limits.MIN_RADIX}} to
{{facts.limits.MAX_RADIX}}.

A prefix such as `0x`, `0o` or `0b` is understood in its own field. Spaces, `_` and `'` between digits are skipped, and
so are commas between thousands in {{ui:fields.decimal}}. When a character does not belong, the message under the field
names its column and says why.

Under the fields, {{ui:details.label}} shows the length in bits and bytes and the bytes both ways. With
{{ui:options.twos}} it also shows the number read as {{ui:details.signed}} and as {{ui:details.unsigned}}. Each field
and each row has its own copy button.

## Step by step {#steps}

### Convert a number, and a negative one in two's complement {#tour.main}

1. Paste a hex number: it shows in every base. {#step.main.hex}
2. Choose {{ui:options.twos}} for negative numbers. {#step.main.twos}
3. A negative number becomes its 32-bit pattern. {#step.main.decimal}
4. Each field has its own copy button. {#step.main.copy}

### Commas and groups of digits {#tour.grouping}

1. Commas between groups of three digits are accepted. {#step.grouping.commas}
2. {{ui:options.grouped}} splits the binary into groups of four. {#step.grouping.group}

### What is not a whole number {#tour.errors}

{{media.shot.fraction}}

1. A fraction is refused, and the message names the column. {#step.errors.fraction}
2. So is exponent notation: only whole numbers are read. {#step.errors.exponent}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.sign}} reads and writes `-255`. {{ui:options.twos}} writes a negative number as the bit pattern a
  computer stores, and reads a pattern with its top bit set as negative. {#setting.negative}
- The number of bits in {{ui:options.twos}} mode: 8, 16, 32 or 64. A number that does not fit is refused, and the
  message gives the range. {#setting.width}
- Writes the digits above 9 as capital letters: `FF` instead of `ff`. {#setting.uppercase}
- Splits the digits into groups: four in binary and hex, three in octal, thousands with commas in decimal. Copy takes
  the number without them. {#setting.grouped}
- Writes `0b`, `0o` and `0x` in front of the binary, octal and hex numbers. {#setting.prefixes}
- The base of the last field, from {{facts.limits.MIN_RADIX}} to {{facts.limits.MAX_RADIX}}. {#setting.radix}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### How does it write a negative number in binary or hex? {#faq.negative}

Two ways, chosen in {{ui:options.negative}}. {{ui:options.sign}} writes the minus in every base: `-255` is `-ff` in hex.
{{ui:options.twos}} writes the bit pattern a computer stores in the chosen {{ui:options.width}}: `-1` is `ff` in 8 bits
and `ffffffff` in 32 bits, and {{ui:fields.binary}} and {{ui:fields.hexadecimal}} are padded to the full width.
{{ui:fields.decimal}} still shows the signed number.

### How do I read FFFF as a negative number? {#faq.signed}

Turn on {{ui:options.twos}}, choose the {{ui:options.width}} the value was stored in, and type it into
{{ui:fields.hexadecimal}}. A pattern with its top bit set is read as negative: `ffff` in 16 bits is `-1`. Under
{{ui:details.label}} the tool shows the same bits read both ways, {{ui:details.signed}} and {{ui:details.unsigned}}. A
number that does not fit the width is refused, and the message gives the range.

### Can it convert fractions or numbers like 1e3? {#faq.fractions}

No. The tool converts whole numbers only, and says {{ui:errors.fraction}} for `1.5` and {{ui:errors.exponent}} for
`1e3`.

### Which prefixes and separators does it understand? {#faq.prefixes}

`0x`, `0o` and `0b`, in any case, each in its own field: {{ui:fields.hexadecimal}}, {{ui:fields.octal}} and
{{ui:fields.binary}}. Another field's prefix, such as `0x` in {{ui:fields.decimal}}, gets a message that names the right
field. {{ui:fields.decimal}} takes no prefix, so a leading zero there is only a zero: `010` is ten. Spaces, `_` and `'`
between digits are skipped, and so are commas between thousands in {{ui:fields.decimal}}; {{ui:options.prefixes}} and
{{ui:options.grouped}} write them in the results.

### What do the error messages mean? {#faq.messages}

Each one names the column of the first character that does not belong.

- A character that is not a digit of the field's base, such as `g` in hex or `2` in binary.
- {{ui:errors.noDigits}}
- {{ui:errors.commas}}
- {{ui:errors.comma}}
- {{ui:errors.radix}}

### How large a number can it take? {#faq.limits}

Up to {{facts.limits.MAX_DIGITS}} digits, and every digit is exact: the tool counts with big integers, so a 30-digit
number is not rounded. Under {{ui:details.label}}, up to {{facts.limits.MAX_SHOWN_BYTES}} bytes are written out, and a
longer number gives the count.

### What are the big-endian and little-endian bytes? {#faq.bytes}

The same bytes of the number in two orders. {{ui:details.bytesBigEndian}} puts the most significant byte first, as the
number is written; {{ui:details.bytesLittleEndian}} puts the least significant byte first. A negative number has bytes
only in {{ui:options.twos}} mode: {{ui:details.noBytes}}

### Which digits does a base above 16 use? {#faq.digits}

After `0`–`9` come the letters `a` to `z`, so base 36 uses all of them. Capital and small letters are read the same;
{{ui:options.uppercase}} writes the results in capitals.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
