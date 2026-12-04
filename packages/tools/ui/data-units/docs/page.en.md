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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
