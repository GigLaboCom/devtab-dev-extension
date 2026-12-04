---
# What every language's page of the Data Units tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: data-units
params:
  demo:
    tour: main
    poster: converted
  settings:
    task:
      label: ui:options.task
      values:
        convert: ui:tasks.convert
        transfer: ui:tasks.transfer
        suffixes: ui:tasks.suffixes
    reading:
      label: ui:options.reading
      values:
        decimal: ui:readings.decimal
        binary: ui:readings.binary
      shot: read-binary
    digits:
      label: ui:options.digits
      values:
        exact: ui:digits.exact
        '3': '3'
        '6': '6'
        '9': '9'
        '12': '12'
        '15': '15'
    solve:
      label: ui:options.solve
      values:
        time: ui:solves.time
        rate: ui:solves.rate
        size: ui:solves.size
  limits: [MAX_TEXT]
  related: [number-base, base64-file, compress, image-convert]
---
