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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
