---
title: SVG to CSS data URI converter
description: 'Turn an SVG into a data URI for CSS background-image or mask-image, URL-encoded or in Base64, with a preview. It all happens in the tab: nothing is sent.'
draft: true
keywords: [svg to css, svg to data uri, svg background-image, svg mask-image, encode svg for css, svg url encoder]
params:
  keyphrases: [svg to css, svg data uri]
---

# SVG to CSS data URI converter

{{facts.summary}}

{{media.demo}}

The SVG to CSS tool turns an SVG into a `data:` URI and writes it as a CSS line: a `background-image`, a `mask-image`,
a bare `url()` or the URI alone. It shows the length of the URI in both encodings and a preview of the image.

It works in the browser tab, offline: the SVG is never sent anywhere. The preview shows the SVG as an image, so a
script in it does not run and an external file does not load.

## How it works {#how}

Paste or type an SVG into the left field, drop a file on it, or open one with {{ui:options.openFile}}. The CSS appears
on the right at once, with a line that gives its length and the length in the other encoding. Under it a preview shows
the image on a checkerboard, and for `mask-image` also the shape as a mask.

With {{ui:options.minify}} on, the tool drops what a browser does not need: the XML declaration, comments, the doctype
and the white space between tags. Text, attribute values and the `viewBox` stay as they are. If the root element lacks
the SVG namespace the tool adds it, since a data URI does not render without it, and a note says so.

If the SVG is not well-formed XML, the line under the input names the line and the column of the error; press it to
put the caret there. An SVG of up to {{facts.limits.LIVE_INPUT}} characters is converted on every edit, a larger one a
moment after you stop typing, in a background worker. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Convert an SVG for CSS {#tour.main}

1. Paste an SVG: the CSS is ready at once, without the XML header and the comment. {#step.main.paste}
2. In Base64 this URI is longer; the line below gives both lengths. {#step.main.base64}
3. {{kit:copy.copy}} puts the CSS on the clipboard. {#step.main.copy}

### An icon as a mask {#tour.mask}

1. As `mask-image`, the preview also shows the shape painted in the text colour. {#step.mask.output}

### Fixes and errors {#tour.errors}

1. An SVG copied from a web page often lacks its namespace: the tool adds it and says so. {#step.errors.xmlns}
2. A tag left open: the tool names the line and the column, and gives no CSS. {#step.errors.broken}

## Settings {#settings}

{{facts.settings}}

- What the result is: a whole `background-image` or `mask-image` declaration, a `url()` value, or the bare data URI.
  {#setting.output}
- How the SVG is written in the URI. URL-encoded keeps it readable and is usually shorter for plain ASCII; Base64 can be
  shorter when the SVG holds much text in other alphabets. {#setting.encoding}
- Removes what does not change the picture: the XML declaration, comments, the doctype, white space between tags.
  {#setting.minify}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
