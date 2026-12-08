---
title: 'SQL formatter: format SQL online, 14 dialects'
description: 'SQL beautifier and SQL query formatter: one clause per line, keyword case and indentation, 14 dialects. It runs in the browser tab: your query is never sent.'
draft: true
keywords: [sql formatter, format sql, sql beautifier, pretty print sql, postgresql formatter, mysql formatter]
params:
  keyphrases: [sql formatter, format sql]
---

# SQL formatter: format SQL queries online, 14 dialects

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

## Questions and answers {#faq}

### Does it check that my SQL is valid? {#faq.valid}

No: {{ui:panes.notChecked}} The formatter reads the query only as far as it needs to lay it out. A query the database
would refuse, with a column that does not exist or even words that are not SQL, is still laid out. Only what it cannot
read in the chosen {{ui:options.dialect}} stops it, with a message that names the line and the column.

### What do the error messages mean? {#faq.errors}

Each message starts with the line and the column; press it to put the caret there.

- {{ui:errors.endsTooEarly}}: the query stops before a parenthesis, a `CASE` or a statement is closed.
- An unexpected piece of the query, in quotes: the formatter cannot read it here. A closing parenthesis too many is
  `")"`; a `CASE` without `END` stops at the word after it; a string without its closing quote is shown from the quote.
- {{ui:errors.unclosedComment}}: a block comment that never closes.
- Brackets nested more than {{facts.limits.MAX_NESTING}} levels deep are refused before formatting, which would take
  too long; {{ui:errors.tooDeep}} is said when the formatter runs out of stack on deep nesting.
- {{ui:errors.changed}}: the result would differ from your query in more than spaces, line breaks and keyword case,
  so it is not shown.
- {{ui:messages.notUtf8}} A file must be UTF-8.

### Why does it say Standard SQL does not have this syntax? {#faq.dialect}

{{ui:dialects.standard}} has no syntax of a particular database. When the query does not parse there and shows a sign
of another dialect outside its strings and comments, the message names the dialects to try:

- a backtick: {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}}, {{logic:Spark}}, {{logic:ClickHouse}};
- `::`: {{logic:PostgreSQL}}, {{logic:Redshift}}, {{logic:DuckDB}}, {{logic:Snowflake}};
- a name in square brackets: {{logic:SQL Server}};
- `#` at the start of a line: {{logic:MySQL}}, {{logic:MariaDB}};
- `$1`: {{logic:PostgreSQL}}, {{logic:DuckDB}}.

Choose your database in {{ui:options.dialect}} and the query is laid out.

### Which SQL dialects does it support? {#faq.dialects}

{{ui:dialects.standard}}, {{logic:PostgreSQL}}, {{logic:MySQL}}, {{logic:MariaDB}}, {{logic:SQLite}}, {{logic:SQL
Server}} (T-SQL), {{logic:Oracle PL/SQL}}, {{logic:BigQuery}}, {{logic:Snowflake}}, {{logic:Redshift}}, {{logic:Spark}},
{{logic:Trino}}, {{logic:DuckDB}} and {{logic:ClickHouse}}; {{facts.defaults.dialect}} by default. The dialect decides
which quotes, comments, operators and keywords the formatter knows. `#`, for example, starts a comment in
{{logic:MySQL}}, {{logic:MariaDB}}, {{logic:BigQuery}} and {{logic:ClickHouse}}, is an operator in {{logic:PostgreSQL}},
{{logic:SQL Server}} and {{logic:Redshift}}, and is an error in the others. Query parameters stay as written: `?`,
`:name`, `@name`, `$1`, or {{logic:ClickHouse}}'s `{id:UInt32}`.

### Will formatting change my query? {#faq.changes}

Only its layout and, unless you choose {{ui:keywordCases.preserve}}, the case of keywords and data types. Comments stay
where they were, a block comment over several lines comes out byte for byte, and strings, quoted names and numbers are
kept as written. Names of tables, columns and functions keep their case. Before the result is shown, it is compared
with your query word by word; if anything else differs, the tool says {{ui:errors.changed}} instead. Line breaks in the
result are line feeds, while a line break inside a string is kept as it was.

### How do the layouts and the keyword case differ? {#faq.modes}

{{ui:layouts.standard}}, the default, puts each clause on its own line and its columns and conditions indented under
it. {{ui:layouts.tabularLeft}} and {{ui:layouts.tabularRight}} put the keywords in a column of their own, aligned to
the left or to the right, with their contents next to them; they align with spaces, so {{ui:indents.tab}} is not offered
with them. {{ui:options.keywordCase}} is {{facts.defaults.keywordCase}} by default, or {{ui:keywordCases.lower}}, or
{{ui:keywordCases.preserve}} to keep keywords as typed. A comma stays at the end of its line: there is no option to
put commas first.

### Can it format several statements at once? {#faq.statements}

Yes. Statements separated by `;` are laid out one after another, with an empty line between them. In
{{logic:Oracle PL/SQL}}, the statements between `BEGIN` and `END` are laid out each on its own, without being indented
under the block.

### Can I keep part of a query as it is? {#faq.disable}

Yes. Text between the comments `/* sql-formatter-disable */` and `/* sql-formatter-enable */` comes out as it stands.

### How large a query can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:messages.tooLarge max=MAX_INPUT}} A query of up to
{{facts.limits.LIVE_INPUT}} characters is formatted as you type. A larger one says {{ui:messages.large}} Formatting
runs in a background worker, so the page keeps answering, and a run that takes too long is stopped. A very long result
is not shown in the field, but {{kit:copy.copy}} and {{ui:options.save}} still take all of it.

### Is my query sent anywhere? {#faq.sent}

No. The query is formatted in a worker of the browser tab, and the tool's code makes no network request, so it works
offline too. With Pro, the history keeps the query, the options and the result in this browser. A query with a password
or a secret key written in it, such as `IDENTIFIED BY` or `PASSWORD '…'`, is kept only encrypted with a master
password, and not at all without one or while the history is locked. Other data in a query is kept as typed.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
