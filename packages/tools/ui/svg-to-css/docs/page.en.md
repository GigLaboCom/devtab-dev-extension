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

## Questions and answers {#faq}

### How do I use an SVG as a CSS background image? {#faq.background}

Paste the SVG and keep {{ui:options.output}} at `background-image`. The tool writes a whole declaration, such as
`background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' …");`, and
{{kit:copy.copy}} puts it on the clipboard. The image is inside the CSS as a `data:` URI
([RFC 2397, section 3](https://www.rfc-editor.org/rfc/rfc2397.html#section-3)), so the page needs no separate file. For
another property, choose `url()` and put the value where you need it; `Data URI` gives the bare URI, for an `<img>`
`src`, for example.

### Should I use URL encoding or Base64? {#faq.encoding}

Whichever is shorter, and the line under the result says it: it gives the length in the current encoding and in the
other one, and marks the other as shorter when it is. For an SVG in plain ASCII, URL encoding is usually shorter and
stays readable: a small icon takes 144 characters URL-encoded and 174 in Base64. Base64 writes 4 characters for every
3 bytes ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), while URL encoding writes 3 for every
byte of a letter outside ASCII, so for an SVG with much text in another alphabet Base64 can be shorter.

### Which characters does it encode, and why is # written as %23? {#faq.characters}

Only what has to be encoded, as `%` and two hex digits
([RFC 3986, section 2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.1)): `%`; `#`, which would start the
fragment and cut the rest of the URI off ([RFC 3986, section 3.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.5));
`"`, which would end `url("…")`; `\`, which starts an escape in CSS; `&`, for an HTML attribute; `<` and `>`; control
characters, line breaks and tabs among them; and every character outside ASCII, as the bytes of its UTF-8. Spaces,
`'`, `=`, `/` and the rest stay as they are. Attribute values in double quotes are rewritten in single quotes, so they
need no encoding inside `url("…")`; a value that holds an apostrophe keeps its double quotes, written as `%22`.

### Why is my SVG background image not showing? {#faq.not-showing}

The usual causes are what the tool fixes. An SVG without the SVG namespace on its root, as one copied from a web page
often is, is not drawn from a data URI: the tool adds it and says {{ui:notes.addedXmlns}} An SVG that uses `xlink:href`
without declaring the prefix: {{ui:notes.addedXlink}} A `#` left unencoded, as in a color `#ff0000`, cuts the URI off;
the tool writes it as `%23`. A script and a file the SVG refers to do not work in a CSS image at all:
{{ui:notes.activeContent}}

### Why does it say my SVG is not well-formed XML? {#faq.invalid}

A data URI is read as XML, so the tool checks the SVG as XML
([XML 1.0, section 2.1](https://www.w3.org/TR/xml/#sec-well-formed)). When it is not, the tool says
{{ui:errors.notWellFormed}} When the browser's parser names a place, the
message gives the line and the column; press it to put the caret there. The usual causes are a tag left open, two root
elements, a prefix such as `inkscape:` used without its declaration, and an entity such as `&nbsp;` that XML does not
define ([XML 1.0, Entity Declared](https://www.w3.org/TR/xml/#wf-entdeclared)). A document whose root is not `<svg>`,
such as an SVG copied with the HTML around it, is refused with the name of its root.

### How do I change the color of an SVG icon in CSS? {#faq.color}

Either change the `fill` in the SVG and convert it again, or choose `mask-image` in {{ui:options.output}}. As a mask,
the shape shows the element's own background where the SVG is opaque
([CSS Masking, mask-image](https://www.w3.org/TR/css-masking-1/#the-mask-image)), so `background-color: currentColor`
paints it in the text color. The preview then shows the shape a second time, painted that way.

### What does {{ui:options.minify}} remove? {#faq.minify}

What a browser does not draw: the XML declaration, comments, the doctype and the white space between tags. Inside tags
it leaves one space between attributes, and writes a line break or a tab in a value as the space XML reads it as
([XML 1.0, section 3.3.3](https://www.w3.org/TR/xml/#AVNormalize)). White space inside `<text>`, `<foreignObject>`,
`<style>` and `<script>` stays, and so does a doctype that declares entities. It does not round numbers, rewrite paths
or change attribute values, their order, the `viewBox`, `width` or `height`, so the image keeps its size and
proportions; how large it is drawn is up to CSS, such as
[`background-size`](https://www.w3.org/TR/css-backgrounds-3/#background-size).

### How large an SVG can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters, or a file of as many bytes; above that the tool says
{{ui:messages.tooLarge max=MAX_INPUT}} A larger file: {{ui:messages.fileTooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters are converted on every edit. A larger SVG is converted a moment after you stop
typing, in a background worker, and {{ui:messages.working}} shows meanwhile. A very long result is shown in part, and
{{kit:copy.copy}} still takes all of it.

### Is the SVG I paste sent anywhere? {#faq.sent}

No. The tool converts in the browser tab and its code makes no network request, so it works offline too. The preview
shows the SVG as an image, so a script in it does not run and a file it refers to does not load. With Pro, the history
keeps the SVG and the result in this browser, in clear: a master password does not encrypt it. It never keeps the name
of a file you opened, and a large SVG not at all: {{ui:messages.notKept}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
