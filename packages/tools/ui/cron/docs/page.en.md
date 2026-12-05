---
title: Cron expression explainer with next run times
description: 'Explain a cron expression in plain words and list its next runs in any time zone. Unix cron, cron with seconds and Quartz, all in the browser tab.'
draft: true
keywords: [cron expression, crontab, cron explainer, cron next run, quartz cron, cron schedule]
params:
  keyphrases: [cron expression explainer, cron next runs]
---

# Cron expression explainer with next run times

{{facts.summary}}

{{media.demo}}

The Cron tool reads a cron expression, says which dialect it took it for, describes the schedule in words and lists
the next times it runs, with how long until each.

It works in the browser tab, offline. Nothing you type is sent anywhere.

## How it works {#how}

Type or paste an expression into {{ui:options.expression}}. Under the field the tool says how it read it: Unix cron
with 5 fields, cron with seconds with 6, or Quartz with 6 or 7. A macro such as `@daily` is expanded, and a whole
crontab line is accepted: the command after the fifth field is ignored. An error names the column where it is.

Below come the description in words, notes where cron's rules are easy to misread, and the table of the next runs in
the chosen {{ui:options.timeZone}}. Around a change of daylight saving time the table marks the runs that move, and a
line explains what cron does then. {{ui:buttons.copyDescription}} and {{ui:buttons.copyRuns}} put either on the
clipboard; the runs are copied as ISO 8601 times with their offset.

## Step by step {#steps}

### Read an expression and its next runs {#tour.main}

