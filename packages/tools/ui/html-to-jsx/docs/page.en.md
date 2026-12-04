---
title: HTML to JSX converter
description: 'Convert HTML or SVG markup to JSX for React: className, htmlFor, style objects, self-closing tags and handlers. Runs in a browser tab, offline.'
draft: true
keywords: [html to jsx, html to react, convert html to jsx, svg to jsx, jsx converter, classname]
params:
  keyphrases: [html to jsx, svg to jsx]
---

# HTML to JSX converter

{{facts.summary}}

{{media.demo}}

The HTML to JSX tool turns a piece of markup — a layout from a design, an icon, an example from documentation — into
JSX you can put into a React component. It runs in the browser tab and works offline: the markup is never sent anywhere.

The markup is read by the browser's own HTML parser, so unclosed and misplaced tags are fixed the way a page fixes
them. Nothing in it runs and nothing loads.

## How it works {#how}

Paste or type HTML or SVG on the left. The JSX appears on the right at once:

- `class` becomes `className`, `for` becomes `htmlFor`, `tabindex` becomes `tabIndex`, `stroke-width` becomes
  `strokeWidth`; `data-*` and `aria-*` stay as they are.
- `style="…"` becomes a style object, and `<br>` becomes `<br />`.
- `checked` and `value` on a form field become `defaultChecked` and `defaultValue`, so React does not warn about a
  field without `onChange`.
- An inline handler such as `onclick="save()"` becomes an arrow function with the same code. A note asks you to check
  it.
- Comments become `{/* … */}`, and curly braces in text are escaped.
- Several elements side by side are wrapped in `<>…</>`. A whole page gives the contents of its `<body>`.

Notes under the result say what changed beyond the names, or what was left out.

Input of up to {{facts.limits.LIVE_INPUT}} characters is converted on every change. A larger one waits for
{{ui:options.convert}} (Ctrl+Enter). The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Convert a form field and wrap it in a component {#tour.main}

1. Paste HTML. `class`, `for` and `style` become JSX at once, and a note asks you to check the handler.
   {#step.main.paste}
2. Turn on {{ui:options.component}}: the JSX goes inside a function component. {#step.main.component}
3. {{kit:copy.copy}} puts the result on the clipboard. {#step.main.copy}

### A whole page with an SVG icon {#tour.page}

{{media.shot.document}}

1. Paste a whole page: the result is the contents of its body, and SVG attributes get their React names.
   {#step.page.document}

## Settings {#settings}

{{facts.settings}}

- Wraps the JSX in `export default function Component() { return (…); }`, ready to save as a file.
  {#setting.component}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
