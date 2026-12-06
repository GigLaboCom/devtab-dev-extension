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

## Questions and answers {#faq}

### Which JSON can it turn into CSV? {#faq.shapes}

- An array of objects: each object is a row, and the columns are all their keys, in the order in which each key first
  appears. A key that a row does not have is an empty cell.
- One object: one row.
- An array of arrays: each array is a row as it is, and rows may differ in length.
- An array of plain values: one column named `value`.

Any other JSON, such as a number at the top, says {{ui:reasons.rootShape}}. The items of the array must all be of one
kind; when one differs, the tool names the kind of the first item and of that one, with its line and column. An empty
array says {{ui:notes.emptyArray}}

### How are nested objects and arrays converted? {#faq.nested}

With {{ui:options.flatten}} on, a nested object becomes columns named with dots, on every level: `address.city`,
`address.geo.lat`. An array goes into one cell as compact JSON text, such as `["a","b"]`, and so does an empty object
`{}`. With {{ui:options.flatten}} off, a nested object is JSON text in one cell too. A row that has both a key with a dot,
such as `"a.b"`, and a nested object that gives the same column is an error, because a row can't have two values for
one column.

Going back, {{ui:options.nest}} turns the dotted columns into nested objects again. The JSON text of an array is read
back as a string.

### What do the error messages mean? {#faq.messages}

Each error names the line and the column; press it to put the caret there.

- {{ui:reasons.unclosedQuote}}: a field that starts with `"` has no closing quote, so the rest of the file would be
  one field. The place named is the opening quote.
- {{ui:reasons.textAfterQuote}}: in CSV a quote inside a quoted field is written twice
  ([RFC 4180, section 2](https://www.rfc-editor.org/rfc/rfc4180.html#section-2), rule 7).
- A row with more fields than the header row is an error at the start of that row. A row with fewer fields is not:
  its missing cells are empty, and a note counts such rows.
- A key that repeats in one object of the JSON: a row can't have two values for one column
  ([RFC 8259, section 4](https://www.rfc-editor.org/rfc/rfc8259.html#section-4)).
- With {{ui:options.nest}} on, a column such as `a` next to `a.b`: `a` would be both a value and an object.
- JSON that is not valid gets the same messages as {{tool:json}}.

### How does it choose the delimiter? {#faq.delimiter}

The CSV it writes uses {{ui:options.delimiter}}: {{facts.defaults.csvDelimiter}} by default, or
{{ui:delimiters.semicolon}}, {{ui:delimiters.tab}} or {{ui:delimiters.pipe}}. A field is quoted when it holds that
delimiter, a quote or a line break, so with {{ui:delimiters.semicolon}} a decimal comma such as `1,5` needs no quotes.

Reading CSV with {{ui:delimiters.auto}}, the tool reads the first records with each of the four. A delimiter fits when
every one of those records has the same number of fields, at least two; the one that gives the most fields wins. A note
names the delimiter it chose. When none fits, it says {{ui:notes.fallback}} A `.tsv` file is read with
{{ui:delimiters.tab}}.

### Why does a number stay a string in the JSON? {#faq.types}

With {{ui:options.detectTypes}} on, a cell becomes a JSON number only when it is written as a JSON number
([RFC 8259, section 6](https://www.rfc-editor.org/rfc/rfc8259.html#section-6)). So `007` and a zip code such as `01234` keep
their leading zero as strings, and so do `+1`, `1,5`, `.5`, `1 000` and dates. `true` and `false`, also as `True`,
`TRUE`, `False` and `FALSE`, become JSON true and false; the text `null` stays a string. A number is copied with its
digits as written, so a 20-digit id is not rounded. With {{ui:options.detectTypes}} off, every cell is a string.

### Will CSV and back give me the same JSON? {#faq.roundtrip}

Not always, and the tool says what will differ: a note under the CSV lists what CSV does not keep.

- `null`, an empty string and a missing key all become an empty cell. Going back, {{ui:options.emptyCells}} decides what
  an empty cell becomes: {{ui:empties.null}}, {{ui:empties.string}} or {{ui:empties.omit}}.
- A string that looks like a number or true or false, such as `"42"`, is read back as one.
- An array, or an object with {{ui:options.flatten}} off, is read back as a string of JSON text.
- Nesting comes back only with {{ui:options.nest}}.
- An empty key becomes a column without a name, read back as `column_N`.

### What does {{ui:options.bom}} do? {#faq.bom}

It puts a byte order mark, U+FEFF, at the start of the file that {{ui:options.save}} writes, which marks the text as
UTF-8 ([RFC 3629, section 6](https://www.rfc-editor.org/rfc/rfc3629.html#section-6)). {{kit:copy.copy}} copies the text
without it. Opening a file, the tool reads only UTF-8; a file in another encoding says {{ui:status.notUtf8}} A byte
order mark at the start of a CSV or a JSON is skipped.

### How large a file can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that, {{ui:status.tooLarge max=MAX_INPUT}} A file of more bytes
than that is not read: {{ui:status.fileTooLarge max=MAX_INPUT}} Input of up to {{facts.limits.LIVE_INPUT}} characters
is converted on every change. A larger one says {{ui:status.large}} and is
converted in a background worker. JSON nested deeper than {{facts.limits.MAX_DEPTH}} levels is refused, and so is a
dotted column name of that many levels with {{ui:options.nest}} on.

### Is my data sent anywhere? {#faq.sent}

No. The tool converts in the browser tab, and its code makes no network request, so it works offline too. With Pro, the
history keeps tables of up to {{facts.limits.LIVE_INPUT}} characters in this browser, in clear: a master password does
not encrypt them. A larger table is not kept at all, not even its options.

### Which standards does it follow? {#faq.standards}

[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180.html) for CSV: a field with the delimiter, a quote or a line break is
quoted, a quote inside is doubled, and lines end with {{facts.defaults.csvNewline}} unless you choose LF in
{{ui:options.lineBreaks}}. Reading, it also takes lines that end with LF or CR alone, skips blank lines, and keeps the
spaces around a value as part of it. [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html) for JSON.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
