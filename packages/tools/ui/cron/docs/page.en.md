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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
