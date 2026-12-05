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

## Questions and answers {#faq}

### How does it choose the type of a number? {#faq.numbers}

From the number as it is written, not from its value in JavaScript. A whole number is a 64-bit integer: `int64` in Go,
`i64` in Rust, `int` in Python. A whole number above the signed 64-bit range that fits an unsigned one, such as
`12345678901234567890`, is `uint64` in Go and `u64` in Rust. A number with a fraction or an exponent, `1.0` and `2e3`
among them, is a float: `float64`, `f64`, `float`; so is a whole number too large for both. When one key holds several
kinds across the samples, the widest wins. TypeScript has one type for all of them, `number`.

### Why is a field optional, or why does it allow null? {#faq.optional}

Several samples, such as JSON values one after another or the objects of one array, are merged into one type. A key that
some of them lack becomes optional: `?` in TypeScript, `omitempty` in the Go tag, `Option` with `skip_serializing_if` in
Rust, `NotRequired` in Python. A value that is `null` in some of them makes the type allow `null`: `| null` in
TypeScript, a pointer in Go, `Option` in Rust, `| None` in Python. The two are kept apart, because a missing key and a
key set to `null` are different JSON. A note under the result says how many samples were merged.

### What type does an empty array, an empty object or a mixed array get? {#faq.empty}

An empty array says nothing about its items: it is `unknown[]` in TypeScript, `[]any` in Go, `Vec<serde_json::Value>` in
Rust and `list[Any]` in Python. An empty object is a map: `Record<string, unknown>`, `map[string]any`,
`serde_json::Map<String, serde_json::Value>`, `dict[str, Any]`. Values of several kinds in one place are a union in
TypeScript and Python, such as `(string | number | boolean | null)[]`, and any value in Go and Rust (`any`,
`serde_json::Value`). When another sample has items or keys in the same place, the empty one decides nothing, so adding
a fuller sample gives a real type.

### Why is a date a string? {#faq.dates}

JSON has no date type: its values are objects, arrays, numbers, strings, `true`, `false` and `null`
([RFC 8259, section 3](https://www.rfc-editor.org/rfc/rfc8259.html#section-3)). A date is a string, and the tool keeps it a
string, even when it looks like `2026-11-19T10:00:00Z`. It does not guess from what a string looks like, so ids, UUIDs
and enum values are strings too.

### What is the difference between interface and type? {#faq.declaration}

In TypeScript, {{ui:options.declaration}} writes every object either as `interface Root { … }` or as the alias
`type Root = { … };`. The fields are the same in both. A root that is not an object with keys, such as an array, is
always a `type` alias. {{ui:options.export}} puts `export` before every declaration.

### How are the types named? {#faq.names}

The top type is named by {{ui:options.rootType}}, in PascalCase, and is `Root` when the field is empty. Every nested
object is a type named after its key: `owner` gives `Owner`. The item of an array takes the singular of the array's key,
so `categories` gives `Category` and `addresses` gives `Address`, or `Item` added where there is no plain singular:
`data` gives `DataItem`. Two objects with the same name and the same structure share one type; two different ones are
numbered, `User` and `User2`. Go writes its initialisms in capitals, such as `ID` and `URL`.

### What happens to keys that are not valid names in the language? {#faq.keys}

The JSON key is always kept exactly. TypeScript puts such a key in quotes: `"first-name": string`. Go makes a field name
of its words, `FirstName`, and keeps the key in the `json` tag. Rust makes a snake case field, `first_name`, with
`#[serde(rename = "first-name")]`, and writes a keyword as a raw identifier, such as `r#type`. Python switches to the
functional form of `TypedDict`, which takes any string as a key.

### What do the messages under the sample mean? {#faq.messages}

- A line and a column with a message: the sample is not valid JSON there; press it to put the caret on the place. The
  messages are those of {{tool:json}}, for example {{logic:unexpected end of input}} when an object or an array is not
  closed. Comments and trailing commas are not errors here.
- A duplicate key: a key repeats in one object. The type follows its last value, as `JSON.parse` does.
- {{ui:messages.large}} The sample is longer than {{facts.limits.LIVE_INPUT}} characters, so it is read when you ask.
- {{ui:messages.tooLarge max=MAX_INPUT}}

### How large a sample can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters. Up to {{facts.limits.LIVE_INPUT}} characters are read on every change; a
larger sample waits for {{ui:options.generate}} and is read in a background worker, so the page keeps answering.

### Is my JSON sent anywhere? {#faq.sent}

No. The types are written in the browser tab, the tool's code makes no network request, and it works offline. With Pro,
the history keeps the samples in this browser, in clear: a master password does not encrypt them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
