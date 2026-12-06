---
title: HTML preview without scripts
description: 'See how pasted HTML looks with its styles: an email, a template, a server response. Scripts never run and nothing loads from the network.'
draft: true
keywords: [html preview, html viewer, render html, preview html email, html email preview, view html]
params:
  keyphrases: [html preview, html viewer]
---

# HTML preview without scripts

{{facts.summary}}

{{media.demo}}

The HTML Preview tool shows how a piece of HTML looks with its styles: a fragment of an email, a template, a part of a
page, a server's answer. It runs in the browser tab: the HTML is never sent anywhere, and nothing it names is loaded.

## How it works {#how}

Paste or type HTML on the left. The preview on the right follows every change. It keeps the HTML's own styles — a
`<style>` element and `style` attributes — and leaves out everything that would run or load:

- scripts and event handlers are removed;
- an image is shown as a frame with its `alt` text and the size from its `width` and `height`;
- external stylesheets, `@import` and `url(…)` in CSS are not loaded;
- embedded frames and objects are removed, and media sources are not loaded;
- a link opens only by a click, in a new tab, and only for `http`, `https` and `mailto` addresses.

The line above the preview says what was not shown. The preview is a sandboxed frame without scripts, with a policy
that lets nothing load; even if something slipped through the check, it could not run.

{{ui:options.copy}} copies the checked HTML as one document: what the preview shows, without scripts and handlers, with
the image frames in place of the images.

Input of up to {{facts.limits.LIVE_INPUT}} characters is drawn on every change; a larger one a moment after you stop
typing. The tool takes up to {{facts.limits.MAX_INPUT}} characters.

## Step by step {#steps}

### Look at an email {#tour.main}

1. Paste HTML. The preview keeps its styles, and the line above it says what was not shown. {#step.main.paste}
2. A narrower {{ui:options.width}} shows how the layout looks on a phone. {#step.main.width}
3. {{ui:options.copy}} copies the checked HTML, without the script and with a frame for the image.
   {#step.main.copy}

## Settings {#settings}

{{facts.settings}}

- How wide the preview is. {{ui:options.fit}} takes the width of the column; a fixed width wider than the column
  scrolls sideways. {#setting.width}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### Is it safe to paste HTML here? {#faq.safe}

Yes: the tool is built to show HTML you do not trust. Three layers stand between it and your browser. First the tool
checks the HTML and removes scripts, event handlers, frames and objects, and every attribute that would load or send
something. Then the preview is an [iframe with a sandbox](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox)
that allows only `allow-same-origin`, so that the page can put the checked HTML into it, and `allow-popups` with
`allow-popups-to-escape-sandbox`, so that a link opens in a normal tab. Without `allow-scripts` nothing in the frame
runs; without `allow-forms` no form is sent. Last, the frame has its own
[Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy),
`default-src 'none'`: no script, style sheet, image, font, media, frame or connection may load. Even if something slipped
through the check, it could neither run nor load. The HTML is never sent anywhere, and the tool works offline. With Pro,
the history keeps the HTML you typed or pasted in clear: a master password does not encrypt it.

### Does the preview load images, fonts or anything else from the network? {#faq.load}

No. An image, also one written as a `data:` address, is shown as a dashed frame with its `alt` text and the size from
its `width` and `height`; hover the frame to see the address that was not loaded. External style sheets, `@import`,
`url(…)` in CSS, the sources of `@font-face`, the sources of video and audio, frames and objects are left out; a font
installed on your computer is still used by its name. A link loads nothing until you click it. The line above the
preview counts what was not shown, and the line under it says: {{ui:hint}}

### Why does my JavaScript not run? {#faq.scripts}

The tool shows HTML without running it: `<script>` elements and `on…` event handlers are removed and counted in the
line above the preview, and a `javascript:` link does not open. Buttons and fields stay, and you can type into a field,
but a form is never sent: its `action` is removed, and a press that would send it is held back.

### Why are my styles not applied? {#faq.css}

`<style>` elements and `style` attributes are kept and applied. A style sheet linked with `<link rel="stylesheet">` or
`@import` is not loaded, so its rules are missing; CSS pasted into a `<style>` element works. A declaration or a rule
that holds `url(…)`, `image-set()` or another way to load is cut out whole, and the rest is kept as written. The CSS is
read as a browser reads it, by [CSS Syntax Level 3](https://www.w3.org/TR/css-syntax-3/), so an address hidden behind an
escape is found too. The preview is a light page whatever the theme of DevTab.Dev, as a browser shows HTML without
styles.

### Which links open? {#faq.links}

Links to `http`, `https` and `mailto` addresses open by a click, in a new tab, without an opener and without a referrer.
Any other link — a relative address, an anchor such as `#top`, a `javascript:` address — is shown as text that does not
open; hover it to see its address. Such links are counted in the line above the preview.

### Will an email look the same as in a mail client? {#faq.clients}

The preview is your browser drawing the HTML with its own styles; it does not imitate any mail client. A narrower
{{ui:options.width}} shows the layout on a phone's width: the media queries of the HTML follow the width of the
preview.

### What does {{ui:options.copy}} copy? {#faq.copy}

The checked HTML as one document: `<!doctype html>`, one `<style>` element with the style sheets, and the body with its
`style` attributes — what the preview shows, without scripts and handlers, with the image frames in place of the
images. A comment that holds markup, such as a conditional comment for Outlook, is left out.

### How large an HTML can it take? {#faq.limits}

Up to {{facts.limits.MAX_INPUT}} characters; above that the tool says {{ui:errors.tooLarge max=MAX_INPUT}} Up to
{{facts.limits.LIVE_INPUT}} characters, the preview follows every change; a larger input is drawn
{{facts.limits.SETTLE_MS}} ms after you stop typing. Elements nested deeper than {{facts.limits.MAX_DEPTH}} levels:
{{ui:errors.tooDeep max=MAX_DEPTH}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
