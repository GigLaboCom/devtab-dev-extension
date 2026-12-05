---
title: JSONPath tester (RFC 9535)
description: 'Run a JSONPath query (RFC 9535) on a JSON document in a browser tab: every match with its path and its value as written. Nothing leaves your computer.'
draft: true
keywords: [jsonpath, jsonpath tester, jsonpath evaluator, json query, rfc 9535, jsonpath filter, extract from json]
params:
  keyphrases: [jsonpath tester, jsonpath evaluator]
---

# JSONPath tester (RFC 9535)

{{facts.summary}}

{{media.demo}}

JSON Query runs a JSONPath query on a JSON document and lists every node it selects: its normalized path and its value.
The query language is the one RFC 9535 defines, with its five functions: length(), count(), match(), search() and
value(). The tool runs in the browser tab and works offline: the document is never sent anywhere.

Values are shown as the document writes them. Numbers are compared exactly, so a 20-digit id is neither rounded nor
confused with its neighbour, and a key that repeats is kept.

## How it works {#how}

Paste a document into {{ui:fields.document}} and type a query into {{ui:fields.query}}. There is no button to press:
the query runs a moment after you stop typing, and {{ui:fields.results}} lists the nodes in the order RFC 9535 gives,
each with its {{ui:table.path}} and its {{ui:table.value}} on one line.

The query is checked on every key. An error names its position, the place is marked under the field, and a click on the
message selects it. Until the query is valid again, the results of the last valid query stay, and the line above them
says so.

{{ui:options.copyValues}} copies every value as a JSON array indented by two spaces; {{ui:options.copyPaths}} copies the
paths, one per line. Both take all the results, not only the rows shown. The icons in each row copy one path or one
value.

The query runs in a background worker, so the page keeps answering. A query that takes longer than
{{facts.limits.TIMEOUT_MS}} ms is stopped; a button next to the message runs it once more with a longer limit.

## Step by step {#steps}

### Select values from a document {#tour.main}

