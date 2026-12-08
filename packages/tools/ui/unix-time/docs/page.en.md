---
title: Unix timestamp converter (epoch to date)
description: 'Epoch converter: convert Unix time online in seconds, milliseconds or nanoseconds, to a date, or a date to a timestamp, any time zone. Nothing leaves the tab.'
draft: true
keywords: [unix timestamp converter, epoch converter, unix time, timestamp to date, date to timestamp, epoch milliseconds]
params:
  keyphrases: [unix timestamp converter, epoch converter]
---

# Unix timestamp converter (epoch to date)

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

## Questions and answers {#faq}

### Is my timestamp in seconds or milliseconds? {#faq.unit}

With {{ui:options.unit}} on {{ui:options.units.auto}}, the tool guesses from the number of digits: up to 11 are
seconds, up to 14 milliseconds, up to 17 microseconds and up to 20 nanoseconds. So `1700000000`, ten digits, is seconds,
and `1700000000000`, thirteen digits, is milliseconds: the same moment. The line under the field says how the number was
read. When the guess is wrong, choose the unit yourself, and the same number becomes another moment. More than 20 digits
is refused. {{ui:options.unit}} applies to numbers only and is turned off while the field holds a date.

### What is a Unix timestamp? {#faq.what}

The number of seconds since the epoch, 1970-01-01T00:00:00Z, as POSIX defines it ([POSIX, 4.19 Seconds Since the
Epoch](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)). It can be negative: `-1` is
1969-12-31T23:59:59Z, and earlier dates are larger negative numbers. It can have a fraction: `1700000000.5` is half a
second after `1700000000`.

### Does Unix time count leap seconds? {#faq.leap}

No. POSIX counts every day as exactly 86,400 seconds ([POSIX,
4.19](https://pubs.opengroup.org/onlinepubs/9799919799/basedefs/V1_chap04.html#tag_04_19)), so a leap second has no
number of its own. A date with second 60, such as `2016-12-31T23:59:60Z`, says {{ui:notes.leapSecond}}

### Does a Unix timestamp have a time zone? {#faq.zone}

No. It counts from a moment in UTC, so the same number is the same moment everywhere. The time zone changes only how
that moment is written: {{ui:options.timeZone}} adds a row with ISO 8601 in that zone, and the RFC 2822 date, the
readable date, the day of the week, the day of the year and the ISO week follow it. The four numbers, ISO 8601 in UTC
and the HTTP date stay the same. Until you choose a zone, the tool uses your computer's.

A date written without an offset is read in the chosen zone, and a note under the field says so. A zone in brackets,
as in `2023-11-14T23:13:20[Europe/Berlin]` ([RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html)), is used instead. A
time that the clocks skip or repeat when they change is pointed out: for a time that happens twice, the tool shows the
first and gives the second.

### Which date formats can it read? {#faq.formats}

- ISO 8601 and RFC 3339, such as `2023-11-14T22:13:20Z` or `2023-11-14 23:13:20+01:00`, or a date alone ([RFC 3339,
  section 5.6](https://www.rfc-editor.org/rfc/rfc3339.html#section-5.6)).
- RFC 2822, such as `Tue, 14 Nov 2023 22:13:20 GMT` ([RFC 5322, section
  3.3](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.3)).
- The HTTP date in its three forms, the two obsolete ones too ([RFC 9110, section
  5.6.7](https://www.rfc-editor.org/rfc/rfc9110.html#section-5.6.7)).
- The text JavaScript's `Date` prints, such as `Tue Nov 14 2023 23:13:20 GMT+0100 (Central European Standard Time)`.

Quotes around the whole text, as a value copied from JSON or code has, are taken off.

### Why is a date with slashes refused? {#faq.slashes}

The order of the day and the month differs between countries: `03/04/2023` is March 4 in one and April 3 in another. So
the tool reads no date with `/` or `.` and says how to write it with dashes, YYYY-MM-DD. When both readings are
possible, it names both. When the numbers fit neither, it says {{ui:errors.notReadSlashed}}

### What do the other messages mean? {#faq.messages}

- {{ui:errors.exponent}} A number such as `1.7e9`.
- {{ui:errors.decimalComma}} A number such as `1700000000,5`.
- A number with digit separators, such as `1,700,000,000`: the tool gives it back without them.
- {{ui:notes.finerDropped}} A fraction with more digits than reach one nanosecond, such as `1.0000000001` seconds.
- A number of eight digits that is also a date from 1900 to 2099, such as `20231114`, is read as a timestamp, and a note
  says to write the date with dashes.
- A day of the week that does not match the date is pointed out, and the date is used.
- {{ui:errors.hours}} {{ui:errors.minutes}} A month or a day that does not exist is named too.

### Can it convert nanoseconds without rounding? {#faq.precision}

Yes. The tool counts whole nanoseconds in big integers, not in a JavaScript `Date`, whose time value holds milliseconds
([ECMAScript, Time Values and Time Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)). So
`1700000000123456789` keeps every digit in {{ui:results.rows.nanoseconds}} and gives `2023-11-14T22:13:20.123456789Z` in
{{ui:results.rows.isoUtc}}.

### How do I get the current Unix timestamp? {#faq.now}

Leave the field empty: {{ui:field.showingNow}} The rows change every second. {{ui:field.now}} writes the current moment
into the field and stops it there: in milliseconds with {{ui:options.units.auto}} or {{ui:options.units.ms}}, in whole
seconds with {{ui:options.units.s}}. With {{ui:options.units.us}} or {{ui:options.units.ns}} it writes the milliseconds
followed by zeros.

### What is the largest timestamp it reads, and does it work after 2038? {#faq.limits}

It works after 2038: `2147483647` is 2038-01-19T03:14:07Z, and the seconds after it are read like any other. The range
is the one of JavaScript's time values ([ECMAScript, Time Values and Time
Range](https://tc39.es/ecma262/#sec-time-values-and-time-range)); beyond it the tool says {{ui:errors.outOfRange}} Two
rows have a narrower range: outside it, the RFC 2822 date and the HTTP date say {{ui:results.years}} The readable date
says {{ui:results.beforeAd}} The field takes up to {{facts.limits.MAX_INPUT}} characters.

### Is what I type sent anywhere? {#faq.sent}

No. The tool reads and converts in the browser tab, and its code makes no network request, so it works offline too. With
Pro, the history keeps the timestamps and dates you typed, with the unit, the time zone and the instant read, in clear:
a master password does not encrypt them. The unit and the time zone are remembered for the next time.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
