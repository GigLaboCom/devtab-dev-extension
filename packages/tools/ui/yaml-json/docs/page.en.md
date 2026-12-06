---
title: YAML to JSON converter, and JSON to YAML
description: 'Convert YAML to JSON and JSON to YAML in a browser tab. Errors name the line and column, anchors are expanded, and nothing you paste leaves your computer.'
draft: true
keywords: [yaml to json, json to yaml, yaml converter, yaml validator, yaml parser, convert yaml]
params:
  keyphrases: [yaml to json, json to yaml]
---

# YAML to JSON converter, and JSON to YAML

{{facts.summary}}

{{media.demo}}

The YAML and JSON tool converts YAML to JSON and JSON to YAML as you type. It reads YAML 1.2 or 1.1, expands anchors
and merge keys, turns several YAML documents into a JSON array, and names the line and the column of an error.

It runs in the browser tab, in a background worker, and works offline: the text is never sent anywhere. Numbers stay
as written, so a 20-digit id is not rounded, and keys keep their order.

## How it works {#how}

Choose the direction at the top, then paste or type into the left pane, or open a .yaml, .yml or .json file with
{{ui:options.openFile}}. The result appears on the right, and the line under the input says whether the text is valid.
An error names its line and column; press it to put the caret there.

Input of up to {{facts.limits.LIVE_INPUT}} characters is converted as you type. A larger one waits for
{{ui:options.run}} (Ctrl+Enter), and {{ui:options.cancel}} stops it. The tool takes up to
{{facts.limits.MAX_INPUT}} characters.

JSON has no comments, anchors, tags or YAML styles. Notes under the result say what was not carried over, that aliases
were expanded, how many documents became an array, and which numbers a JavaScript double cannot hold exactly.

From JSON to YAML, a string that a YAML 1.1 parser would read as something else, such as "yes" or "on", is written in
quotes, so older parsers read it back as the same string.

{{ui:options.swap}} puts the result into the input and turns the direction around. {{kit:copy.copy}} and
{{ui:options.save}} take the result.

## Step by step {#steps}

### Convert, minify, swap {#tour.main}

