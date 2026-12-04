---
title: Markdown preview, offline and safe
description: 'See how Markdown renders: headings, tables, code, task lists. Nothing in it is loaded or run, and the text never leaves your computer.'
draft: true
keywords: [markdown preview, markdown viewer, markdown to html, readme preview, gfm preview, online markdown editor]
params:
  keyphrases: [markdown preview, markdown to html]
---

# Markdown preview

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