1. Paste a JSON document into {{ui:fields.document}}. {#step.main.document}
2. Type a query: each match appears with its path and its value. {#step.main.query}
3. A filter keeps what passes a test: the titles of books under 10. {#step.main.filter}
4. {{ui:options.copyValues}} copies every value as a JSON array. {#step.main.copy}

### Large numbers, compared exactly {#tour.exact}

{{media.shot.exact}}

1. The two ids differ only in the last digit. {#step.exact.document}
2. The filter selects one of them, and a note says the numbers are kept as written. {#step.exact.query}
3. The copied value is the number as written, not rounded. {#step.exact.copy}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Which query language does it use? {#faq.language}

JSONPath as [RFC 9535](https://www.rfc-editor.org/rfc/rfc9535.html) defines it, the whole standard: its grammar, the rules
for function arguments ([section 2.4.3](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.3)) and its five functions,
length(), count(), match(), search() and value(). The tool passes every case of the RFC 9535 compliance test suite,
the valid queries and the invalid ones. It reads no other query language: a jq filter or a JMESPath expression is an
error. The document is strict JSON ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259.html)).

### How do I filter by a value? {#faq.filter}

With a filter selector, `[?…]` ([RFC 9535, section 2.3.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5)):
`$.store.book[?@.price < 10]` keeps the books under 10, and `@` is the item being tested. A string goes in single or
double quotes: `[?@.author == 'Tolkien']`. Conditions join with `&&` and `||`, `!` negates, and parentheses group, so
the older form `[?(@.price < 10)]` works too. `[?@.isbn]` keeps the items that have the key, `[?!@.isbn]` those that do
not. There is no `contains` or `in` operator: `[?search(@.title, 'Ring')]` finds a part of a string, and
`[?@.tags[?@ == 'red']]` keeps the items whose array holds the value. Values of different types are never equal:
`13 == '13'` is false.

### Why can't I compare @.* or @..price in a filter? {#faq.singular}

A comparison takes one value on each side, so RFC 9535 allows only a query that selects at most one node: names and
indexes, such as `@.price` or `@[0]`
([section 2.3.5.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.5.1)). A wildcard, `..`, a slice or a list of
selectors can select several, and the tool says {{ui:errors.notComparable}}. To test whether any of them matches, nest a
filter: `[?@.tags[?@ == 'red']]`. To test how many there are, use count(): `[?count(@.tags[*]) > 2]`.

### What do the error messages mean? {#faq.messages}

The tool names the position of the first error and marks it under the field. The most frequent ones:

- {{ui:errors.useEq}}: `=` alone is not an operator, nor is `=~` of other JSONPath libraries; a pattern goes into
  match() or search().
- {{ui:errors.useAnd}} and {{ui:errors.useOr}}: `&` and `|` alone are not operators.
- {{ui:errors.dollarStart}}: every query starts with `$`.
- {{ui:errors.atOutsideFilter}}
- {{ui:errors.literalsLowercase}}
- {{ui:errors.literalAlone}}
- {{ui:errors.notComparison}}
- {{ui:errors.spacesBefore}} and {{ui:errors.spacesAfter}}: RFC 9535 allows no spaces around a query.

Until the query is valid again, the results of the last valid query stay.

### How do I get the length of an array or count the matches? {#faq.count}

A JSONPath query selects nodes of the document; it does not compute a number. The tool says how many results a query
gives, so `$.store.book[*]` shows the number of books. length() and count() work inside a filter: `[?length(@.tags) > 2]`
keeps the items with more than two tags ([RFC 9535, sections 2.4.4 and 2.4.5](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.4)).
`$.store.book.length` is not the length: it selects a member named `length`, and gives no results when there is none.

### How do I get the last element of an array? {#faq.last}

With a negative index: `$.store.book[-1]` is the last book, `[-2]` the one before it. A slice takes several:
`[-2:]` is the last two, `[0:3]` the first three
([RFC 9535, sections 2.3.3 and 2.3.4](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.3)). The script expression
`[(@.length-1)]` of earlier JSONPath articles is not part of RFC 9535: the tool says that it expected a selector there.

### How do I select a key with a dot or a space, or see the key names? {#faq.names}

Write the name in brackets and quotes: `$['a.b']`, `$['first name']`; inside the quotes the escapes are those of a JSON
string ([RFC 9535, section 2.3.1](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.3.1)). RFC 9535 selects values, not
names, so there is no selector of key names such as `~`. Each result's {{ui:table.path}} ends with its name instead:
`$.config.*` lists the members of `config`, and {{ui:options.copyPaths}} copies their paths, one per line. The paths are
the normalized paths of [section 2.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.7), such as
`$['store']['book'][0]`.

### Why does match() with \d find nothing? {#faq.regex}

match() and search() take an I-Regexp ([RFC 9485](https://www.rfc-editor.org/rfc/rfc9485.html)), a small pattern language
that every JSONPath implementation can run alike. It has no `\d`, `\w` or `\s`, no `(?:…)` groups and no lazy
quantifiers. A pattern outside it is not an error: the function is false for every node, and a note under the query
names the reason, such as {{logic:\d is not part of it (write [0-9])}}. match() tests the whole string and search() any
part of it ([RFC 9535, sections 2.4.6 and 2.4.7](https://www.rfc-editor.org/rfc/rfc9535.html#section-2.4.6)); `.` matches
any character but a line break.

### How large a document can it take? {#faq.limits}

Up to {{facts.limits.MAX_DOCUMENT}} characters; above that the tool says {{ui:status.documentTooLong max=MAX_DOCUMENT}} A query is up
to {{facts.limits.MAX_QUERY}} characters and up to {{facts.limits.MAX_NESTING}} levels deep. The first
{{facts.limits.MAX_ROWS}} results are shown; the copy buttons take all of them, up to {{facts.limits.MAX_COPY}}
characters. A query that selects more than {{facts.limits.MAX_NODES}} nodes stops with a message, and one that runs
longer than {{facts.limits.TIMEOUT_MS}} ms is stopped: a button next to the message runs it once more with a limit of
{{facts.limits.LONG_TIMEOUT_MS}} ms.

### Is the JSON I paste sent anywhere? {#faq.sent}

No. The query runs in a background worker of the browser tab, and the tool's code makes no network request, so it
works offline too. With Pro, the history keeps the document and the query in this browser, in clear: a master password
does not encrypt them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
