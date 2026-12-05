---
title: Regex tester for JavaScript regular expressions
description: 'Test a JavaScript regular expression on your text: matches highlighted, groups by number and name, and replacement. It runs in the tab, nothing is sent.'
draft: true
keywords: [regex tester, regexp tester, javascript regex, regular expression, regex replace, named groups]
params:
  keyphrases: [regex tester, javascript regex tester]
---

# Regex tester for JavaScript regular expressions

{{facts.summary}}

{{media.demo}}

The RegExp tool runs a regular expression on a text and shows every match, the groups of each match and, if you ask,
the text after a replacement. It runs in the browser tab and works offline: the pattern and the text are never sent
anywhere.

The expression is the browser's own: what JavaScript's `new RegExp` accepts in this browser works here, and nothing
else. There is no emulation of other dialects (PCRE, Python, Java).

## How it works {#how}

Write the pattern into {{ui:panes.pattern}} without the slashes, and paste the text into {{ui:panes.testText}}. Turn
the flags on and off with the buttons next to {{ui:options.flags}}. The pattern is checked as you type: an error of its
syntax is shown under the field at once.

The matches appear a moment after the last edit: highlighted in {{ui:panes.matchesInText}} and listed in
{{ui:panes.matches}} with their line, column and range. Choose a match in either place to see its groups in
{{ui:panes.groups}}, by number and by name. A group that took no part in the match says {{ui:table.noMatch}}.

Matching runs in a background worker. A pattern that takes too long on the text, such as `(a+)+`, is stopped, and the
page keeps answering; you may let it run longer once.

Turn on {{ui:options.replace}} to write a replacement: `$1` or `$<name>` is a group, `$&` is the whole match. The
result appears below. {{ui:options.copyRegex}} copies the pattern as a literal, `/source/flags`; {{ui:options.copyMatches}}
copies every match, one per line.

## Step by step {#steps}

### Find dates and reorder them {#tour.main}

