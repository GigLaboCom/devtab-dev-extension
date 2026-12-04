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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