1. Paste an expression: the tool says how it read it and describes it in words. {#step.main.expression}
2. The next runs, with how long until each: the first is in 14 hours. {#step.main.runs}
3. {{ui:buttons.copyRuns}} copies them as ISO 8601 times. {#step.main.copy}

### Day of month or day of week {#tour.dayOr}

1. When both day fields are set, cron runs on either day, and a note says so. {#step.dayOr.both}

### A line from a crontab {#tour.crontab}

{{media.shot.crontab}}

1. A whole crontab line is read too: the command after the fifth field is ignored. {#step.crontab.line}

## Settings {#settings}

{{facts.settings}}

- How the fields are read. {{ui:dialects.auto}} goes by their number: 5 is Unix cron, 7 is Quartz, and 6 is Quartz
  when a day field is `?`, cron with seconds otherwise. Choose a dialect to read the expression by its rules only.
  {#setting.dialect}
- The zone the next runs are counted and shown in. Your own zone and UTC are at the top of the list. {#setting.timeZone}
- How many next runs the table lists. {#setting.runs}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### What do the error messages mean? {#faq.errors}

An error starts with the column of the item at fault, counted in characters from 1. The usual ones:

- A number outside its field names the field and its range: minute 0–59, hour 0–23, day of month 1–31, month 1–12,
  day of week 0–7 (1–7 in Quartz) and year {{facts.limits.MIN_YEAR}}–{{facts.limits.MAX_YEAR}}. The first five are the ranges of
  [POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07), with 7 added
  for Sunday.
- A range must go up: `22-2` goes backwards, because a range does not wrap past midnight or the end of the week. Write
  two ranges instead: `22-23,0-2`.
- A step after `/` must be a whole number from 1: `*/0` and `*/x` are refused.
- {{ui:errors.emptyItem}}: two commas in a row, or a comma at either end of a list.
- An expression longer than {{facts.limits.MAX_INPUT}} characters is refused before it is read.

### What does ? mean in a cron expression? {#faq.question}

`?` means any day, and leaves the choice of the day to the other day field. Only the two day fields take it, and only
as the whole field: otherwise the tool says {{ui:errors.questionDaysOnly}} or {{ui:errors.questionWhole}}. Quartz needs
it in exactly one of them: {{ui:errors.quartzNeedsQuestion}} when neither has it, and
{{ui:errors.quartzOneQuestion}} when both have it. In Unix cron and in cron with seconds, `?` is read as `*`.

### What do 5, 6 and 7 fields mean? {#faq.fields}

Five fields are Unix cron: minute, hour, day of month, month and day of week
([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). Six fields
put the seconds first, as Spring does. Quartz takes six or seven: the seconds first and an optional year last. With
{{ui:options.dialect}} on {{ui:dialects.auto}}, six fields are read as Quartz when a day field is `?`, and as cron with
seconds otherwise; under the field the tool says how it read the expression. Choose a dialect to read the expression by
its rules only: it then takes only its own number of fields. Six fields with the year last and no seconds are none of
these: `0 12 * * ? *` says {{ui:errors.questionDaysOnly}}.

### Is Sunday 0 or 7? {#faq.sunday}

Both, in Unix cron and in cron with seconds:
[POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07) numbers the days
0 to 6 from Sunday, and the tool also takes 7 as Sunday, so `5-7` is Friday to Sunday. Quartz numbers the days from
1 = Sunday to 7 = Saturday, and 0 is out of range there. With six or seven fields and a number in the day of week, a
note says how it was read. With seconds: {{ui:notes.secondsDowNumbers}} Quartz: {{ui:notes.quartzDowNumbers}} Names such
as `MON` or `fri` mean the same day in every dialect.

### How are the day of month and the day of week combined? {#faq.days}

When both day fields are set, a day that matches either of them is a run day: that is cron's rule
([POSIX crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html#tag_20_25_07)). So
`0 0 1 * MON` runs on the 1st of every month and on every Monday, and the tool says {{ui:notes.or}} When one of the two
fields starts with `*`, a day must match both: `0 0 1 * */2` runs on the 1st only when it is a Sunday, a Tuesday, a
Thursday or a Saturday, and the tool says {{ui:notes.andStar}} In Quartz one day field is always `?`, so the other one
alone decides.

### Does it read L, W and #? {#faq.special}

Yes, in every dialect and in any case, each as the whole day field:

- `L` is the last day of the month, `L-3` three days before it, `LW` the last weekday (Monday to Friday).
- `15W` is the weekday nearest the 15th, never in another month: when the 1st is a Saturday, `1W` is Monday the 3rd.
- `FRIL` is the last Friday of the month, and `MON#2` the second Monday. `MON#5` runs only in months that have a fifth
  Monday.

In a list with other values they are refused: {{ui:errors.domWhole}} or {{ui:errors.dowWhole}}. `L` alone in the day of
week says {{ui:errors.dowLAlone}}.

### How does it handle time zones and daylight saving time? {#faq.dst}

The runs are counted on the clocks of the zone in {{ui:options.timeZone}}: {{facts.defaults.timeZone}} until you choose
another, with your own zone at the top of the list. {{ui:buttons.copyRuns}} copies them as ISO 8601 times with their
offset. When the clocks change, the table marks the runs that move, {{ui:runs.afterGap}} or {{ui:runs.repeated}}, and
says: {{ui:runs.dst}} A fixed time means that neither the minute nor the hour field starts with `*`. In Europe/Berlin,
`30 2 * * *` runs at 03:00 on the night the clocks move forward, and `*/30 2 * * *` does not run that night.

### Why does it say the expression never runs? {#faq.never}

The tool looks for runs day by day, up to {{facts.limits.HORIZON_YEARS}} years ahead (a whole calendar cycle), and when it finds none it says why:

- No selected month has the day: `0 0 30 2 *` asks for the 30th of February.
- The year field has only years that are past.
- No day matches at all: {{ui:noRuns.never years=HORIZON_YEARS}}

The description in words still shows what the expression asks for.

### Can I paste a line from a crontab? {#faq.crontab}

Yes. When the sixth word is a command or a user name, not a cron field, the tool reads the first five fields as Unix
cron and says {{ui:readAs.crontab}}. The macros `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`, `@midnight`
and `@hourly` are expanded into their five fields, in any case. `@reboot` has no times to list:
{{ui:errors.reboot}}

### Is the expression sent anywhere? {#faq.sent}

No. The tool reads the expression, describes it and works out the runs in the browser tab; its code makes no network
request, so it works offline. With Pro, the history keeps the expressions you typed or pasted in this browser, with the
dialect, the time zone and the number of runs, in clear. The runs are worked out again when an entry is opened.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
