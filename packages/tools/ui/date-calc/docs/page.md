---
# What every language's page of the Date Calculator shares (Hugo's cascade: page.<code>.md inherits it).
slug: date-calc
params:
  demo:
    tour: main
    poster: difference
  settings:
    zones:
      label: ui:table.label
      shot: zones
    operation:
      label: ui:operation.label
      values:
        add: ui:operation.add
        subtract: ui:operation.subtract
      shot: subtracted
  limits: [MAX_INPUT, MAX_ZONES]
  related: [unix-time, cron, number-base, data-units]
---
