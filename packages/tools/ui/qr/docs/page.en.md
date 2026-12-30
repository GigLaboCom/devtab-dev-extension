---
title: QR code generator and reader, scan from image
description: 'Make a QR code from text or Wi-Fi details, no sign-up, and save it as SVG or PNG, or scan a QR code from an image. Also a Chrome extension; nothing is uploaded.'
keywords: [qr code generator, qr code reader, wifi qr code, qr code svg, read qr code from image, decode qr code]
params:
  keyphrases: [qr code generator, qr code reader]
---

# QR code generator and reader, scan QR from image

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

## Use it as a Chrome extension {#extension}

DevTab.Dev is an extension for Chrome, Edge and Firefox, and this QR code generator is one of its tools. Installed from the Chrome Web Store, Microsoft Edge Add-ons or Firefox Add-ons, it opens in a browser tab without this site, works offline and keeps QR codes on your computer.

## Questions and answers {#faq}

### Does a QR code made here expire? {#faq.expire}

No. The code holds your text itself, such as a link or a Wi-Fi string, with nothing in between: there is no short link
or redirect that could stop working, and nothing counts the scans. A link in the code works as long as the page it
points to does.

### How much text can a QR code hold? {#faq.capacity}

It depends on the characters and on the level. The tool writes the whole text in one mode: digits only in numeric mode;
digits, capital letters, the space and `$ % * + - . / :` in alphanumeric mode; anything else in byte mode, counted in
UTF-8 bytes. At level L a code holds up to 7,089 digits, 4,296 alphanumeric characters or 2,953 bytes; at level H up to
3,057, 1,852 or 1,273. The line under the code gives its version, size, level and length, and a text that does not fit
gets a message with the limit of its mode and level.

### What do the error correction levels mean? {#faq.levels}

How much of the code can be damaged or covered and still be read: {{ui:levels.L}}, {{ui:levels.M}}, {{ui:levels.Q}} or
{{ui:levels.H}}. A higher level adds more correction, so the same text makes a larger code; the tool starts at
{{facts.defaults.level}}.

### How do I make a QR code for Wi-Fi? {#faq.wifi}

Switch {{ui:make.content}} to Wi-Fi and fill in {{ui:make.networkName}}, {{ui:make.security}} and {{ui:make.password}},
and mark {{ui:make.hiddenNetwork}} if the network does not show its name. The tool writes the string a phone reads, such
as `WIFI:T:WPA;S:name;P:password;;`, with a backslash before `\`, `;`, `,`, `:` and `"` in the name and the password,
and draws its code. It warns of a password a phone may refuse:

- {{ui:notes.wpaLength}}
- {{ui:notes.wpaRawKey}}
- {{ui:notes.noPassword}}

### Why can't it read my image? {#faq.read}

- {{ui:problems.notFound}}
- {{ui:problems.unreadable}}
- {{ui:problems.svg}}
- {{ui:problems.tooLarge}}

A larger picture is scaled down to {{facts.limits.MAX_SIDE}} pixels on its longest side before it is read. When an image
holds several codes, the first one found is shown and the tool says how many there are.

### Is it safe to read a QR code here? {#faq.safe}

Reading opens nothing: {{ui:read.linkNote}} You see where a link leads before you decide to visit it. A Wi-Fi password
read from a code stays hidden until you ask for it.

### Is anything uploaded, and does it need the internet? {#faq.sent}

No. Codes are made and read in the browser tab, the tool's code makes no network request, and it works offline. Images
are never uploaded and never kept. With Pro, the history keeps the text of the codes you make and read; Wi-Fi details
and one-time password keys only encrypted, with a master password.

### What is the quiet zone? {#faq.quiet}

The white border around the code, counted in modules, the squares the code is made of. {{ui:make.quietNote}} The tool
starts at {{facts.defaults.quiet}}.

### SVG or PNG? {#faq.formats}

{{ui:make.downloadSvg}} gives a drawing that stays sharp at any size, for print. {{ui:make.downloadPng}} gives pixels:
{{ui:make.pngSize}} sets how many per module, and the image is at most {{facts.limits.MAX_PNG_SIDE}} pixels on a side.
The code is always black on white, in every theme of the page, because it is made for a camera to read.

### Is there a QR code generator Chrome extension? {#faq.extension}

Yes: DevTab.Dev. Add it to Chrome from the Chrome Web Store, to Edge from Microsoft Edge Add-ons or to Firefox from Firefox Add-ons, and the same QR code generator opens from the new tab, offline, with nothing sent anywhere.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
