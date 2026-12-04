---
title: Code formatter for JavaScript, CSS, HTML, XML and more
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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
