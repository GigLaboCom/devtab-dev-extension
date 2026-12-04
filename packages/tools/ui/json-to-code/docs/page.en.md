---
title: JSON to TypeScript, Go, Rust and Python types
description: 'Generate TypeScript interfaces, Go structs, Rust serde structs or Python TypedDicts from a JSON sample in a browser tab. The sample never leaves your computer.'
draft: true
keywords:
  [json to typescript, json to go, json to rust, json to python, json to interface, json to struct, typeddict, generate types from json]
params:
  keyphrases: [json to typescript, json to go struct]
---

# JSON to TypeScript, Go, Rust and Python types

{{facts.summary}}

{{media.demo}}

JSON to Code reads a sample of JSON, such as an API response or a log record, and writes the type declarations that
describe it: TypeScript interfaces, Go structs with `json` tags, Rust structs for `serde`, or a Python `TypedDict`. It
runs in the browser tab and works offline: the sample is never sent anywhere.

The types come from the sample alone. An integer stays an integer and a fraction becomes a float, so a 20-digit id is
an unsigned 64-bit integer in Go and Rust, not a rounded number. Strings stay strings, even when they look like dates.

## How it works {#how}

Paste or type JSON into {{ui:panes.sample}}. The declarations appear in {{ui:panes.result}} at once. Each nested object
becomes a type of its own, named after its key; the top one is named by {{ui:options.rootType}}. Choose the language in
{{ui:options.language}}; {{ui:options.declaration}} and {{ui:options.export}} apply to TypeScript only and keep their
values while another language is chosen.

Several JSON values one after another, such as JSON Lines, are samples of one type. A key that some of them lack becomes
optional, and a value that is `null` in some of them makes its type allow `null`; a note under the result says how many
samples were merged. Comments and trailing commas are accepted, as in a config file. When the sample is not valid JSON,
the line under it names the line and the column of the error; press it to put the caret there.

A sample of up to {{facts.limits.LIVE_INPUT}} characters is read on every change. A larger one waits for
{{ui:options.generate}} (Ctrl+Enter) and is read in a background worker, so the page keeps answering. The tool takes up
to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### From a sample to Go structs {#tour.main}

1. Paste JSON: its TypeScript types appear at once. {#step.main.paste}
2. {{ui:options.rootType}} names the top type. {#step.main.root}
3. Choose Go for structs with json tags. {#step.main.go}
4. {{kit:copy.copy}} takes the result. {#step.main.copy}

### Several samples {#tour.merge}

{{media.shot.merged}}

1. Paste two samples: a key one of them lacks becomes optional. {#step.merge.samples}
2. Turn off {{ui:options.export}} to drop the word export. {#step.merge.export}

## Settings {#settings}

{{facts.settings}}

- The language of the result: TypeScript interfaces, Go structs with `json` tags, Rust structs with `serde` attributes,
  or Python `TypedDict` classes. {#setting.language}
- TypeScript only: write each object as an `interface` or as a `type` alias. {#setting.declaration}
- TypeScript only: put `export` before every declaration. {#setting.exportTypes}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
