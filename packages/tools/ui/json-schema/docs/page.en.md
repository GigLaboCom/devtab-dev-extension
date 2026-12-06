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
{{facts.limits.TIMEOUT_MS}} ms is stopped; a button next to the message runs it once more with a longer limit.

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

## Questions and answers {#faq}

### Why is my document valid when a value breaks its `format`? {#faq.format}

Because `format` is a note until you ask for the check: the standard says that format validation must be off by default
([JSON Schema 2020-12 Validation, section 7.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-validation-01#section-7.2.1)).
Turn on {{ui:options.checkFormats}}, and `date-time`, `date`, `time`, `duration`, `email`, `hostname`, `ipv4`, `ipv6`,
`uri`, `uuid`, `regex` and the other formats of the standard are checked, in every draft. A schema whose meta-schema
names the format-assertion vocabulary has its formats checked with the switch off too. A format the standard does not
define is never checked. Internationalized host names are checked without the Bidi rule of
[RFC 5893](https://www.rfc-editor.org/rfc/rfc5893.html).

### Why does it say a property is not allowed? {#faq.additional}

Two keywords forbid properties, and the violation names the one that did. `additionalProperties` sees only `properties`
and `patternProperties` of the same schema object
([JSON Schema 2020-12, section 10.3.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.3.2.3)):
a property declared in an `allOf` branch or in a schema that `$ref` points to is additional to it. From 2019-09 on,
`unevaluatedProperties` sees every property that the subschemas applied in place have evaluated, those of `allOf` and
`$ref` included ([section 11.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-11.3)). To
extend a closed schema with `allOf`, write `"unevaluatedProperties": false` once at the top instead of
`"additionalProperties": false` in each part.

### What does a violation of `oneOf` or `anyOf` mean? {#faq.oneof}

`anyOf` needs at least one of its schemas to match, `oneOf` exactly one
([JSON Schema 2020-12, section 10.2.1](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-10.2.1)).
When a value matches more than one schema of a `oneOf`, the violation says how many and which, counted from 0 as in the
keyword's place: the schemas overlap, and `anyOf` may be what you meant. When it matches none, the causes in each
branch are listed under the violation. If only one branch has the value's type, its own violations are shown instead,
since that is the branch you meant.

### Why is a `$ref` not resolved? {#faq.ref}

The tool never fetches a schema: a `$ref` to another file is an identifier, and the standard says a validator should
not assume a network request
([JSON Schema 2020-12, section 8.2.3](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-8.2.3)).
Such a reference is listed under {{ui:panes.problems}} with the `$id` the missing schema must have. Press
{{ui:options.addReferenced}}:
{{ui:messages.referencedHint}} You can add up to {{facts.limits.MAX_REFERENCED}}. A referenced schema without `$id`
says {{ui:notes.noId}} A `$ref` inside the schema that points to nothing in it is a problem of the schema too.

### Which drafts does it support, and how does it choose one? {#faq.drafts}

[2020-12](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01),
[2019-09](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-02),
[draft 7](https://datatracker.ietf.org/doc/html/draft-handrews-json-schema-01),
[draft 6](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-01) and
[draft 4](https://datatracker.ietf.org/doc/html/draft-zyp-json-schema-04). The draft is read from the schema's
`$schema`, with http or https, with or without the closing `#`; a schema without `$schema` is read by
{{ui:options.draftWithoutSchema}}, {{facts.defaults.draft}} by default. The line under the schema says which draft it
is and where it came from. The schema is first checked against that draft's meta-schema, and its mistakes are listed
under {{ui:panes.problems}}. Every required test of the official JSON-Schema-Test-Suite passes in all five drafts.

### Why does `pattern` match a value it should not? {#faq.pattern}

A pattern is not anchored: `[a-z]+` matches `"abc1"`, because part of it matches. Write `^[a-z]+$` to match the whole
value. Patterns are JavaScript regular expressions with the `u` flag
([JSON Schema 2020-12, section 6.4](https://datatracker.ietf.org/doc/html/draft-bhutton-json-schema-01#section-6.4)).
A pattern that is not a valid regular expression is a problem of the schema, with the browser's reason.

### Why does it say validation takes too long? {#faq.slow}

A check that runs longer than {{facts.limits.TIMEOUT_MS}} ms is stopped, so the page keeps answering. The usual cause is
a `pattern` such as `(a+)+`, which some strings make a regular expression try for a very long time.
The button next to the message runs the check once more with a limit of {{facts.limits.LONG_TIMEOUT_MS}} ms. The checks of
formats take time in proportion to the string.

### How large a schema and document can it take? {#faq.limits}

A schema, and each referenced schema, of up to {{facts.limits.MAX_SCHEMA}} characters; a document, or samples, of up to
{{facts.limits.MAX_DOCUMENT}}. The page shows the first {{facts.limits.MAX_ROWS}} violations, and
{{ui:panes.copyViolations}} copies up to {{facts.limits.MAX_VIOLATIONS}}; past that the list stops and says so, and
whether the document is valid is still decided.

### Are my schema and document sent anywhere? {#faq.sent}

No. The check runs in a background worker of the browser tab, its code makes no network request, and a `$ref` is never
fetched, so it works offline too. With Pro, the history keeps the schema, the document, the referenced schemas and the
samples in this browser, in clear: a master password does not encrypt them.

### How does it generate a schema from JSON? {#faq.generate}

{{ui:options.generateSchema}} reads one or more JSON values in {{ui:panes.samples}}. Each position gets the types its
values have: `integer` when every number is whole. Objects are merged, and a property is required when every object at
that place has it. `enum`, `format` and `"additionalProperties": false` are added only when you turn on
{{ui:options.enums}}, {{ui:options.formats}} or {{ui:options.noAdditional}}; a position with more than
{{facts.limits.MAX_ENUM}} different strings gets no `enum`. Every sample is valid against the schema made from it, and
{{ui:options.validateWithIt}} lets you check more documents with it.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
