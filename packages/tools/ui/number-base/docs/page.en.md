---
title: 'Number base converter: binary, octal, decimal, hex'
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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
