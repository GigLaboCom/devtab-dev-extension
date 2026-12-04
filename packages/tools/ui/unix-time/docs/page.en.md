---
title: Unix timestamp converter
description: 'Turn a Unix timestamp in seconds, milliseconds or nanoseconds into a date, or a date into a timestamp, in any time zone. Nothing leaves the tab.'
draft: true
keywords: [unix timestamp converter, epoch converter, unix time, timestamp to date, date to timestamp, epoch milliseconds]
params:
  keyphrases: [unix timestamp converter, epoch converter]
---

# Unix timestamp converter

{{facts.summary}}

{{media.demo}}

The Unix Time tool reads one field: a Unix timestamp or a date written as text. It shows that moment in every common
form at once: the number in four units, ISO 8601, RFC 2822, the HTTP date, a readable date, the day of the week and of
the year, the ISO week and how long ago it was. Each value has its own copy button.

It works in the browser tab, offline, and keeps every digit: a timestamp in nanoseconds is not rounded.

## How it works {#how}

Type or paste into {{ui:field.label}}. A number is a timestamp; its unit is guessed from the number of digits, and the
line under the field says how it was read. Choose the unit yourself in {{ui:options.unit}} when the guess is wrong. A
date is read as ISO 8601, RFC 2822, an HTTP date or the text JavaScript's `Date` prints. A date without an offset is
read in the chosen time zone.

{{ui:options.timeZone}} adds a row with the moment in ISO 8601 in that zone; the RFC 2822 and the readable date are
shown in it too. Type part of a name to find a zone. Until you choose one, the tool uses your computer's time zone.

An empty field shows the time now, and the rows change every second. {{ui:field.now}} writes the current moment into the
field and stops it there. A text the tool cannot read is named under the field with the reason, often with the way to
write it.

## Step by step {#steps}

### Read a timestamp in another time zone {#tour.main}

1. Paste a timestamp: the tool says how it read it and shows every form. {#step.main.paste}
2. Choose a time zone: a row shows the moment there. {#step.main.pick}
3. Each row has its own copy button. {#step.main.copy}

### Choose the unit {#tour.unit}

1. Ten digits are read as seconds. {#step.unit.guess}
2. Choose {{ui:options.units.ms}}: the same number is now a moment in 1970. {#step.unit.milliseconds}

### A date with slashes {#tour.slashes}

{{media.shot.slashes-refused}}

1. A date with slashes is refused, with the same date written with dashes. {#step.slashes.refused}

## Settings {#settings}

{{facts.settings}}

- How a number is read. {{ui:options.units.auto}} guesses from the number of digits: up to 11 are seconds, up to 14
  milliseconds, up to 17 microseconds, up to 20 nanoseconds. {#setting.unit}
- The zone the moment is shown in and a date without an offset is read in. By default, your computer's. {#setting.timeZone}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
