---
title: Date calculator and time zone converter
description: 'Count the time between two dates, add or subtract a duration, and see one moment in many time zones. Clock changes are taken into account and named.'
draft: true
keywords: [date calculator, days between dates, date difference, add days to date, time zone converter, iso 8601 duration]
params:
  keyphrases: [date calculator, days between dates]
---

# Date calculator and time zone converter

{{facts.summary}}

{{media.demo}}

The Date Calculator has three parts on one page: {{ui:parts.difference}}, {{ui:parts.shift}} and
{{ui:parts.zones}}. Each moment field has its own time zone and a {{ui:moment.now}} button. It runs in the browser tab
and works offline.

It counts with the time zone rules of your browser. When the clocks change between two moments, the tool says so and
shows where calendar days and exact time part.

## How it works {#how}

A moment field takes a date (`2024-03-31`), a date and time (`2024-03-31T14:30`), a moment with an offset or a zone
(`2024-03-31T14:30:00Z`), or a Unix timestamp in seconds or milliseconds. A date and time without an offset is read in
the zone chosen beside the field. Under the field the tool says how it read the text, or why it could not.

{{ui:parts.difference}} gives the length from {{ui:fields.from}} to {{ui:fields.to}} three ways:
{{ui:rows.calendar}} in years, months and days, {{ui:rows.calendarDays}}, and {{ui:rows.exact}} in days of 24 hours.
Below are the totals in one unit each and two ISO 8601 durations. Calendar units are counted on the clocks of the zone
of {{ui:fields.from}}.

{{ui:parts.shift}} moves {{ui:fields.start}} by a {{ui:fields.duration}}: `1h30m`, `90 min`, `2 weeks`, `-3d` or ISO
8601 such as `P3DT4H`. A day is a calendar day, so one day across a clock change can be 23 or 25 hours. A month from
31 January ends on the last day of February, and the tool says so.

{{ui:parts.zones}} shows one moment in every zone of your list: the local time, the offset and whether daylight saving
time is in effect. You build the list yourself and can reorder it.

Nothing follows the clock: an empty field stays empty, and {{ui:moment.now}} writes the current second once.

## Step by step {#steps}

### Time between two moments {#tour.main}

