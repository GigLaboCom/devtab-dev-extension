---
title: Data size converter, KB vs KiB, Mbps to MB/s
description: 'Convert bytes, KB and KiB, MB and MiB, bits and Mbps exactly, and work out how long a transfer takes. Says how KB, MB, GB were read. Nothing is sent.'
draft: true
keywords: [data size converter, kb to kib, mb to mib, gib to gb, mbps to mb/s, bytes converter, transfer time calculator]
params:
  keyphrases: [data size converter, transfer time calculator]
---

# Data size converter, KB vs KiB, Mbps to MB/s

{{facts.summary}}

{{media.demo}}

The Data Units tool converts a size or a rate into every unit at once: decimal (kB, MB, GB) and binary (KiB, MiB,
GiB), bytes and bits. The numbers are exact, worked out with whole numbers and fractions, not with floating point. It
also works out the time a transfer takes, the rate it needs or the size it moves.

It works in the browser tab, offline. Nothing you type is sent anywhere.

## How it works {#how}

In {{ui:tasks.convert}}, type a value into {{ui:fields.value}}: a size such as `1.5 GiB` or `250 MB`, or a rate such as
`100 Mbps` or `12.5 MB/s`. A number alone is bytes; a lower-case `b` is a bit, an upper-case `B` a byte, and a note
says how a doubtful unit was read. Every unit is listed below it, each row with its own copy button; a copy is the
number without digit groups.

KB, MB and GB mean powers of 1,000 to some and powers of 1,024 to others (Windows among them).
{{ui:options.reading}} chooses which, and a line under the field says what the other reading would give.

{{ui:tasks.transfer}} takes two of a size, a rate and a time and works out the third; {{ui:fields.overhead}} takes away
a share of the rate for protocol overhead. {{ui:tasks.suffixes}} is a table of how programs such as dd, Kubernetes,
the JVM and Redis read size suffixes.

## Step by step {#steps}

### Convert a size {#tour.main}

