---
title: URL encoder, decoder and parser
description: 'Percent-encode and decode text, split a URL into its parts and read its query parameters as a table or JSON. Runs in the tab: nothing is sent.'
draft: true
keywords: [url encoder, url decoder, percent encoding, urlencode, url parser, query string parser]
params:
  keyphrases: [url encoder, url decoder, url parser]
---

# URL encoder, decoder and parser

{{facts.summary}}

{{media.demo}}

The URL tool has three modes. {{ui:options.encode}} percent-encodes text as UTF-8, {{ui:options.decode}} turns `%XX`
back into characters, and {{ui:options.parse}} splits a URL into its parts and lists the parameters of its query.

It works in the browser tab, offline. Nothing you type becomes a link, and no address is opened or fetched.

## How it works {#how}

In {{ui:options.encode}} and {{ui:options.decode}}, type or paste into {{ui:panes.input}}; {{ui:panes.result}} changes as
you type. {{ui:options.swap}} moves the result into the input and switches between the two modes. When decoding, a `%`
without two hex digits after it is left as it is, and bytes that are not UTF-8 become U+FFFD; a line under the result
says so.

In {{ui:options.parse}}, paste a URL into {{ui:panes.url}}. The tool reads it as the browser does and shows
{{ui:parse.normalized}}, then each part with its own copy button: a default port is marked, an encoded path is also shown
decoded. The query is decoded into a table of names and values, in their order; a name that repeats keeps every value.
{{ui:parse.copyJson}} copies the parameters as JSON, with the values of a repeated name in a list. A text that is not an
absolute URL is refused with the reason.

## Step by step {#steps}

### Parse a URL {#tour.main}

1. Choose {{ui:options.parse}}. {#step.main.parse}
2. Paste a URL: each part gets a row of its own. {#step.main.paste}
3. The query is decoded: one row per parameter. {#step.main.query}
4. {{ui:parse.copyJson}}: a repeated name becomes a list. {#step.main.json}

### Encode a URL {#tour.encode}

1. {{ui:options.styleComponent}} encodes the slashes and the colon too: the result fits into a query parameter.
   {#step.encode.component}
2. {{ui:options.styleWhole}} keeps them and encodes the rest. {#step.encode.whole}

### Decode a form value {#tour.decode}

{{media.shot.plus-as-space}}

1. {{ui:options.decode}} turns `%XX` back into characters. {#step.decode.mode}
2. A plus sign stays a plus sign. {#step.decode.text}
3. With {{ui:options.plusAsSpace}} on, plus signs become spaces, as in a form. {#step.decode.plus}

## Settings {#settings}

{{facts.settings}}

- {{ui:options.encode}}, {{ui:options.decode}} or {{ui:options.parse}}. {#setting.mode}
- What {{ui:options.encode}} leaves as it is. {{ui:options.styleComponent}} keeps only letters, digits and `-._~`, for a
  value inside a URL. {{ui:options.styleForm}} writes a space as `+`, as a form does. {{ui:options.styleWhole}} also
  keeps the characters that build a URL, such as `:/?&=#`, and the `%XX` already there. {#setting.style}
- In {{ui:options.decode}} mode, reads `+` as a space, as in a form's data. {#setting.plusAsSpace}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
