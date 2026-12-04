---
# What every language's page of the JSON Schema tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: json-schema
params:
  demo:
    tour: main
    poster: violation
  settings:
    task:
      label: ui:options.task
      values:
        validate: ui:options.validate
        infer: ui:options.generateSchema
      shot: generated
    draft:
      label: ui:options.draftWithoutSchema
      values:
        '2020-12': 2020-12
        '2019-09': 2019-09
        draft-07: Draft 7
        draft-06: Draft 6
        draft-04: Draft 4
    formats:
      label: ui:options.checkFormats
    inferDraft:
      label: ui:options.draft
      values:
        '2020-12': 2020-12
        '2019-09': 2019-09
        draft-07: Draft 7
        draft-06: Draft 6
        draft-04: Draft 4
    enums:
      label: ui:options.enums
    inferFormats:
      label: ui:options.formats
    closed:
      label: ui:options.noAdditional
  limits: [MAX_SCHEMA, MAX_DOCUMENT, MAX_REFERENCED, MAX_ROWS, MAX_VIOLATIONS, MAX_ENUM, TIMEOUT_MS, LONG_TIMEOUT_MS]
  related: [json, json-query, json-to-code, yaml-json, json-csv]
---