1. Paste YAML: it becomes JSON as you type. {#step.main.paste}
2. Choose {{ui:options.minified}} in {{ui:options.indent}} for JSON on one line. {#step.main.minify}
3. {{ui:options.swap}} turns the result back into YAML. {#step.main.swap}

### Anchors and merge keys {#tour.anchors}

1. Each alias is expanded and each merge key applied; the service's own keys win. {#step.anchors.merge}

### An error {#tour.error}

{{media.shot.error}}

1. A key out of line: the tool names the line and the column. {#step.error.indent}

## Settings {#settings}

{{facts.settings}}

- Which way the text is converted. {{ui:options.swap}} turns it around and takes the result along. {#setting.direction}
- How YAML is read. YAML 1.1 reads yes, no, on and off as booleans and 010 as an octal number, as older parsers do. A
  %YAML directive in the document wins over this setting. {#setting.version}
- The JSON's indent in spaces, a tab, or {{ui:options.minified}}: one line without spaces. {#setting.jsonIndent}
- The YAML's indent in spaces, from JSON to YAML. {#setting.yamlIndent}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Why is my YAML invalid? {#faq.invalid}

The tool names the line and the column of the first error, and how many more there are; press the error to put the
caret there. The message is the YAML parser's own, in English. The usual causes:

- A tab used for indentation: YAML indents with spaces only
  ([YAML 1.2.2, section 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
- Keys of one mapping that do not start at the same column.
- A value with `: ` in it, as in `a: b: c`: put such a value in quotes.
- A quote or a `[` that is never closed.
- The same key twice in one mapping: keys must be unique
  ([YAML 1.2.2, section 3.2.1.3](https://yaml.org/spec/1.2.2/#3213-node-comparison)).

### What do the tool's own errors mean? {#faq.errors}

Some valid YAML has no JSON form, and the tool stops rather than change the data:

- `.inf` and `.nan`: JSON numbers are finite ([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)).
- {{ui:errors.complexKey}}
- Two keys that differ in YAML but are the same text in JSON, such as `1` and `"1"`.
- An alias without an anchor before it, or one that points into the node that holds it: JSON has no cycles.
- {{ui:errors.mergeNeedsMaps}}
- A value that does not fit its tag, such as `!!int "abc"`.
- Aliases that expand to too many nodes: the tool takes it for an alias bomb and stops.

From JSON to YAML, the JSON is read strictly: {{logic:trailing comma}} or {{logic:comments are not allowed in JSON}}
stop it, and a key that repeats is refused, because YAML requires unique keys.

### Why does yes become true, or 010 become 8? {#faq.booleans}

It depends on {{ui:options.version}}. YAML 1.2, the default, reads only `true` and `false` as booleans ([YAML 1.2.2,
section 10.3.2](https://yaml.org/spec/1.2.2/#1032-tag-resolution)): `yes`, `no`, `on`, `off` and `y` stay strings, `010`
is the number 10 and `0o10` is 8. YAML 1.1, which many older parsers follow, reads `yes`, `no`, `on`, `off` and `y` as
booleans ([YAML 1.1 booleans](https://yaml.org/type/bool.html)), so the country code `NO` becomes `false`; there `010`
is the octal number 8, `0b101` is 5 and `1:20` is 80. A `%YAML` directive in the document wins over the setting. Keys
stay as written in both versions, and a value in quotes is always a string. From JSON to YAML, a string such as `"yes"`,
`"on"`, `"010"` or `"2024-01-15"` is written in quotes, so YAML 1.1 and 1.2 parsers both read it back as the same
string.

### Will it change my numbers, dates or the order of keys? {#faq.numbers}

No. Numbers are copied as written: `12345678901234567890` is not rounded, `1.50` stays `1.50` and `1e400` stays as it
is. When a number cannot be held exactly by a double, a note says that `JSON.parse` in JavaScript would change it. A
number written in a form JSON lacks is rewritten digit for digit: `0x1F` becomes `31` and `.5` becomes `0.5`. Keys keep
their order, keys that look like numbers too. Dates such as `2024-01-15` stay strings in both YAML versions.

### How are multi-line strings converted? {#faq.multiline}

As the YAML block styles say ([YAML 1.2.2, section 8.1](https://yaml.org/spec/1.2.2/#81-block-scalar-styles)): `|`
keeps each line break, so the JSON string has `\n` between the lines; `>` folds the lines into one, joined by spaces;
`|-` drops the line break at the end. From JSON to YAML, a string of several lines is written as a `|` block, and a long
line is never wrapped.

### How are anchors, aliases and merge keys converted? {#faq.anchors}

JSON has no references, so each alias `*name` becomes a copy of the node its anchor `&name` marks
([YAML 1.2.2, section 3.2.2.2](https://yaml.org/spec/1.2.2/#3222-anchors-and-aliases)), and each merge key `<<`
([merge key](https://yaml.org/type/merge.html)) is applied in both YAML versions: the mapping's own keys win over the
merged ones, and in `<<: [*a, *b]` the earlier mapping wins. A note says {{ui:notes.aliasesExpanded}}

### What is lost when YAML becomes JSON? {#faq.lost}

{{ui:notes.lostInJson}} A tag of YAML itself, such as `!!str` or `!!int`, is applied. A custom tag, such as `!Ref` or
`!Sub` in a CloudFormation template, is dropped and its value kept as plain YAML; a note names the first one with its
line and column. `!!binary` stays its Base64 text. Several documents separated by `---` become a JSON array with one
item per document, and an empty document is `null`. A text with only comments gives {{ui:messages.noDocument}}

### Is JSON valid YAML? {#faq.json}

Yes for YAML 1.2, which was made a strict superset of JSON
([YAML 1.2.2, section 1.2](https://yaml.org/spec/1.2.2/#12-yaml-history)): JSON pasted into YAML → JSON converts as it
is. The other way, YAML written from JSON is read back as the same data by YAML 1.2 and YAML 1.1 parsers.

### How large a file can it convert? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters, or a file of as many bytes; above that the tool says
{{ui:messages.tooLarge max=MAX_INPUT}} A larger file: {{ui:messages.fileTooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters are converted as you type. A larger input says
{{ui:messages.large}} and {{ui:options.cancel}} stops a conversion under way. Nesting deeper than
{{facts.limits.MAX_DEPTH}} levels stops it. A result too large to show is summed up by its size and its lines;
{{kit:copy.copy}} and {{ui:options.save}} still take all of it.

### Is the YAML I paste sent anywhere? {#faq.sent}

No. The conversion runs in a background worker in the browser tab, its code makes no network request, and it works
offline. A file you open is read in the tab and must be UTF-8: {{ui:messages.notUtf8}} With Pro, the
history keeps what you convert in this browser, in clear: a master password does not encrypt it, so secrets in a
configuration file are kept as written.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