1. Type the first moment in {{ui:fields.from}}. The tool says how it read it. {#step.main.from}
2. Type the second in {{ui:fields.to}}: the difference appears in calendar units and in exact time. {#step.main.to}
3. The totals give the same length in one unit each. {#step.main.totals}
4. Copy any row, here the ISO 8601 duration. {#step.main.copy}

### Add or subtract a duration {#tour.shift}

1. {{ui:moment.now}} writes the current moment into {{ui:fields.start}}, to the second. {#step.shift.now}
2. Type a duration. A month from 31 January ends on the last day of February, and the tool says so.
   {#step.shift.duration}
3. {{ui:operation.subtract}} goes back by the same duration. {#step.shift.subtract}

### One moment in many time zones {#tour.zones}

{{media.shot.zones}}

1. Type a moment in {{ui:fields.moment}}: each zone of the list shows its local time. {#step.zones.moment}
2. Search a zone in {{ui:fields.addZone}} and press Enter to add it to the list. {#step.zones.add}
3. {{ui:table.copyAll}} copies the moment in every zone, one line each. {#step.zones.copyAll}

## Settings {#settings}

{{facts.settings}}

- The zones of the {{ui:parts.zones}} part, in your order: at first your browser's zone and UTC. {#setting.zones}
- Whether {{ui:parts.shift}} adds the duration or subtracts it. {#setting.operation}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Does the count of days include the last day? {#faq.inclusive}

No. {{ui:parts.difference}} counts from {{ui:fields.from}} to {{ui:fields.to}} the way a clock does: from 2024-01-31
to 2024-02-29 is 29 days, and the same date in both fields is 0. A date without a time is midnight in the zone beside
the field. For a count that includes both the first and the last date, add one day.

### What is the difference between {{ui:rows.calendar}}, {{ui:rows.calendarDays}} and {{ui:rows.exact}}? {#faq.rows}

{{ui:rows.calendar}} gives years, months and days, then the time left; {{ui:rows.calendarDays}} gives the same length
with days as the largest unit. Both are counted on the clocks of the zone of {{ui:fields.from}}. {{ui:rows.exact}} is
the time that passed, in days of 24 hours. They part when the clocks changed in between: from 1 March to 1 April 2024
in Europe/Berlin is 1 month, 31 calendar days and 30 days 23 hours exact. The totals give the exact time in one unit
each; a total that does not end within six decimal places is rounded and marked `≈`. {{ui:rows.isoExact}} counts in
hours, `PT743H`, because a day of an ISO 8601 duration is a calendar day, not 24 hours.

### What is one month after 31 January? {#faq.months}

The last day of February: 2024-01-31 plus one month is 2024-02-29, 2023-01-31 plus one month is 2023-02-28, and a note
says that day 31 does not exist in February and the last day is used. 29 February 2024 plus one year is 28 February
2025. So adding a month and subtracting it again does not always come back: 2024-02-29 minus one month is 2024-01-29.
Years and months are added first, then weeks and days, then hours and smaller units: `P1M1D` from 2023-01-30 is
2023-03-01. These are the rules of [Temporal](https://tc39.es/proposal-temporal/), the TC39 proposal for dates in
JavaScript, written out in the tool's own code.

### How does it handle daylight saving time? {#faq.dst}

With the time zone rules of your browser. A day is a calendar day: one day after 30 March 2024 12:00 in Europe/Berlin
is 31 March 12:00, 23 hours later, while `24h` gives 13:00. When the clocks change between {{ui:fields.from}} and
{{ui:fields.to}}, or between {{ui:fields.start}} and the result, a note names the zone, its offsets at both ends and
each change. In {{ui:parts.zones}}, the column {{ui:table.dst}} compares a zone's offset with the lowest offset it has
that year: above it is daylight saving time. {{ui:table.footnote}}

### What if a time does not exist, or happens twice? {#faq.gap}

When the clocks move forward, the wall times in the gap do not exist: 02:30 on 2024-03-31 in Europe/Berlin is read as
03:30, moved forward by the length of the gap. When the clocks move back, a wall time happens twice: the tool takes the
first, and its note gives the second with its offset, `2024-10-27T02:30:00+01:00`, to type instead. A result of
{{ui:parts.shift}} that falls there is treated the same way, and a note says so each time. This is Temporal's
`compatible` choice. A moment written with an offset or `Z` is never ambiguous.

### Which dates and times can I type? {#faq.formats}

ISO 8601 as [RFC 3339](https://www.rfc-editor.org/rfc/rfc3339.html) writes it: a date (`2024-03-31`), a date and time
(`2024-03-31T14:30` or with a space instead of `T`), with seconds and a fraction, with an offset or `Z`, and with a zone
in brackets as [RFC 9557](https://www.rfc-editor.org/rfc/rfc9557.html) adds it (`2023-11-14T23:13:20+01:00[Europe/Berlin]`).
A Unix timestamp of up to 11 digits is read as seconds, of 12 to 14 digits as milliseconds, and the tool says which;
more digits are refused, and {{tool:unix-time}} reads them. Time is counted in whole milliseconds:
{{ui:says.finerDropped}} {{ui:says.leapSecond}} A date that does not exist, such as 2023-02-29, is refused with the
number of days of its month. Other writing is refused too:

- {{ui:says.slashed}}
- {{ui:says.notAMoment}}

### Which durations can I type? {#faq.durations}

As people write them — `1h30m`, `90 min`, `2 weeks`, `1 year, 2 months and 3 days`, `-3d` — or as ISO 8601 durations
such as `P3DT4H` and `PT1.5H` ([RFC 3339, appendix A](https://www.rfc-editor.org/rfc/rfc3339.html#appendix-A)). Under the
field the tool says how it read the duration, in ISO 8601 and in words. Units are not turned into larger ones: `90 min`
stays 90 minutes. The usual surprises, in the tool's words:

- {{ui:says.mIsMinutes}}
- {{ui:says.wholeNumbers}}
- {{ui:says.signAtStart}}
- {{ui:says.isoTimeAfterT}}
- {{ui:says.isoOrder}}

### Can it count business days or skip weekends? {#faq.business}

No. It counts calendar days and exact time, and knows no weekends or holidays. It does name days of the week: a moment
field says the weekday of what it read, and {{ui:parts.shift}} shows the {{ui:rows.weekday}} of the result.

### How long can an input be, and which dates are in range? {#faq.limits}

A moment or a duration takes up to {{facts.limits.MAX_INPUT}} characters, and the list of {{ui:parts.zones}} holds up to
{{facts.limits.MAX_ZONES}} zones. The range is that of a JavaScript date
([ECMA-262, time values](https://tc39.es/ecma262/#sec-time-values-and-time-range)): {{ui:says.outOfRange}} The clock
changes are listed one by one for spans of up to {{facts.limits.MAX_SCAN_DAYS}} days; over a longer span the note gives
only the offsets at both ends.

### Is what I type sent anywhere? {#faq.sent}

No. The tool counts in the browser tab with the browser's own time zone data, its code makes no network request, and it
works offline. With Pro, the history keeps the moments, durations and zones you entered, in clear: a master password
does not encrypt them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
