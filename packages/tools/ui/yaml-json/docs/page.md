---
# What every language's page of the YAML and JSON tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: yaml-json
params:
  demo:
    tour: main
    poster: converted
  settings:
    direction:
      label: ui:options.direction
      values:
        yaml-to-json: YAML → JSON
        json-to-yaml: JSON → YAML
      shot: swapped
    version:
      label: ui:options.version
      values:
        '1.2': YAML 1.2
        '1.1': YAML 1.1
    jsonIndent:
      label: ui:options.indent
      values:
        '2': '2'
        '4': '4'
        tab: ui:options.tab
        minify: ui:options.minified
      shot: minified
    yamlIndent:
      label: ui:options.indent
      values:
        '2': '2'
        '4': '4'
  limits: [MAX_INPUT, LIVE_INPUT, MAX_DEPTH]
  related: [json, json-query, json-schema, json-csv, json-to-code]
---
