---
title: Markdown viewer — Chrome extension
description: 'A Markdown viewer in a page and a Chrome extension: headings, tables, code, task lists. Nothing in it is loaded or run, and the text never leaves your computer.'
keywords: [markdown preview, markdown viewer, markdown to html, readme preview, gfm preview, markdown editor]
params:
  keyphrases: [markdown preview, markdown to html]
---

# Markdown viewer and preview — Chrome extension

{{facts.summary}}

{{media.demo}}

The Markdown Preview tool shows how a README, a pull request description or a reply looks before you send it: headings,
lists, tables, code, quotes, links and task lists.

The preview loads nothing and runs nothing. An image is not fetched, a script is not run, and a link opens only when you
click it, in a new tab. The text stays in the browser tab, and the tool works offline.

## How it works {#how}

Type or paste Markdown on the left. The preview on the right follows every edit. Text over
{{facts.limits.LIVE_INPUT}} characters is drawn a moment after you stop typing, in a background worker, so the page
keeps answering. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

In place of an image the preview draws a frame with the image's text; hover over it to see the address that was not
loaded. A link to another file of a repository, such as `./CONTRIBUTING.md`, is shown but does not open. HTML written
inside the Markdown is shown as text, not run.

{{ui:panes.copyHtml}} copies the HTML of the preview as it is drawn, to paste into an email or a CMS.

## Step by step {#steps}

### Preview a README and copy its HTML {#tour.main}

1. Paste Markdown: the preview draws it at once. {#step.main.paste}
2. The image is not loaded: a frame shows its text instead. {#step.main.image}
3. {{ui:panes.copyHtml}} copies the preview's HTML. {#step.main.copy}

### HTML inside Markdown {#tour.raw}

{{media.shot.raw-html}}

1. HTML tags in the Markdown are shown as text, not run. {#step.raw.paste}
2. The copied HTML has them as text too. {#step.raw.copy}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Use it as a Chrome extension {#extension}

DevTab.Dev is an extension for Chrome, Edge and Firefox, and this Markdown viewer is one of its tools. Installed from the Chrome Web Store, Microsoft Edge Add-ons or Firefox Add-ons, it opens in a browser tab without this site, works offline and keeps Markdown on your computer.

## Questions and answers {#faq}

### Which Markdown does it follow? {#faq.flavour}

[CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/), with tables, strikethrough with two tildes (`~~text~~`) and
task lists of [GitHub Flavored Markdown](https://github.github.com/gfm/). An address with `https://` or `http://` and a
mail address become links; `www.example.com` without a scheme stays text. The tool's tests run every example of the
CommonMark specification: they render as the specification says, except where the tool shows HTML as text, draws an
image as a frame, or makes a link of an address. Footnotes, math, diagrams, heading ids and colours in code are not
supported: a footnote mark such as `[^1]` shows as a link that does not open, and a fenced block keeps its language only
as a class.

### Why is a single line break ignored? {#faq.breaks}

Inside a paragraph, a single line break is a soft break and shows as a space
([CommonMark, soft line breaks](https://spec.commonmark.org/0.31.2/#soft-line-breaks)). To break the line, end it with
two spaces or a backslash ([hard line breaks](https://spec.commonmark.org/0.31.2/#hard-line-breaks)); an empty line
starts a new paragraph. `<br>` is HTML, and the preview shows it as text.

### Why is my table not shown as a table? {#faq.tables}

A table needs a header row and, right under it, a delimiter row such as `|---|---|` with as many cells as the header
([GitHub Flavored Markdown, tables](https://github.github.com/gfm/#tables-extension-)). Without the delimiter row, or
with another number of cells in it, the lines stay a paragraph. The pipes at the ends of a row may be left out, colons
in the delimiter row align a column, and here a table may follow a line of text without an empty line between them. A
pipe inside a cell is written `\|`, in code too. A cell cannot hold a line break: `<br>` shows as text.

### Why is my heading or list not shown? {#faq.blocks}

- `#Title` is text: a heading needs a space after the `#`
  ([CommonMark, ATX headings](https://spec.commonmark.org/0.31.2/#atx-headings)).
- A numbered list that starts right after a line of text must start with `1.`; `2.` there is part of the paragraph
  ([CommonMark, lists](https://spec.commonmark.org/0.31.2/#lists)).
- A nested item is indented as far as the text of the item above it, two spaces under `- `; with one space it is the
  next item of the same list ([CommonMark, list items](https://spec.commonmark.org/0.31.2/#list-items)).

### Why are images not shown? {#faq.images}

The preview loads nothing, so opening a text never contacts a server. In place of an image it draws a frame with the
image's alternative text; hover over the frame to see the address that was not loaded. An image's size cannot be set
either: the `<img>` tag that would set it is HTML, shown as text.

### Why is my HTML shown as text? {#faq.html}

HTML written inside the Markdown is never run, so a pasted text cannot run a script or load anything. A tag, a comment
`<!-- … -->`, `<details>` or `<br>` shows as the text you wrote. CommonMark allows such HTML
([HTML blocks](https://spec.commonmark.org/0.31.2/#html-blocks)); this preview turns it off on purpose.

### Why does a link not open? {#faq.links}

Only `https:`, `http:` and `mailto:` links open, in a new tab, when you click them. A link to another file of a
repository, such as `./CONTRIBUTING.md`, and a link to a heading, such as `#install`, are shown but do not open; hover
to see the address. A `javascript:` or `data:` link stays as the text you wrote.

### What does {{ui:panes.copyHtml}} copy? {#faq.copy}

The HTML of the preview as it is drawn: only the elements and attributes the preview keeps, links with `target="_blank"`
and `rel="noopener noreferrer"`, images as frames, and column alignment as classes instead of styles. It is ready to
paste into an email or a CMS.

### How large a text can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; a larger one: {{ui:errors.tooLarge max=MAX_INPUT}} Up to {{facts.limits.LIVE_INPUT}}
characters the preview follows every edit; a longer text is drawn {{facts.limits.SETTLE_MS}} ms after you stop typing,
in a background worker.

### Is my text sent anywhere? {#faq.sent}

No. The preview is drawn in the browser tab, the tool's code makes no network request, it loads no image and runs no
script, and it works offline. With Pro, the history keeps the Markdown in this browser, in clear: a master password does
not encrypt it.

### Is there a Markdown viewer Chrome extension? {#faq.extension}

Yes: DevTab.Dev. Add it to Chrome from the Chrome Web Store, to Edge from Microsoft Edge Add-ons or to Firefox from Firefox Add-ons, and the same Markdown viewer opens from the new tab, offline, with nothing sent anywhere.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
