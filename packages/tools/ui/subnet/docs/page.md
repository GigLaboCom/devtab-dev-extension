---
# What every language's page of the Subnet Calculator shares (Hugo's cascade: page.<code>.md inherits it).
slug: subnet
params:
  demo:
    tour: main
    poster: explained
  settings:
    task:
      label: ui:tasks.label
      values:
        explain: ui:tasks.explain
        match: ui:tasks.match
        split: ui:tasks.split
        summarize: ui:tasks.summarize
    by:
      label: ui:fields.splitBy
      values:
        prefix: ui:fields.byPrefix
        count: ui:fields.byCount
      shot: split-count
  limits: [MAX_FIELD, MAX_LIST_CHARS, MAX_ENTRIES, LIVE_ENTRIES, MAX_COPY_ROWS]
  related: [number-base, data-units, url, lines, regexp]
---
