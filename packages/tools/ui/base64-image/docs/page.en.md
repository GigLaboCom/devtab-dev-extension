---
title: Base64 image encoder and data URI decoder
description: 'Turn an image into a data URI, Base64, an img tag or CSS url(), and a data URI back into an image you can see and save. Nothing leaves your computer.'
draft: true
keywords: [image to base64, base64 to image, data uri, png to base64, svg to data uri, css background base64]
params:
  keyphrases: [image to base64, base64 to image]
---

# Base64 image encoder and data URI decoder

{{facts.summary}}

{{media.demo}}

Base64 Image puts an icon or a picture into HTML, CSS or JSON as text, and shows the image hidden in a data URI. It
takes PNG, JPEG, GIF, WebP, AVIF, BMP, ICO and SVG.

It works in the browser tab, offline. The image is read on your computer and is never sent anywhere, and the tool never
fetches an address.

## How it works {#how}

In {{ui:options.encode}} mode, drop an image on the page, paste it, or press {{ui:drop.choose}}. The tool names the
format by the bytes, not by the file's name, and shows a preview with the type, the dimensions, the size and the length
of the Base64. {{ui:panes.result}} holds the image in the form chosen in {{ui:options.output}}.

In {{ui:options.decode}} mode, paste a data URI or bare Base64; a `url(…)` from CSS or an `<img>` tag with its `src`
works too. The tool shows the image with the same facts. When the data URI declares another type than the bytes are,
it says so. {{ui:buttons.saveImage}} saves the image with the right extension, {{ui:buttons.copyDataUri}} copies it as a
data URI with the true type, and {{ui:buttons.copyImage}} copies the picture itself.

An SVG is shown as an image: its scripts do not run and its links are not loaded. If it has any, a note warns that
they may run when the saved file is opened in a browser.

## Step by step {#steps}

### Put an icon into CSS {#tour.main}

1. Choose an image: it is shown with its type, size and data URI. {#step.main.image}
2. In {{ui:options.output}}, CSS url() wraps the data URI for a style sheet. {#step.main.css}
3. {{kit:copy.copy}} puts the result on the clipboard. {#step.main.copy}

### See the image in a data URI {#tour.decode}

{{media.shot.declared}}

1. {{ui:options.decode}} takes a data URI or Base64. {#step.decode.mode}
2. Paste a data URI: the image is shown, and a wrong declared type is named. {#step.decode.paste}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.encode}} turns an image into text; {{ui:options.decode}} turns text back into an image. {#setting.mode}
- How {{ui:panes.result}} holds the image: a data URI, Base64 alone, an HTML `<img>` tag with the width and height, or
  a CSS `url()`. {#setting.form}
- For Base64 alone: one line, or lines of 64 or 76 characters. {#setting.lineLength}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### How do I put a Base64 image into HTML or CSS? {#faq.embed}

In {{ui:options.encode}} mode, choose the image, then the form in {{ui:options.output}}. HTML `<img>` gives
`<img src="data:image/png;base64,…" width="…" height="…" alt="">`, with the width and the height read from the image
(left out when the image does not say them). CSS `url()` gives `url("data:…")` for a style sheet. Both carry a data URI,
the image written into the address ([MDN: data: URLs](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Schemes/data)).
For an SVG as a CSS `background-image` or `mask-image`, there is also {{tool:svg-to-css}}.

### How do I see the image in a data URI? {#faq.decode}

In {{ui:options.decode}} mode, paste the data URI, bare Base64, a CSS `url(…)` or a whole `<img>` tag. The tool shows
the image with its type, dimensions and size. {{ui:buttons.saveImage}} saves it with the extension of its real type,
{{ui:buttons.copyDataUri}} copies it as a data URI with that type, and {{ui:buttons.copyImage}} copies the picture as PNG.
When the data URI declares another type than the bytes are, such as `image/gif` for a PNG, a note says so.

### Which image formats does it take? {#faq.formats}

PNG, JPEG, GIF, WebP, AVIF, BMP, ICO and SVG, told by the bytes and never by the name: a JPEG called logo.png is a JPEG.
TIFF and HEIC are refused by name, because Chrome cannot show them. Anything else, a PDF or plain text, is
{{ui:errors.notAnImage}}. {{tool:base64-file}} takes a file of any kind.

### Is it safe to open an SVG from a data URI? {#faq.svg}

Here, yes: the tool shows an SVG only as an image, where a browser runs no script and loads no external file
([MDN: SVG as an image](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)). The extension's tests
paste hostile SVGs and check that no script runs and no request leaves the browser. Opened as a document, the saved file
can act; if the SVG has scripts or external references, the tool says: {{ui:messages.activeSvg}}

### Is my image sent anywhere? {#faq.sent}

No. The image is read in the browser tab, and the tool's code makes no network request, so it works offline too. An
address pasted in {{ui:options.decode}} mode is not fetched: {{ui:errors.address}} With Pro, the history keeps the image
of up to 1 MiB in this browser, with its type, size, dimensions and the output form, not encrypted. It never keeps the
file's name or the Base64 text.

### Why is the Base64 larger than the image? {#faq.size}

Base64 writes every 3 bytes as 4 characters ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)), so
it is about a third longer than the file: a PNG of 78 bytes is 104 characters. The tool shows both, {{ui:facts.size}}
and {{ui:facts.base64Length}}. The data URI standard calls the scheme useful only for short values
([RFC 2397, section 2](https://www.rfc-editor.org/rfc/rfc2397.html#section-2)).

### What do the error messages mean? {#faq.messages}

- {{ui:errors.noComma}}: the input starts with `data:`, but nothing separates the type from the data.
- {{ui:errors.noSrc}}
- An invalid character, quoted, with its line and column: it is in no Base64 alphabet. Spaces and line breaks are
  skipped. {{ui:errors.misplacedPadding}} and {{ui:errors.oneTooMany}} mean the Base64 is cut or has extra characters
  ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)).
- {{ui:errors.notAnImage}}: the bytes are not one of the formats it takes.
- {{ui:preview.damaged}} The type was recognised, but the browser could not draw the picture.
- No preview for an image whose header claims more than {{facts.limits.MAX_PREVIEW_PIXELS}} pixels: a small file can
  claim a huge size, and decoding it would take gigabytes. The message names the size the header claims.

### How large an image can it take? {#faq.limits}

A file of up to {{facts.limits.MAX_IMAGE_BYTES}} bytes to encode, and up to {{facts.limits.MAX_INPUT_CHARS}} characters
to decode; a longer input says {{ui:messages.inputTooLarge max=MAX_INPUT_CHARS}} Up to {{facts.limits.LIVE_INPUT_CHARS}} characters are
decoded as you type, a longer input a moment after you stop.

### Which Base64 does it write and read? {#faq.standard}

It writes the standard alphabet with padding ([RFC 4648, section 4](https://www.rfc-editor.org/rfc/rfc4648.html#section-4)),
and the data URI with the type the bytes are ([RFC 2397](https://www.rfc-editor.org/rfc/rfc2397.html)).
{{ui:options.lineLength}} cuts only bare Base64: a data URI, an `<img>` tag and a `url()` stay on one line. It reads both
the standard and the URL-safe alphabet, with or without padding and line breaks, and a data URI written with
percent-escapes instead of Base64.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
