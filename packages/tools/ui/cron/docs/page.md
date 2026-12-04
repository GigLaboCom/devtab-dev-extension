---
# What every language's page of the Cron tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: cron
params:
  demo:
    tour: main
    poster: runs
  settings:
    dialect:
      label: ui:options.dialect
      values:
        auto: ui:dialects.auto
        unix: ui:dialects.unix
        seconds: ui:dialects.seconds
        quartz: ui:dialects.quartz
    timeZone:
      label: ui:options.timeZone
    runs:
      label: ui:options.runs
      values:
        '5': '5'
        '10': '10'
        '20': '20'
        '50': '50'
  limits: [MAX_INPUT]
  related: [unix-time, date-calc, regexp]
---
