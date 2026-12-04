---
title: QR code generator and reader
description: 'Make a QR code from text or Wi-Fi details and save it as SVG or PNG, or read the code in an image. It all happens in the tab: nothing is uploaded.'
draft: true
keywords: [qr code generator, qr code reader, wifi qr code, qr code svg, read qr code from image, decode qr code]
params:
  keyphrases: [qr code generator, qr code reader]
---

# QR code generator and reader

{{facts.summary}}

{{media.demo}}

The QR Code tool makes a code from any text, such as a link or a token, or from the details of a Wi-Fi network. It also
reads the code in a screenshot or a photo and shows what it holds.

It works in the browser tab, offline. The text, the Wi-Fi password and the images you give it are never uploaded.

## How it works {#how}

In {{ui:mode.generate}} mode, type or paste text into {{ui:make.text}}. The code is drawn as you type, and the line under
it gives its version, size, level and length. Save it with {{ui:make.downloadSvg}} or {{ui:make.downloadPng}}, put it on
the clipboard with {{ui:make.copyImage}}, or copy what it holds with {{ui:make.copyText}}. For a network, switch to Wi-Fi
and fill in {{ui:make.networkName}}, {{ui:make.security}} and {{ui:make.password}}: the tool writes the Wi-Fi string a
phone understands and draws its code.

In {{ui:mode.read}} mode, drop an image on the page, paste it, or press {{ui:read.choose}}. The tool finds the code and
shows its text in {{ui:read.content}}. A link is shown as text and is never opened. A Wi-Fi code is also shown as a
table, with the password hidden until you ask for it.

## Step by step {#steps}

### Make a code and read one {#tour.main}

1. Paste a link: its code appears at once. {#step.main.text}
2. Level H survives more damage; the code grows. {#step.main.level}
3. {{ui:mode.read}} shows the text of the code in an image. {#step.main.image}
4. {{kit:copy.copy}} takes the text. {#step.main.copy}

## Settings {#settings}

{{facts.settings}}

- {{ui:mode.generate}} makes a code; {{ui:mode.read}} reads one from an image. {#setting.mode}
- What a code is made from: any text, or the details of a Wi-Fi network. {#setting.content}
- How much of the code can be damaged or covered and still be read. A higher level makes a larger code.
  {#setting.level}
- The white border around the code, in modules. Scanners expect 4; some fail with less. {#setting.quiet}
- Pixels per module of the PNG file and of the copied image. {#setting.px}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
