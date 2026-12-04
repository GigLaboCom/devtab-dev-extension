---
title: Image converter for PNG, JPEG, WebP and favicons
description: 'Convert images between PNG, JPEG and WebP, resize them, draw SVG at any size, and make favicon.ico and icon sets. The pictures never leave your computer.'
draft: true
keywords: [image converter, png to webp, png to jpg, webp to png, resize image, svg to png, favicon generator, ico converter]
params:
  keyphrases: [image converter, png to webp, favicon generator]
---

# Image converter: PNG, JPEG, WebP and icons

{{facts.summary}}

{{media.demo}}

The Image Converter changes the format and the size of images, draws an SVG at the size you choose, and makes a
favicon.ico and sets of PNG icons from one picture. It works in the browser tab, offline: the pictures are never sent
anywhere.

It reads PNG, JPEG, WebP, GIF, BMP, ICO, AVIF and SVG, and writes PNG, JPEG and WebP. The type of a file is read from its
first bytes, not from its name.

## How it works {#how}

In {{ui:options.convert}} mode, add up to {{facts.limits.MAX_FILES}} images with {{ui:drop.imagesChoose}}, by dropping
them on the page or by pasting one. Each file is listed with its type, its size in pixels and its size in bytes; a file
the tool cannot read says why at once. Choose the format and the size, then press {{ui:options.convert}}. The images are
converted one by one in a background worker, and each result shows a preview, its size and its share of the original,
with {{ui:options.save}}. Two results or more can be saved together with {{ui:options.saveAll}}.

Metadata is not copied: EXIF (with the camera, the date and the GPS location), comments and colour profiles are left
out, and colours are converted to sRGB. A photo is turned upright before it is converted.

In {{ui:options.icons}} mode, give one image — a square of 512 px or more, or an SVG — and press {{ui:options.makeIcons}}.
The tool makes favicon.ico with the sizes you tick and the PNG sets you choose, and writes the HTML or manifest lines
that link them in {{ui:options.markup}}.

## Step by step {#steps}

### Convert a screenshot to WebP {#tour.main}

1. Choose an image: the list shows its type, size and weight. {#step.main.choose}
2. Choose WebP in {{ui:options.format}}. {#step.main.format}
3. Under {{ui:options.size}}, choose {{ui:sizeModes.width}}. {#step.main.size}
4. Type the width; the height follows the proportions. {#step.main.width}
5. {{ui:options.convert}} makes the WebP image, ready to save. {#step.main.convert}

### Make a favicon from an SVG {#tour.icons}

1. {{ui:options.icons}} switches to making icons from one image. {#step.icons.task}
2. Choose an SVG: it is drawn anew at each icon's size. {#step.icons.source}
3. {{ui:options.makeIcons}} makes the files and the HTML that links them. {#step.icons.make}

## Settings {#settings}

{{facts.settings}}

- Convert images, or make icons from one image. {#setting.task}
- The format of the results. PNG is lossless; JPEG has no transparency; WebP keeps transparency and can be lossless.
  {#setting.format}
- The JPEG encoder's quality, from 1 to 100. Lower makes smaller files with more artefacts. {#setting.jpegQuality}
- The WebP encoder's quality, kept apart from the JPEG one. {#setting.webpQuality}
- Writes WebP without loss; the quality field is then off. {#setting.lossless}
- The colour that fills transparent areas: in a JPEG, and in apple-touch-icon.png of the favicon set.
  {#setting.background}
- How the new size is chosen: the original size, a width or a height with the proportions kept, both, or a percentage.
  {#setting.sizeMode}
- The width of the results in pixels. {#setting.width}
- The height of the results in pixels. {#setting.height}
- The scale in percent. For an SVG, the scale of its own size. {#setting.percent}
- With both a width and a height: fit the image inside them, fill them and crop the edges, or stretch it.
  {#setting.fit}
- Lets a picture grow larger than it is. Without it the tool keeps the original size and says so. An SVG is drawn at any
  size without it. {#setting.enlarge}
- The sizes inside favicon.ico, from 16 to 256 pixels. None ticked, no favicon.ico is made. {#setting.icoSizes}
- How the images inside favicon.ico are written: all as PNG, or BMP up to 48 px for programs that cannot read PNG inside
  an .ico, such as Windows XP. {#setting.icoImages}
- The sets of PNG icons to make: the favicons of a site, the icons of a browser extension, the icons of an installable web
  app. {#setting.sets}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
