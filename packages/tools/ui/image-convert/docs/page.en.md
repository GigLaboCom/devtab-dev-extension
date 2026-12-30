---
title: 'Image converter: PNG, JPEG, WebP and favicons'
description: 'Convert WebP to PNG, PNG to WebP and JPEG, resize, draw SVG at any size, make favicon.ico, here or as a Chrome extension. Pictures never leave your computer.'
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

1. Choose an image to convert. {#step.main.choose}
2. Choose WebP in {{ui:options.format}}. {#step.main.format}
3. Under {{ui:options.size}}, choose {{ui:sizeModes.width}}. {#step.main.size}
4. Type the width; the height follows. {#step.main.width}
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

## Use it as a Chrome extension {#extension}

DevTab.Dev is an extension for Chrome, Edge and Firefox, and this image converter is one of its tools. Installed from the Chrome Web Store, Microsoft Edge Add-ons or Firefox Add-ons, it opens in a browser tab without this site, works offline and keeps images, WebP to PNG among them, on your computer.

## Questions and answers {#faq}

### Which formats can it read and write? {#faq.formats}

It reads PNG, JPEG, WebP, GIF, BMP, ICO, AVIF and SVG, and writes PNG, JPEG and WebP; {{ui:options.icons}} also writes
favicon.ico ([MDN: image file types](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types)).
The type is read from the file's first bytes, not from its name: JPEG bytes in a file named .png are read as JPEG. HEIC
and TIFF are recognised and refused by name, because Chrome cannot decode them. Anything else:
{{ui:says.notAnImage}}

### What do the notes under a file mean? {#faq.notes}

- {{ui:says.animated}} The result is a still image.
- {{ui:says.depth16}}
- {{ui:says.cmyk}}
- An ICO holds several images: the one Chrome decodes is converted, and the note names its size.
- {{ui:says.undecodable}}
- {{ui:says.sizeUnknown}} The size is checked before anything is decoded.

### Does converting to JPEG keep transparency? {#faq.transparency}

No: JPEG has no alpha channel
([MDN: JPEG](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#jpeg_joint_photographic_experts_group_image)).
The tool says {{ui:says.jpegAlpha}} The colour is {{ui:options.background}}, {{facts.defaults.background}} (white) by
default. PNG and WebP keep transparency, lossy WebP too.

### Does converting lose quality? {#faq.quality}

PNG is lossless, and so is WebP with {{ui:options.lossless}}: the pixels of an opaque picture come out exactly as they
were decoded. JPEG and lossy WebP trade detail for size by {{ui:options.quality}}, from {{facts.limits.MIN_QUALITY}} to
{{facts.limits.MAX_QUALITY}}: {{facts.defaults.jpegQuality}} by default for JPEG and {{facts.defaults.webpQuality}} for
WebP, each kept on its own. The number goes to Chrome's encoder as a fraction of one
([MDN: convertToBlob](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob)). With
{{ui:options.lossless}} on, {{ui:options.quality}} is off.

### Does it remove EXIF data and the GPS location? {#faq.metadata}

Yes. {{ui:messages.metadata}} A photo that carries an EXIF orientation is first turned upright, so the result looks the
same without it, and a note under the file says so.

### Are my images uploaded? {#faq.sent}

No. The images are read, decoded, resized and encoded in the browser tab and in its background worker; the tool's code
makes no network request, so it works offline too. An SVG is drawn only as an image: its scripts do not run and nothing
it links to is loaded. For such an SVG the tool says {{ui:says.svgActive}} With Pro: {{ui:messages.keeping}}

### Can it turn an SVG into a large PNG? {#faq.svg}

Yes. An SVG is drawn anew at the size you choose, so it stays sharp, and it needs no {{ui:options.enlarge}}. Its own
size comes from its width and height, or else from its viewBox; with neither, {{ui:says.svgDefault}} An SVG of up to
{{facts.limits.MAX_SVG_BYTES}} bytes is read. One case is refused: {{ui:says.svgForeignObject}}

### Why is my image not larger after resizing? {#faq.enlarge}

A picture is never enlarged silently. Without {{ui:options.enlarge}} the tool keeps the original size and says so; with
it, the note says that enlarging adds no detail. With {{ui:sizeModes.both}}, {{ui:options.fit}} decides the shape:
{{ui:fits.contain}} keeps the proportions inside the box, {{ui:fits.cover}} fills it and crops the edges, and
{{ui:fits.exact}} stretches the picture to it.

### What does it make for a favicon? {#faq.favicon}

favicon.ico with the sizes you tick, from 16 to 256 pixels, its images written as {{ui:icoImageKinds.png}} or as
{{ui:icoImageKinds.bmp}}. The {{ui:iconSets.favicon}} set adds favicon-16x16.png, favicon-32x32.png and
apple-touch-icon.png of 180 pixels, filled with {{ui:options.background}}; {{ui:iconSets.extension}} makes icon16.png,
icon32.png, icon48.png and icon128.png; {{ui:iconSets.pwa}} makes icon-192.png and icon-512.png. {{ui:options.markup}}
gives the `<link rel="icon">` lines
([MDN: rel](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/rel)) and the `icons` of an
extension's or a web app's manifest ([W3C Web Application Manifest](https://www.w3.org/TR/appmanifest/)).
From a source that is not square: {{ui:says.notSquare}}

### How large an image can it take? {#faq.limits}

Up to {{facts.limits.MAX_FILES}} files at once; the rest are left out with a note. A file of up to
{{facts.limits.MAX_FILE_BYTES}} bytes, and an image whose header claims at most {{facts.limits.MAX_SOURCE_PIXELS}}
pixels: a larger claim is refused before decoding. A result has at most {{facts.limits.MAX_OUTPUT_PIXELS}} pixels and
{{facts.limits.MAX_SIDE}} pixels a side, the largest canvas Chrome makes.

### Is there a image converter Chrome extension? {#faq.extension}

Yes: DevTab.Dev. Add it to Chrome from the Chrome Web Store, to Edge from Microsoft Edge Add-ons or to Firefox from Firefox Add-ons, and the same image converter opens from the new tab, offline, with nothing sent anywhere.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
