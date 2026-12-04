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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
