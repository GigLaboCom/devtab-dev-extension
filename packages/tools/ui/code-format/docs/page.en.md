---
title: Code formatter for JavaScript, CSS, HTML, XML
description: 'Format JavaScript, TypeScript, CSS, HTML, XML, Markdown and YAML in a browser tab with Prettier. Errors name the line; the code is never sent anywhere.'
draft: true
keywords: [code formatter, prettier formatter, javascript formatter, css formatter, html formatter, xml formatter, beautify code]
params:
  keyphrases: [code formatter, prettier formatter]
---

# Code formatter for JavaScript, CSS, HTML, XML and more

{{facts.summary}}

{{media.demo}}

The Code Formatter lays out code that came on one line or in someone else's style. Eight of its languages are formatted
by Prettier, XML by the tool's own printer after a strict well-formedness check. It runs in the browser tab and works
offline: the code is never sent anywhere.

It changes the layout, not the meaning. In XML an element with text in it stays on one line, because a line break
there would change the text.

## How it works {#how}

Paste or type code into {{ui:panes.code}}, or open a file with {{ui:options.openFile}}. With {{ui:options.language}} on
{{ui:options.auto}}, the tool recognises the language from the text and names it in the list. The result appears in
{{ui:panes.formatted}}. When the code does not parse, the line under it names the line and the column of the first
error; press the error to put the caret there.

Code of up to {{facts.limits.LIVE_INPUT}} characters is formatted a moment after you stop typing, and at once after an
option changes. Larger code waits for {{ui:options.run}} (Ctrl+Enter), and {{ui:options.cancel}} stops it. Each
language has its own upper limit; code over it is refused. The work happens in a background worker, so the page keeps
answering.

Under the language list, a second row shows only the options of the chosen language. {{kit:copy.copy}} and
{{ui:buttons.save}} take the result; a saved file gets the language's extension.

## Step by step {#steps}

### Put a function in your project's style {#tour.main}

