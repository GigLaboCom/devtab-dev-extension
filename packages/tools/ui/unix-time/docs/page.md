---
# What every language's page of the Unix Time tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: unix-time
params:
  demo:
    tour: main
    poster: read
  settings:
    unit:
      label: ui:options.unit
      values:
        auto: ui:options.units.auto
        s: ui:options.units.s
        ms: ui:options.units.ms
        us: ui:options.units.us
        ns: ui:options.units.ns
      shot: milliseconds
    timeZone:
      label: ui:options.timeZone
      shot: berlin
  limits: [MAX_INPUT]
  related: [date-calc, cron, jwt, uuid, number-base]
---
