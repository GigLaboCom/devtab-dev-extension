---
title: JSONPath tester (RFC 9535)
description: 'Run a JSONPath query (RFC 9535) on a JSON document in a browser tab: every match with its path and its value as written. Nothing leaves your computer.'
draft: true
keywords: [jsonpath, jsonpath tester, jsonpath evaluator, json query, rfc 9535, jsonpath filter, extract from json]
params:
  keyphrases: [jsonpath tester, jsonpath evaluator]
---

# JSONPath tester (RFC 9535)

{{facts.summary}}

{{media.demo}}

JSON Query runs a JSONPath query on a JSON document and lists every node it selects: its normalized path and its value.
The query language is the one RFC 9535 defines, with its five functions: length(), count(), match(), search() and
value(). The tool runs in the browser tab and works offline: the document is never sent anywhere.

Values are shown as the document writes them. Numbers are compared exactly, so a 20-digit id is neither rounded nor
confused with its neighbour, and a key that repeats is kept.

## How it works {#how}

Paste a document into {{ui:fields.document}} and type a query into {{ui:fields.query}}. There is no button to press:
the query runs a moment after you stop typing, and {{ui:fields.results}} lists the nodes in the order RFC 9535 gives,
each with its {{ui:table.path}} and its {{ui:table.value}} on one line.

The query is checked on every key. An error names its position, the place is marked under the field, and a click on the
message selects it. Until the query is valid again, the results of the last valid query stay, and the line above them
says so.

{{ui:options.copyValues}} copies every value as a JSON array indented by two spaces; {{ui:options.copyPaths}} copies the
paths, one per line. Both take all the results, not only the rows shown. The icons in each row copy one path or one
value.

The query runs in a background worker, so the page keeps answering. A query that takes longer than
{{facts.limits.TIMEOUT_MS}} ms is stopped; {{ui:allow}} runs it once more with a longer limit.

## Step by step {#steps}

### Select values from a document {#tour.main}

1. Paste a JSON document into {{ui:fields.document}}. {#step.main.document}
2. Type a query: each match appears with its path and its value. {#step.main.query}
3. A filter keeps what passes a test: the titles of books under 10. {#step.main.filter}
4. {{ui:options.copyValues}} copies every value as a JSON array. {#step.main.copy}

### Large numbers, compared exactly {#tour.exact}

{{media.shot.exact}}

1. The two ids differ only in the last digit. {#step.exact.document}
2. The filter selects one of them, and a note says the numbers are kept as written. {#step.exact.query}
3. The copied value is the number as written, not rounded. {#step.exact.copy}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