1. Paste code. {{ui:options.auto}} recognises JavaScript, and the code is formatted at once. {#step.main.paste}
2. Choose {{ui:options.quoteSingle}} quotes: the strings change, nothing else. {#step.main.quotes}
3. Turn off {{ui:options.semicolons}}: the statements end without them. {#step.main.semicolons}

### Find a syntax error {#tour.error}

{{media.shot.error}}

1. A syntax error is named with its line and column. Press it to put the caret there. {#step.error.paste}

### Indent XML {#tour.xml}

1. XML on one line: each element starts a line, an element with text stays whole. {#step.xml.paste}
2. Choose {{ui:options.spaces4}} in {{ui:options.indent}}. {#step.xml.indent}

## Settings {#settings}

{{facts.settings}}

The tool keeps one set of options for every language: {{ui:options.quotes}} chosen for JavaScript also applies to CSS.

- {{ui:options.auto}} recognises the language from the start of the text. Choose a language when the tool cannot tell,
  or to format the text as another one. {#setting.language}
- How far each level is indented. YAML does not allow tabs: with {{ui:options.tab}} chosen, YAML gets 2 spaces.
  {#setting.indent}
- The width Prettier keeps lines within when it can. XML has no line width. {#setting.lineWidth}
- JavaScript and TypeScript: end statements with a semicolon. {#setting.semi}
- Strings in {{ui:options.quoteDouble}} or {{ui:options.quoteSingle}} quotes: JavaScript, TypeScript, CSS, SCSS, LESS
  and YAML. {#setting.singleQuote}
- JavaScript and TypeScript, in a list that spans lines: a comma after the last item wherever the syntax allows
  ({{ui:options.trailingAll}}), only in arrays and objects ({{ui:options.trailingEs5}}), or never
  ({{ui:options.trailingNone}}). {#setting.trailingComma}
- HTML: how spaces between tags are treated. {{ui:options.whitespaceCss}} follows each element's CSS display,
  {{ui:options.whitespaceStrict}} keeps every space as meaningful, {{ui:options.whitespaceIgnore}} treats them as
  layout. {#setting.whitespace}
- Markdown: whether long lines of text are wrapped at the line width, joined, or kept as written. {#setting.proseWrap}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Which languages can it format? {#faq.languages}

JavaScript (JSX included), TypeScript (TSX included), CSS, SCSS, LESS, HTML, Markdown and YAML, with Prettier, and XML
with the tool's own printer. In HTML, code inside `<script>`, `<style>` and `style` attributes is formatted too. In
Markdown, code blocks stay as written. JSON is not one of its languages: {{tool:json}} formats it.

### Why does it not recognise my code? {#faq.undetected}

With {{ui:options.language}} on {{ui:options.auto}}, the tool looks at the start of the text. When it recognises none of
its languages, it says {{ui:status.undetected}} Choose the language in the list, and the code is formatted as that
language. JSON gets the same message: this tool leaves it to {{tool:json}}.

### How do I find a syntax error? {#faq.errors}

When the code does not parse, the line under it names the line and the column of the first error with the parser's
message, such as `Unexpected token` in JavaScript or `unclosed tag: b` in XML. Press it to put the caret there. HTML is
read by HTML's rules, not XML's: `<div><p>x</div>` is no error, and the result is `<div><p>x</p></div>`.

### Why does it say "undefined entity" in XML? {#faq.entity}

An entity such as `&nbsp;` is not defined in XML, which has only five named entities: `&amp;`, `&lt;`, `&gt;`, `&apos;` and `&quot;`
([XML 1.0, section 4.6](https://www.w3.org/TR/xml/#sec-predefined-ent)). `&nbsp;` is HTML's. Write `&#160;` instead, or
declare the entity in the DOCTYPE, between its brackets: the tool knows the entities declared there. Before it prints, the tool
checks that the XML is well-formed ([XML 1.0, section 2.1](https://www.w3.org/TR/xml/#sec-well-formed)); it does not
validate it against a DTD.

### Why does an element with text stay on one line? {#faq.xml}

Because a line break inside it would change its text: an XML processor passes every character that is not markup to the
application ([XML 1.0, section 2.10](https://www.w3.org/TR/xml/#sec-white-space)). An element that holds only other
elements gets one child per line, a level deeper. An element with text, CDATA or `xml:space="preserve"` stays on one
line with its content as written, and spaces inside text are kept.

### Can I use single quotes in JavaScript but double quotes in CSS? {#faq.quotes}

No. The tool keeps one set of options for every language, so {{ui:options.quotes}} chosen for JavaScript also applies to
CSS, SCSS, LESS and YAML. Choosing {{ui:options.quoteSingle}} changes the quotes of the strings, nothing else.

### What do the {{ui:options.trailingCommas}} choices mean? {#faq.trailing}

They apply to JavaScript and TypeScript, and only to a list that is broken over several lines; a list that fits on one
line gets no trailing comma. {{ui:options.trailingAll}} puts a comma after the last item wherever the syntax allows,
the arguments of a function call included. {{ui:options.trailingEs5}} puts it only in arrays and objects.
{{ui:options.trailingNone}} never puts it.

### Why does YAML get spaces when I choose {{ui:options.tab}}? {#faq.yaml}

YAML does not allow tabs in indentation ([YAML 1.2.2, section 6.1](https://yaml.org/spec/1.2.2/#61-indentation-spaces)).
With {{ui:options.tab}} chosen, YAML is indented with {{ui:options.spaces2}}, and your choice stays for the other
languages.

### Is the code I paste sent anywhere? {#faq.sent}

No. The tool formats in the browser tab, and its code makes no network request, so it works offline too. Prettier's
modules ship with the tool and load from it, only for the language you format. With Pro, the history keeps the
code, its language, the options and the result in this browser, in clear as written, secrets in it included: a master
password does not encrypt it.

### How large a file can it format? {#faq.limits}

Up to {{facts.limits.LIVE_INPUT}} characters, the code is formatted a moment after you stop typing. Larger code waits:
{{ui:status.large}} Each language has its own upper limit, lower for Markdown and LESS, whose formatting slows down
faster as the code grows; above it the tool says how much it takes. Formatting that runs too long is stopped, and code nested too deeply
says {{ui:status.tooDeep}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
