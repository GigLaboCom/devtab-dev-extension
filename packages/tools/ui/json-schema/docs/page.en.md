---
title: JSON Schema validator and generator
description: 'Validate JSON against a JSON Schema (draft 4 to 2020-12) in a browser tab, see each violation in place, or generate a schema from samples. Offline.'
draft: true
keywords: [json schema validator, validate json schema, json schema generator, generate json schema, json schema 2020-12, openapi schema]
params:
  keyphrases: [json schema validator, json schema generator]
---

# JSON Schema validator and generator

{{facts.summary}}

{{media.demo}}

JSON Schema checks a JSON document against a schema and lists every violation: where it is in the document, what is
wrong, and which keyword of the schema says so. It also does the reverse: it writes a schema from one or more sample
documents. It runs in the browser tab and works offline, and it never fetches anything: schemas that a `$ref` points to
are pasted on the page.

Numbers are compared exactly: 0.3 is a multiple of 0.1, and a 20-digit number is not rounded. When a key repeats in the
document, every value is checked.

## How it works {#how}

In {{ui:options.validate}}, paste the schema into {{ui:panes.schema}} and the document into {{ui:panes.document}}. There
is no button to press: the check runs a moment after you stop typing. The line under the schema names its draft, read
from `$schema`, or from {{ui:options.draftWithoutSchema}} when the schema has none.

The schema is checked against its meta-schema first. If it has mistakes, they are listed under
{{ui:panes.problems}}, and the document is checked once the schema is valid.

Otherwise the tool says {{ui:messages.valid}} or lists the {{ui:panes.violations}}. Each row has the place in the
document (a JSON Pointer with its line and column), a sentence on what to fix, and the keyword's place in the schema.
A failed `anyOf` or `oneOf` shows the cause in each branch under it. Click the place to put the caret there.
{{ui:panes.copyViolations}} copies them all as text, one per line.

A `$ref` to another file is never fetched: the tool names it. {{ui:options.addReferenced}} opens a field for that
schema; it is found by its `$id`.

{{ui:options.generateSchema}} takes one or more JSON values in {{ui:panes.samples}}, one after another (JSON Lines works).
The schema gets the types it saw; a property is required when every sample has it. {{ui:options.validateWithIt}} moves
the schema to {{ui:options.validate}}.

The work runs in a background worker, so the page keeps answering. A check that takes longer than
{{facts.limits.TIMEOUT_MS}} ms is stopped; {{ui:options.allowLong}} runs it once more with a longer limit.

## Step by step {#steps}

### Find what breaks a document {#tour.main}

1. Paste a schema. The line under it names the draft. {#step.main.schema}
2. Paste the document: each violation shows where it is and what to fix. {#step.main.document}
3. Click the place to put the caret there. {#step.main.place}
4. Fix the value: the document is valid. {#step.main.fix}

### Generate a schema from samples {#tour.generate}

{{media.shot.generated}}

1. Choose {{ui:options.generateSchema}}. {#step.generate.task}
2. Paste samples: the schema has their types; what all share is required. {#step.generate.samples}
3. {{ui:options.validateWithIt}} takes the schema to {{ui:options.validate}}. {#step.generate.validate}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.validate}} checks a document against a schema; {{ui:options.generateSchema}} writes a schema from
  samples. {#setting.task}
- The draft for a schema without `$schema`. A schema that names its draft is read by that draft. {#setting.draft}
- Checks `format` (dates, email addresses, host names, IP addresses, URIs, UUIDs and the rest) instead of treating it
  as a note, in every draft. {#setting.formats}
- The draft the generated schema is written for: its `$schema` and the keywords it may use. {#setting.inferDraft}
- A position that holds only strings, with up to {{facts.limits.MAX_ENUM}} different values, gets an `enum` (a single
  value gets a `const`). {#setting.enums}
- A position of strings that share a format gets that `format`. {#setting.inferFormats}
- Adds `"additionalProperties": false` to every object. {#setting.closed}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
