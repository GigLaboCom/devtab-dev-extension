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

## Questions and answers {#faq}

### Should a space be %20 or +? {#faq.space}

`+` means a space only in form data
([application/x-www-form-urlencoded](https://url.spec.whatwg.org/#application/x-www-form-urlencoded)), the way a query
string is usually read. In the path and the fragment, `+` is a plus sign and a space is `%20`.
{{ui:options.styleComponent}} and {{ui:options.styleWhole}} write a space as `%20`, {{ui:options.styleForm}} as `+`.
{{ui:options.decode}} leaves `+` as it is unless {{ui:options.plusAsSpace}} is on; an encoded plus, `%2B`, stays a plus
either way. In {{ui:options.parse}}, the query parameters are read as form data, so `+` in them is a space; in the path
and the fragment it stays a plus.

### Is it encodeURIComponent or encodeURI? {#faq.builtins}

It depends on {{ui:options.encodeAs}}. {{ui:options.styleComponent}} is for one value, such as a query parameter or a
path segment. It is a little stricter than
[encodeURIComponent](https://tc39.es/ecma262/#sec-encodeuricomponent-uricomponent): it also encodes `!'()*`, which [RFC
3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.2) reserves, and keeps only letters, digits and `-._~` ([section
2.3](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.3)). {{ui:options.styleWhole}} is for a whole address and gives
what [encodeURI](https://tc39.es/ecma262/#sec-encodeuri-uri) gives, except that it keeps `[` and `]`, which an IPv6 host
such as `[::1]` needs, and keeps an escape already there instead of encoding its `%` again. {{ui:options.styleForm}}
gives what `URLSearchParams` writes. Where the built-in functions throw on a broken character (a lone surrogate), the
tool writes the replacement character, `%EF%BF%BD`.

### How do I put a password with @ or : into a URL? {#faq.password}

Encode the user name and the password on their own with {{ui:options.styleComponent}}: `@`, `:`, `/`, `?` and `#` become
`%40`, `%3A`, `%2F`, `%3F` and `%23`, so a parser reads them as part of the password, not as the characters that split
the URL ([RFC 3986, section 3.2.1](https://www.rfc-editor.org/rfc/rfc3986.html#section-3.2.1)). {{ui:options.parse}} shows
such a password both as written and decoded: `p%40ss` is `p@ss`. A URL with a user name or a password in it is kept in
the history only encrypted, with a master password.

### How do I decode a double-encoded URL? {#faq.double}

{{ui:options.decode}} decodes once: `%2541` gives `%41`, not `A`, and `%2520` gives `%20`. Decoding more than once can
turn a `%` that is data into an escape, which
[RFC 3986, section 2.4](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.4) warns against. When the text was encoded
twice, copy the result into the input and decode it again. ({{ui:options.swap}} switches to {{ui:options.encode}}.)

### Why does decoded text still have % signs or U+FFFD in it? {#faq.notes}

A `%` not followed by two hex digits, as in `100%` or `%zz`, is not an escape: it is kept as written, and a note under
the result counts such sequences. {{ui:messages.invalidUtf8}} means the escapes decode to bytes that are not UTF-8, such
as `%E9` from a Latin-1 page: the tool reads the bytes as UTF-8
([RFC 3986, section 2.5](https://www.rfc-editor.org/rfc/rfc3986.html#section-2.5)) and puts U+FFFD, the replacement
character, where they stood.

### Why does {{ui:options.parse}} refuse my URL? {#faq.refused}

- {{ui:errors.notAbsolute}} A text such as `example.com/path` or `/relative/path` has no scheme, and the tool has no
  base address to resolve it against.
- {{ui:errors.notValid}} The text has a scheme, but the URL parser refuses it: a space in the host, nothing after
  `https://`, a port that is too large such as `99999`, an IPv6 address without its closing `]` ([URL Standard, URL
  parsing](https://url.spec.whatwg.org/#url-parsing)).
- {{ui:messages.removedWhitespace}} This one is not an error: a URL copied across lines keeps working, as the browser
  drops tabs and line breaks too.

### What are the parts of a URL, and why is the {{ui:parse.normalized}} different? {#faq.parts}

{{ui:options.parse}} shows {{ui:parse.partNames.protocol}}, {{ui:parse.partNames.username}},
{{ui:parse.partNames.password}}, {{ui:parse.partNames.hostname}}, {{ui:parse.partNames.port}},
{{ui:parse.partNames.origin}}, {{ui:parse.partNames.pathname}}, {{ui:parse.partNames.search}} and
{{ui:parse.partNames.hash}}, each with its own copy button. It reads the URL as the browser does
([URL Standard](https://url.spec.whatwg.org/#url-parsing)), so the normalized URL is the one the browser would use: the
scheme and the host in lower case, a default port such as `:443` dropped (the port row says {{ui:parse.default}}), `.`
and `..` segments resolved, backslashes turned into slashes, characters such as a space encoded, and an international
domain written in Punycode: `münchen.de` becomes `xn--mnchen-3ya.de` ([IDNA](https://url.spec.whatwg.org/#idna)). The
case of escapes is kept as written.

### How does it read query parameters? {#faq.query}

Each `name=value` pair becomes a row, in its order, decoded as form data ([URL
Standard](https://url.spec.whatwg.org/#urlencoded-parsing)): `+` is a space and `%XX` is decoded. A name that repeats
keeps every value. {{ui:parse.copyJson}} copies an object in which such a name holds a list, and a name without a value
holds an empty string. A `?` after `#` belongs to the fragment, so `#/route?x=1` gives no parameters. Up to
{{facts.limits.MAX_PARAM_ROWS}} rows are shown; {{ui:parse.copyJson}} copies all of them.

### How long a text can it take? {#faq.limits}

{{ui:options.encode}} and {{ui:options.decode}} take up to {{facts.limits.MAX_INPUT}} characters; above that the tool
says {{ui:messages.tooLarge max=MAX_INPUT}} Up to {{facts.limits.LIVE_INPUT}} characters the result changes as you type; a longer
text is processed a moment after you stop typing. {{ui:options.parse}} takes up to {{facts.limits.MAX_PARSE_INPUT}}
characters: {{ui:messages.tooLong max=MAX_PARSE_INPUT}}

### Is the URL I paste sent or opened? {#faq.sent}

No. The tool encodes, decodes and parses in the browser tab, its code makes no network request, and it works offline. A
URL is only parsed: it is never opened, fetched or turned into a link, and `javascript:` code in it does not run. With
Pro, the history keeps what you work on in this browser. A URL with a user name or a password in it is kept only
encrypted with a master password, and not at all without one; a token in a query parameter is not recognized and is
kept as typed.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
