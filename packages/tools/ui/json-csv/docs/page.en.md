---
title: JSON to CSV and CSV to JSON converter
description: 'Turn a JSON array into CSV for Excel or Google Sheets, and CSV back into JSON. Numbers stay as written, and the table never leaves your computer.'
draft: true
keywords: [json to csv, csv to json, convert json to csv, json to excel, csv to json converter, tsv to json]
params:
  keyphrases: [json to csv, csv to json]
---

# JSON to CSV and CSV to JSON

{{facts.summary}}

{{media.demo}}

The JSON and CSV tool turns a JSON array into a table that a spreadsheet opens, and a CSV file back into JSON. It runs
in the browser tab and works offline: the data is never sent anywhere.

Numbers keep the digits they were written with, so a 20-digit id is not rounded. Columns follow the order in which the
keys first appear, and a nested object becomes columns named with dots, such as `address.city`.

## How it works {#how}

Choose {{ui:history.kinds.to-csv}} or {{ui:history.kinds.to-json}}, then paste the text, or open a file with
{{ui:options.openFile}}. A `.json` file switches to {{ui:history.kinds.to-csv}}, a `.csv` or `.tsv` file to
{{ui:history.kinds.to-json}}. The result appears at once. Under the input the tool says whether the input is valid, or
names the line and the column of the first error. Notes under the result give the size of the table and say what CSV
cannot keep.

{{ui:options.swap}} puts the result into the input and turns the direction around, with the same delimiter. Input of up
to {{facts.limits.LIVE_INPUT}} characters is converted on every change; a larger one waits for {{ui:options.run}} and is
converted in a background worker. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### From JSON to CSV and back {#tour.main}

1. Paste a JSON array: each key becomes a column, nested ones with dots. {#step.main.paste}
2. Choose {{ui:delimiters.semicolon}} for a spreadsheet that reads decimal commas. {#step.main.delimiter}
3. {{ui:options.swap}} turns the CSV back into JSON. {#step.main.swap}
4. {{ui:options.nest}} rebuilds the nested object from the dotted column. {#step.main.nest}

### Open a CSV file from a spreadsheet {#tour.file}

1. Open a CSV file: the delimiter is found, and a zip code keeps its leading zero. {#step.file.open}
2. Without {{ui:options.detectTypes}}, every value stays a string. {#step.file.types}

## Settings {#settings}

{{facts.settings}}

- Which way the tool converts. Opening a file chooses it for that visit only. {#setting.direction}
- In {{ui:history.kinds.to-csv}}, writes the column names as the first line. In {{ui:history.kinds.to-json}}, reads the
  first line as the names; without it every row becomes an array. {#setting.header}
- The character between the fields of the CSV the tool writes. {#setting.csvDelimiter}
- Turns a nested object into columns named with dots. Off, the object is written into one cell as JSON text.
  {#setting.csvFlatten}
- What ends each line of the CSV. CRLF is what the CSV standard (RFC 4180) asks for. {#setting.csvNewline}
- Puts every field in quotes, not only the ones that need them. {#setting.csvQuoteAll}
- A cell that starts with = + - @ or a tab gets a ' in front, so a spreadsheet shows it as text and does not run it as a
  formula. {#setting.csvProtectFormulas}
- Adds a byte order mark at the start of the saved file, so Excel reads it as UTF-8. {{kit:copy.copy}} is not changed.
  {#setting.csvBom}
- The delimiter of the CSV the tool reads. {{ui:delimiters.auto}} finds it from the text and says which one it chose.
  {#setting.jsonDelimiter}
- Writes numbers and true or false as JSON values. A number with a leading zero, such as 01234, stays a string.
  {#setting.jsonDetectTypes}
- What an empty cell becomes: null, an empty string, or no key at all. {#setting.jsonEmpty}
- Turns a column such as `address.city` into a nested object. {#setting.jsonNest}
- How the JSON result is indented, or one line without spaces. {#setting.jsonIndent}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
