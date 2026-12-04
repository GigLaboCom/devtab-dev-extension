---
title: HTML preview without scripts
description: 'See how pasted HTML looks with its styles: an email, a template, a server response. Scripts never run and nothing loads from the network.'
draft: true
keywords: [html preview, html viewer, render html, preview html email, html email preview, view html online]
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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
