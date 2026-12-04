---
# What every language's page of the JSON to Code tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: json-to-code
params:
  demo:
    tour: main
    poster: go
  settings:
    language:
      label: ui:options.language
      values:
        typescript: TypeScript
        go: Go
        rust: Rust
        python: Python
      shot: go
    declaration:
      label: ui:options.declaration
      values:
        interface: interface
        type: type
    exportTypes:
      label: ui:options.export
      shot: no-export
  limits: [LIVE_INPUT, MAX_INPUT]
  related: [json, json-schema, yaml-json, json-query, curl-to-code]
---
