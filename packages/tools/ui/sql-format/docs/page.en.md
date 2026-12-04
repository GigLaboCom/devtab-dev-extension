---
title: SQL formatter for 14 dialects
description: 'Format SQL queries for reading: one clause per line, keyword case and indentation, 14 dialects. It runs in the browser tab: your query is never sent.'
draft: true
keywords: [sql formatter, format sql, sql beautifier, pretty print sql, postgresql formatter, mysql formatter]
params:
  keyphrases: [sql formatter, format sql online]
---

# SQL formatter for 14 dialects

{{facts.summary}}

{{media.demo}}

The SQL Formatter lays a query out for reading: each clause on its own line, the columns and conditions indented under
it, the keywords in the case you choose. It runs in the browser tab and works offline: the query is never sent
anywhere, which matters when it holds names, data or a password.

It changes the layout and nothing else. Comments stay where they were, and names and strings are kept as written.
Formatting does not check that the query is valid: a query the database would refuse can still be laid out.

## How it works {#how}

Paste or type a query into the field on the left, or open a `.sql` file with {{ui:options.openFile}}. The formatted
query appears in {{ui:panes.formatted}} a moment after the last edit. {{kit:copy.copy}} puts it on the clipboard,
{{ui:options.save}} saves it as a file.

Choose the {{ui:options.dialect}} your database speaks: PostgreSQL's `::`, MySQL's backticks or SQL Server's square
brackets are errors in {{ui:dialects.standard}}. When the query does not parse, the message under it names the line and
the column; press it to put the caret there. When the syntax belongs to other dialects, the message names them.

Formatting runs in a background worker, so the page keeps answering. A query of up to {{facts.limits.LIVE_INPUT}}
characters is formatted as you type; a larger one waits for {{ui:options.run}} (Ctrl+Enter). The tool takes up to
{{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Format a query {#tour.main}

1. Paste a query: one clause per line, at once. {#step.main.paste}
2. Choose {{ui:keywordCases.lower}} for lowercase keywords. {#step.main.lower}
3. {{ui:layouts.tabularLeft}} aligns the keywords in a column. {#step.main.layout}
4. {{kit:copy.copy}} puts the result on the clipboard. {#step.main.copy}

### An unclosed parenthesis {#tour.unclosed}

1. An unclosed parenthesis: the message names the line and the column. {#step.unclosed.error}

### Choose the dialect {#tour.dialect}

{{media.shot.dialect-error}}

1. {{ui:dialects.standard}} has no `::`; the message names dialects that do. {#step.dialect.error}
2. Choose PostgreSQL in {{ui:options.dialect}}: the query is laid out. {#step.dialect.choose}

## Settings {#settings}

{{facts.settings}}

- The SQL dialect of the query: which keywords, quotes and operators the formatter knows. {#setting.dialect}
- How keywords and data types are written. {{ui:keywordCases.preserve}} keeps them as typed. Names of tables,
  columns and functions are never changed. {#setting.keywordCase}
- How far each level is indented: 2 or 4 spaces, or a tab. {{ui:indents.tab}} is not offered with a tabular layout,
  which aligns with spaces. {#setting.indent}
- {{ui:layouts.standard}} puts the contents of each clause on the lines under it. {{ui:layouts.tabularLeft}} and
  {{ui:layouts.tabularRight}} put the keywords in a column of their own, aligned to the left or to the right, and the
  contents next to them. {#setting.layout}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
