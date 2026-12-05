---
title: 'String escape and unescape: JSON, JS, Python, C'
description: 'Escape text for a string literal or turn \n, \" and \u escapes back into text, in the rules of JSON, JavaScript, Python or C. Nothing leaves the tab.'
draft: true
keywords: [escape string, unescape string, json escape, json unescape, backslash escape, string literal, escape quotes]
params:
  keyphrases: [escape string, unescape string]
---

# String escape and unescape

{{facts.summary}}

{{media.demo}}

{{facts.title}} writes text as the inside of a string literal, or reads a literal back into text. Line breaks, tabs,
quotes and backslashes get the escapes the chosen language uses, and an error names the line and the column of the
escape that is wrong.

It works in the browser tab, offline: the text is never sent anywhere.

## How it works {#how}

Choose {{ui:options.escape}} or {{ui:options.unescape}} and the {{ui:options.dialect}}: JSON, JavaScript, Python or
C / C++. Each has its own set of escapes, and the result is what that language itself would write or read. Type or
paste into {{ui:panes.input}}; the result appears in {{ui:panes.result}} as you type.

In {{ui:options.unescape}} mode an escape the dialect does not know is an error, shown under the input with its line and
column, and the result stays empty. When the escape exists in another dialect, the message says in which. Python keeps an
unknown escape with its backslash, as Python does, and a note under the result says so.