1. Paste a size: every unit at once, decimal and binary, exact to the last digit. {#step.main.value}
2. Below, the same size in bits. {#step.main.bits}
3. Each row copies its number, without the digit groups. {#step.main.copy}

### How MB is read {#tour.reading}

1. `250 MB` is read as decimal: 250,000,000 bytes. The line under the field says what binary would give.
   {#step.reading.decimal}
2. With {{ui:readings.binary}}, MB means 1,048,576 bytes, and 250 MB is exactly 250 MiB. {#step.reading.binary}

### How long a transfer takes {#tour.transfer}

{{media.shot.transfer}}

1. 4.7 GB at 100 Mbps takes 6 minutes 16 seconds. {#step.transfer.rate}
2. Each line copies on its own: here the time as h:mm:ss. {#step.transfer.copy}

## Settings {#settings}

{{facts.settings}}

- What the tool does: convert a value, work out a transfer, or show how programs read size suffixes. {#setting.task}
- Whether KB, MB, GB are powers of 1,000 (SI) or of 1,024 (JEDEC, Windows). KiB, MiB, GiB and kB are never in doubt.
  {#setting.reading}
- {{ui:digits.exact}} shows every digit; a number of significant digits rounds the long ones, marked with ≈.
  {#setting.digits}
- Which of size, rate and time {{ui:tasks.transfer}} works out from the other two. {#setting.solve}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### What is the difference between MB and MiB? {#faq.mib}

kB, MB and GB carry the SI prefixes kilo, mega and giga, which are powers of 1,000
([SI prefixes](https://www.bipm.org/en/measurement-units/si-prefixes)): 1 MB is 1,000,000 bytes. KiB, MiB and GiB are
the binary prefixes of the IEC, powers of 1,024: 1 MiB is 1,048,576 bytes. KB, MB and GB are also used for powers of
1,024, Windows among others, so the tool reads them by {{ui:options.reading}}, {{facts.defaults.reading}} by default,
and the line under the field says what the other reading gives: `250 MB` is 250,000,000 bytes, or 262,144,000 bytes as
binary. A lower-case `k`, as in `kB`, is always 1,000, and units with `i` are always binary.

### Why does a 1 TB drive show as 931 GB? {#faq.drive}

1 TB read as decimal is 1,000,000,000,000 bytes, which is 931.322574615478515625 GiB. A program that counts in powers
of 1,024 and writes the result as GB shows that as 931 GB. Type `1 TB` to see it in every unit.

### How do I convert Mbps to MB/s? {#faq.mbps}

Divide by 8: a byte is 8 bits. `100 Mbps` is 12.5 MB/s, or 11.920928955078125 MiB/s. A bit rate does not follow
{{ui:options.reading}}: link speeds are SI, so `100 Mbps` is always 100,000,000 bits per second, while `MB/s` follows
the reading as sizes do. In a unit, a lower-case `b` is a bit and an upper-case `B` a byte: `20mb` is read as
megabits, and a note says so and how to write megabytes. Rates are per second: `Mbps`, `Mbit/s`, `MB/s`, `MiB/s`;
`5 MB/h` is refused and the tool asks for `MB/s`.

### How long will a transfer take? {#faq.transfer}

{{ui:tasks.transfer}} takes two of a size, a rate and a time and works out the third: `4.7 GB` at `100 Mbps` takes 6
minutes 16 seconds. A time can be written as {{ui:placeholders.time}}. {{ui:fields.overhead}} takes away a share of the
rate for protocol overhead: with 12.5 % the effective rate is 87.5 Mbps, and the same transfer takes about 7 minutes
9.714 seconds.

### How does it read commas and points in a number? {#faq.numbers}

A number such as `1,500` or `1.500`, with one mark and exactly three digits after it, can mean either thing, so the
tool says how it read it: `1,500 MB` as 1500 (a comma between thousands) and `1.500 MB` as 1.5 (a decimal point), each with a note on how to
write the other. Otherwise a single mark is the decimal mark: `1,5 GB` is 1.5 GB. With both, the last one is the
decimal mark: `1,234.5` and `1.234,5` are the same. Spaces and `_` can group digits, and `1e9 B` is an exponent. A
number alone is bytes: {{ui:notes.noUnit}}

### What do the error messages mean? {#faq.messages}

Most name the column where the problem is.

- `512m`, `4K` or `256Mi`: a prefix without `B` or `bit` is not a unit. The tool offers the three readings, such as
  `4 kB`, `4 KiB` or `4 kbit`, and points to {{ui:tasks.suffixes}}.
- An unknown unit, such as `XB`, is refused with a list of the units the tool knows.
- {{ui:errors.negative}} {{ui:errors.sign}}
- {{ui:errors.noNumber}} {{ui:errors.leadingMark}}
- {{ui:errors.zeroRate}}
- A value longer than {{facts.limits.MAX_TEXT}} characters is refused.

### What do K, M and G mean in dd, Kubernetes or the JVM? {#faq.suffixes}

It depends on the program. {{ui:tasks.suffixes}} lists how nine programs read size suffixes, each from its own
documentation. The JVM: {{ui:suffixes.rows.jvm.means}}. Redis: {{ui:suffixes.rows.redis.means}}. Kubernetes memory:
{{ui:suffixes.rows.kubernetes.means}}.

### Are the numbers exact? {#faq.exact}

Yes. The tool works with whole numbers and fractions, not with floating point, so `1.5 GiB` is exactly 1,610,612,736
bytes, and a small value is written with every digit, never with an exponent. A fraction that never ends is rounded and
marked with `≈`; a transfer time gives the exact fraction too, such as 3008/7 seconds. {{ui:options.digits}} rounds long
numbers to fewer significant digits; the whole part is never shortened.

### Is anything I type sent anywhere? {#faq.sent}

No. The tool works out everything in the browser tab, and its code makes no network request, so it works offline too.
With Pro, the history keeps in this browser the values you converted and the fields of a transfer, with how KB, MB, GB
were read, in clear: a master password does not encrypt them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