1. Paste a text. {#step.main.text}
2. Write a pattern: both dates are highlighted. {#step.main.pattern}
3. Choose the second match to see its groups. {#step.main.select}
4. With {{ui:options.replace}} on, $3.$2.$1 puts the day first. {#step.main.replacement}

### Named groups {#tour.named}

1. Named groups show their names in {{ui:panes.groups}}. {#step.named.pattern}
2. In the replacement, $<host> and $<user> take the groups by name. {#step.named.replacement}

### A pattern that takes too long {#tour.stopped}

{{media.shot.stopped}}

1. A pattern that backtracks for ever is stopped, and the page keeps answering. {#step.stopped.pattern}

## Settings {#settings}

{{facts.settings}}

- The flags of the expression: {{ui:flags.g}}, {{ui:flags.i}}, {{ui:flags.m}}, {{ui:flags.s}}, {{ui:flags.u}},
  {{ui:flags.v}} and {{ui:flags.y}}. `u` and `v` cannot be on together: turning one on turns the other off.
  {#setting.flags}
- Shows the replacement field and the result of the replacement. {#setting.replace}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Questions and answers {#faq}

### Which regex flavor does it use? {#faq.flavor}

JavaScript's, as the browser you run it in has it: the pattern goes to the browser's own `RegExp`
([ECMAScript, RegExp objects](https://tc39.es/ecma262/#sec-regexp-regular-expression-objects)), and nothing is parsed
or emulated on top. Named groups `(?<name>…)`, lookahead and lookbehind work. Newer syntax, such as the same group name
in two branches or modifiers like `(?i:…)`, works where the browser has it; an older browser refuses it with its own
error message. Syntax of PCRE, Python or Java that JavaScript does not have is an error or means something else here.

### What do the flags do? {#faq.flags}

They are JavaScript's flags
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions#advanced_searching_with_flags)):

- `g`, {{ui:flags.g}}: every match. Without it the tool finds only the first match, and a replacement changes only that
  one. It is on by default. Each search starts again from the start of the text, so the `lastIndex` of an earlier search
  never carries over, as it does when one `RegExp` with `g` is reused in code.
- `i`, {{ui:flags.i}}: case does not matter.
- `m`, {{ui:flags.m}}: `^` and `$` match at the start and the end of every line, not only of the whole text.
- `s`, {{ui:flags.s}}: the dot `.` matches a line break too.
- `u`, {{ui:flags.u}}: the pattern works on whole characters, so an emoji is one character, and `\p{…}` is a Unicode
  property.
- `v`, {{ui:flags.v}}: `u` and more: set operations in classes, such as `[\p{L}--[a-z]]`
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/unicodeSets#description)).
  `u` and `v` exclude each other: turning one on turns the other off.
- `y`, {{ui:flags.y}}: each match must start right where the previous one ended, from the start of the text; the search
  stops at the first gap
  ([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky#description)).

### What do the error messages mean? {#faq.errors}

An error in the pattern is the browser's own message, shown under the field as soon as you type, without the
`Invalid regular expression: /…/:` start. In Chrome, for example, `a**` says `Nothing to repeat`, `(` says
`Unterminated group`, `a)` says `Unmatched ')'` and `[a` says `Unterminated character class`: a quantifier with nothing
before it, a group or a class that is not closed. The tool's own messages:

- {{ui:errors.patternTooLong max=MAX_PATTERN}}
- {{ui:messages.textTooLong max=MAX_TEXT}}
- {{ui:messages.resultTooLarge max=MAX_RESULT}} The matches are still shown; only the replacement is not.

### Why was my pattern stopped? {#faq.stopped}

Matching runs in a background worker. When it takes longer than {{facts.limits.TIMEOUT_MS}} milliseconds, the worker is
stopped and the tool says so, so a pattern can never freeze the page. This is usually catastrophic backtracking: nested
quantifiers such as `(a+)+` try a number of ways that grows exponentially with the text. A button lets the same
pattern run for up to {{facts.limits.LONG_TIMEOUT_MS}} milliseconds once; your next edit goes back to the short limit.
The pattern itself is checked at once on every edit: it is parsed, not run, so even such a pattern shows its errors as
you type.

### How do I use groups in the replacement? {#faq.replace}

Turn on {{ui:options.replace}}. In {{ui:panes.replaceWith}}, `$1` to `$99` is a group by number, `$<name>` a group by
name, `$&` the whole match, `` $` `` the text before the match, `$'` the text after it, and `$$` a dollar sign, as
JavaScript's `replace` reads them ([ECMAScript, GetSubstitution](https://tc39.es/ecma262/#sec-getsubstitution);
[MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#specifying_a_string_as_the_replacement)).
A group that took no part in the match gives nothing. `$10` with only one group is group 1 and a `0`. `\n` is a
backslash and an `n`, not a line break: press Enter to put one in. Without `g`, only the first match is replaced.

### Can I paste a regex with slashes, like /abc/gi? {#faq.literal}

Yes. Paste it into an empty {{ui:panes.pattern}}, or over all of its text, and the tool takes the pattern from between
the slashes and turns on the flags after them: {{ui:hints.pasted}} If you meant the slashes as part of the pattern,
{{ui:options.keepAsPasted}} puts the text back as you pasted it. Typed by hand, the pattern goes without the slashes.
{{ui:options.copyRegex}} goes the other way: it copies `/pattern/flags`, ready for JavaScript code.

### Why does \p{L} not match letters? {#faq.property}

{{ui:hints.property}} Turn on `u` or `v`, and `\p{L}` matches any letter, `\p{Script=Cyrillic}` any Cyrillic one
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Unicode_character_class_escape#description)).

### Why do positions count an emoji as two? {#faq.positions}

Positions and columns are counted in UTF-16 code units, as JavaScript counts them, and a character outside the Basic
Multilingual Plane, such as most emoji, takes two
([MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String#utf-16_characters_unicode_code_points_and_grapheme_clusters)).
Without `u` or `v`, the dot takes half of such a character, and the tool warns: {{ui:hints.splitsPair}} Lines are
counted by the line feed alone.

### How large a text can it take? {#faq.limits}

A pattern of up to {{facts.limits.MAX_PATTERN}} characters and a text of up to {{facts.limits.MAX_TEXT}}. The first
{{facts.limits.MAX_MATCHES}} matches are found and highlighted, and the status line says when there are more; the table
lists the first {{facts.limits.MAX_TABLE_ROWS}} of them. A replacement still goes over every match, past those listed,
and its result may be up to {{facts.limits.MAX_RESULT}} characters long.

### Is my text sent anywhere? {#faq.sent}

No. The pattern runs in a worker of the browser tab, and the tool's code makes no network request, so it works offline
too. With Pro, the history keeps the pattern, the flags, the text and the replacement in this browser, in clear: a
master password does not encrypt them.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
