---
# What every language's page of the UUID / ULID tool shares (Hugo's cascade: page.<code>.md inherits it).
slug: uuid
params:
  demo:
    tour: main
    poster: batch
  settings:
    type:
      label: ui:generate.type
      values:
        v4: ui:types.v4
        v7: ui:types.v7
        ulid: ui:types.ulid
        v5: ui:types.v5
        v3: ui:types.v3
        nil: ui:types.nil
        max: ui:types.max
    count:
      label: ui:generate.count
      shot: batch
    format:
      label: ui:generate.format
      values:
        standard: ui:formats.standard
        no-hyphens: ui:formats.noHyphens
        braces: ui:formats.braces
        urn: ui:formats.urn
    uppercase:
      label: ui:generate.uppercase
    namespace:
      label: ui:generate.namespace
      values:
        dns: DNS
        url: URL
        oid: OID
        x500: X.500
        custom: ui:namespaces.custom
      shot: v5
    customNamespace:
      label: ui:generate.customNamespace
  limits: [MAX_COUNT, MAX_NAME]
  related: [random-string, password, hash, unix-time, jwt]
---