{{ui:options.swap}} moves the result into the input and turns to the other mode, to check that the text comes back the
same. Input of up to {{facts.limits.LIVE_INPUT}} characters is worked on as you type; a larger one a moment after you
stop, in a background worker. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Escape text and get it back {#tour.main}

1. Paste text: the line break and the quotes are escaped for a JSON string. {#step.main.paste}
2. {{ui:options.nonAscii}} writes € as `\u20ac`. {#step.main.ascii}
3. {{ui:options.swap}} unescapes the result back: it is the same text as at the start. {#step.main.swap}

### An unfinished escape {#tour.unescape}

{{media.shot.error}}

1. `\u` needs four hex digits: the error names the line and the column. {#step.unescape.broken}
2. Add the missing digit, and the result appears. {#step.unescape.fix}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.escape}} turns text into the inside of a literal. {{ui:options.unescape}} reads a literal back into text.
  {#setting.mode}
- Whose rules to follow: which escapes are written and which are read. {#setting.dialect}
- In {{ui:options.escape}} mode, the quote that gets a backslash and, with {{ui:options.withQuotes}}, goes around the
  result. Only JavaScript and Python have a choice; a new dialect starts from the double quote. {#setting.quote}
- In {{ui:options.escape}} mode, writes every character above U+007F as an escape, so the result is plain ASCII.
  {#setting.nonAscii}
- {{ui:options.escape}} puts the quotes around the result. {{ui:options.unescape}} expects the input in quotes and takes
  them off. {#setting.withQuotes}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Which characters does JSON escape? {#faq.json}

A JSON string must escape the quotation mark, the backslash and the control characters U+0000 to U+001F
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). With JSON in {{ui:options.escape}} mode, the
tool writes `\"`, `\\`, the short forms `\b`, `\f`, `\n`, `\r` and `\t`, and `\u` with four hex digits for the other
control characters, such as `\u0007`. Everything else stays as it is: the result is what JavaScript's
[JSON.stringify](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/stringify) writes
between its quotes. {{ui:options.withQuotes}} puts the quotes around it.

### Why is the forward slash sometimes escaped? {#faq.slash}

JSON allows `\/` but does not require it: `/` is not one of the characters that must be escaped
([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)). The tool never writes `\/`, and in
{{ui:options.unescape}} mode it reads `\/` back as `/`, in JSON and in JavaScript. Python keeps `\/` with its backslash,
and C / C++ does not know it.

### How do I write € or an emoji as an escape? {#faq.unicode}

Turn on {{ui:options.nonAscii}}: every character above U+007F becomes an escape, and the result is plain ASCII: with
JSON, € becomes `\u20ac`. Each dialect writes `café 😀` its own way:

- JSON and JavaScript: `caf\u00e9 \ud83d\ude00`. A character above U+FFFF is two `\u` escapes, a surrogate pair.
- Python: `caf\xe9 \U0001f600`.
- C / C++: `caf\303\251 \360\237\230\200`, the character's UTF-8 bytes in octal.

In {{ui:options.unescape}} mode the tool reads these escapes back into the characters.

### What does "unknown escape" mean? {#faq.unknown}

The input has a backslash before a character the chosen dialect has no escape for. The error names the line, the column
and the escape, and says in which other dialect it is an escape: `\x41` with JSON gives
`unknown escape "\x" in JSON. It is an escape in JavaScript, Python, C / C++.` JSON knows only `\"`, `\\`, `\/`, `\b`,
`\f`, `\n`, `\r`, `\t` and `\u` with four hex digits ([RFC 8259, section 7](https://www.rfc-editor.org/rfc/rfc8259.html#section-7)),
so `\'` is an error in JSON. C / C++ refuses an unknown escape too. JavaScript reads any other character after a
backslash as the character itself, so `\q` is `q`
([ECMA-262, String Literals](https://tc39.es/ecma262/#sec-literals-string-literals)).

### Why does Python keep an unknown escape with its backslash? {#faq.python}

Python itself keeps an escape it does not know as it is: `\d` stays a backslash and a `d`. The tool does the same, and a
note under the result lists the escapes it kept, so that you can see them.

### What do the other error messages mean? {#faq.messages}

Each error names the line and the column of the backslash, and the result stays empty until it is fixed.

- {{ui:errors.u4}}: `\u` is followed by fewer than four hex digits, such as `\u00e`.
- {{ui:errors.loneBackslash}}: the last character is a backslash with nothing to escape.
- {{ui:errors.jsonLineBreak}}: JavaScript, Python and C / C++ read a backslash before a line break as a line
  continuation; JSON does not.
- {{ui:errors.octalJs}}: `\101` or `\8` in JavaScript, where octal escapes are not allowed.
- {{ui:errors.u8}}: in Python and C / C++, `\U` takes exactly eight hex digits, such as `\U0001F600`.
- {{ui:errors.named}}: Python's `\N{BULLET}` names a character, and the tool cannot read names.
- {{ui:errors.xByte}} and {{ui:errors.octalByte}}: in C / C++ such an escape is one byte.
- With {{ui:options.withQuotes}} on in {{ui:options.unescape}} mode, input that does not start and end with the same
  quote of the dialect is an error.

### How do JSON, JavaScript, Python and C escapes differ? {#faq.dialects}

Each dialect writes what that language itself writes:

- JSON: only the escapes JSON has, and the double quote.
- JavaScript: also `\v`, `\0`, and `\x` with two hex digits for other control characters; the quote can be
  {{ui:quotes.double}}, {{ui:quotes.single}} or {{ui:quotes.backtick}}, and in a template `${` is escaped too.
- Python: of the short forms only `\t`, `\n` and `\r`, and `\x` for the other control characters; the quote can be
  {{ui:quotes.double}} or {{ui:quotes.single}}.
- C / C++: the short forms with `\a`, other control characters as three octal digits, and the double quote.

In {{ui:options.unescape}} mode the dialects also read differently: see the unknown escapes above.

### What is the difference between {{ui:options.escape}} and {{ui:options.unescape}}? {#faq.modes}

{{ui:options.escape}} turns text into the inside of a string literal; it takes any text and has no errors.
{{ui:options.unescape}} reads a literal back into text and names the first escape it cannot read. {{ui:options.swap}}
puts the result into the input and turns to the other mode: the text comes back the same.

### Is the text I paste sent anywhere? {#faq.sent}

No. The tool escapes and unescapes in the browser tab, and its code makes no network request, so it works offline too.
In {{ui:options.unescape}} mode the tool reads the escapes itself: your text is never run as code. With Pro, the history
keeps the text, the options and the result in this browser, in clear: a master password does not encrypt them.

### How much text can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:messages.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters are worked on as you type. A larger input is worked on a moment after you stop,
in a background worker, so the page keeps answering.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
