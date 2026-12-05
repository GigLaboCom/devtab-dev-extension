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

## Questions and answers {#faq}

### Which attributes does it rename? {#faq.attributes}

Those whose React name differs, from React's own table of names: `class` becomes `className`, `for` `htmlFor`,
`tabindex` `tabIndex`, `charset` `charSet`, `stroke-width` `strokeWidth`, `xlink:href` `xlinkHref`, `viewbox`
`viewBox`. `id`, `href`, `role`, `data-*`, `aria-*` and names React does not know, such as `hx-get`, stay as written.
Besides the names:

- A flag such as `disabled` or `open` is written bare, whatever its value: in HTML its presence is what counts, so
  `disabled="false"` is still disabled ([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Boolean/HTML)).
- A number becomes `{2}` in a property React types as a number, such as `colSpan` or `tabIndex`, only when it is
  written as JavaScript writes it; `007` stays a string.
- On a custom element, such as `<my-el>`, every name stays as written except `class`.
- A name JSX cannot write, such as `@click` or `:class`, goes into a spread object: `{...{ '@click': 'go()' }}`.

### How does it convert the style attribute? {#faq.style}

`style="…"` ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/style)) becomes an
object: `margin-top` becomes `marginTop`, `-webkit-line-clamp` `WebkitLineClamp`, `-ms-flex` `msFlex`, and a custom
property such as `--gap` stays a quoted key. Values stay strings, as written, except `0` and numbers in the properties
where React adds no unit, such as `opacity`, `zIndex` or `lineHeight`. A semicolon inside quotes or `url(…)` does not
split a declaration. When a property repeats, the last one wins, as in CSS. A React style object cannot carry
`!important`, so it is dropped, and the tool says {{ui:notes.important}}

### Why does every empty tag end with />? {#faq.self-closing}

JSX closes every element. A void element such as `<br>`, `<img>` or `<input>`
([MDN](https://developer.mozilla.org/en-US/docs/Glossary/Void_element)) becomes `<br />`, and any element without
children is written the same way: `<div></div>` becomes `<div />`.

### Why did value become defaultValue? {#faq.default-value}

On `<input>`, `<select>` and `<textarea>`, `value` becomes `defaultValue` and `checked` becomes `defaultChecked`, so the
field starts with that value and the person can still change it. The text inside a `<textarea>` becomes its
`defaultValue`. An `<option>` marked `selected` moves to its `<select>`, and the tool says {{ui:notes.selected}} A
single select takes the last option marked selected, which is the one a browser shows; a `multiple` one takes all of
them, as an array. On other elements, such as `<button>`, `value` stays `value`.

### What happens to onclick and other inline handlers? {#faq.handlers}

An event attribute that React knows becomes an arrow function with the same code: `onclick="save()"` becomes
`onClick={() => { save() }}`, with `(event)` when the code uses `event`. `ondblclick` becomes `onDoubleClick`,
`onfocusin` `onFocus`, `onfocusout` `onBlur`. A note counts the handlers and asks you to check them, because the code
is not rewritten. An event attribute React does not know is left out, and so is code whose brackets, quotes or comments
do not close; notes name them. A `<script>` keeps its code in a template literal, and the tool says {{ui:notes.script}}

### How are comments, text and spaces written? {#faq.text}

A comment becomes `{/* … */}`; a `*/` inside it becomes `* /`, so it cannot end the comment early. `{`, `}`, `<` and
`>` in text become `{'{'}` and the like, and a no-break space becomes `&nbsp;`. Other characters, such as `©`, Cyrillic
or emoji, stay as they are. Spaces and line breaks are kept the way a browser shows them: a run of them is one space,
and the ones at the edges of a block go. The text of a `<pre>` is kept exactly, in a template literal.

### Can it convert a whole page or an SVG file? {#faq.document}

Yes. Input that starts with `<!doctype` or `<html` gives the contents of its `<body>`, and the tool says
{{ui:notes.document}} SVG attributes get their React names, and the spaces between shapes, which are only layout, go.
Several elements side by side are wrapped in a fragment, `<>…</>`, and {{ui:options.component}} puts the result inside
a function component. A table row or cell pasted alone is read inside a table, so it is not lost.

### What if my HTML is broken? {#faq.broken}

The markup is read by the browser's own HTML parser, so it is fixed the way a page fixes it: an unclosed `<div>` is
closed, and misnested tags such as `<b><i>x</b></i>` become `<b><i>x</i></b>`. There is no error message; the result
is what the browser built. An element whose name JSX cannot write is left out with its contents kept, and a note names
it.

### Does pasted HTML run or load anything? {#faq.safe}

No. The tool parses the markup with the browser's `DOMParser` into a document that is never shown
([MDN](https://developer.mozilla.org/en-US/docs/Web/API/DOMParser/parseFromString)): its scripts and handlers do not run,
and its images, frames, linked files and `url()` in styles are not fetched — the tool's browser tests check that no
request is made. The tool's own code makes no network request, so it works offline. With Pro, the history keeps the
HTML and the JSX in this browser, in clear: a master password does not encrypt them.

### How large an input can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that, {{ui:status.tooLarge max=MAX_INPUT}} Up to {{facts.limits.LIVE_INPUT}}
characters are converted on every change; a larger input says {{ui:status.large}} Markup that nests elements deeper
than {{facts.limits.MAX_NESTING}} levels, counting `<html>` and `<body>`, is refused before it is parsed: beyond that
Chrome's parser stops nesting, and the result would not be the nesting you wrote.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
