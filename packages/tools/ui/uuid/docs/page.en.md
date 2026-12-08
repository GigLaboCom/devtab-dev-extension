---
title: UUID v4 and v7 generator, UUID decoder, ULID
description: 'UUID and GUID generator: UUID v4, v7, v5, v3 or ULIDs, one or a thousand at a time, and a UUID decoder for version, variant and time. Runs in the tab.'
draft: true
keywords: [uuid generator, uuid v4, uuid v7, ulid generator, uuid decoder, guid generator, uuid v5]
params:
  keyphrases: [uuid generator, uuid decoder]
---

# UUID v4 and v7 generator, UUID decoder, ULID

{{facts.summary}}

{{media.demo}}

The UUID / ULID tool makes identifiers and reads them. {{ui:generate.title}} makes UUIDs of versions 4, 7, 5 and 3,
the nil and the max UUID, and ULIDs, one at a time or in a batch. {{ui:inspect.title}} reads a UUID or a ULID you paste:
its version, its variant, the time inside it and the same 128 bits written the other way.

It runs in the browser tab and works offline. The random bits come from the browser's cryptographic generator, and
nothing is sent anywhere.

## How it works {#how}

Choose what to make in {{ui:generate.type}}. For {{ui:types.v4}}, {{ui:types.v7}} and {{ui:types.ulid}} a new batch is
made when the tool opens, when you change the type or {{ui:generate.count}}, and when you press
{{ui:generate.generate}}. {{ui:generate.format}} and {{ui:generate.uppercase}} rewrite the identifiers shown and make no
new ones. {{ui:generate.copy}}, or {{ui:generate.copyAll}} for a batch, copies them one per line.

UUID v7 and ULID begin with the time in milliseconds, so they sort in the order they were made. On one page each new
UUID v7 is greater than the one before, even within the same millisecond.

{{ui:types.v5}} and {{ui:types.v3}} are made from a {{ui:generate.namespace}} and a {{ui:generate.name}}: the same pair
always gives the same UUID. {{ui:types.nil}} and {{ui:types.max}} are the two fixed values of RFC 9562.

Paste one identifier into {{ui:inspect.paste}}: with or without hyphens, in braces, with the urn:uuid: prefix, in any
case. The table names its kind, version and variant, shows the time of UUID v1, v6, v7 and ULID in UTC, in local time
and relative to now, and gives the same identifier as a ULID or as a UUID. A wrong length or character is named with its
position.

## Step by step {#steps}

### A batch of UUID v7, then one inspected {#tour.main}

1. Choose {{ui:types.v7}}. {#step.main.type}
2. Make five: they sort in the order they were made. {#step.main.count}
3. {{ui:generate.copyAll}} copies them, one per line. {#step.main.copy}
4. Paste one into {{ui:inspect.title}}: it shows when it was made. {#step.main.inspect}

### Name-based UUIDs {#tour.named}

{{media.shot.v5}}

1. Choose {{ui:types.v5}}: the namespace and the name appear. {#step.named.type}
2. The same namespace and name always give the same UUID. {#step.named.name}
3. {{ui:types.v3}} uses MD5 instead of SHA-1; v5 is preferred. {#step.named.md5}

## Settings {#settings}

{{facts.settings}}

- What is made. {{ui:types.v4}} is 122 random bits; {{ui:types.v7}} and {{ui:types.ulid}} begin with the time;
  {{ui:types.v5}} and {{ui:types.v3}} come from a namespace and a name. {#setting.type}
- How many identifiers of a random type are made at once, one per line. {#setting.count}
- How a UUID is written: with hyphens, without them, in braces, or as a URN. A ULID has one form only. {#setting.format}
- Writes the hex digits of a UUID in upper case. The urn:uuid: prefix stays in lower case. {#setting.uppercase}
- The namespace of UUID v5 and v3: one of the four RFC 9562 defines, or your own. {#setting.namespace}
- Your own namespace, a UUID, used with {{ui:namespaces.custom}}. It is kept for the next time. {#setting.customNamespace}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### What is the difference between UUID v4, UUID v7 and ULID? {#faq.modes}

{{ui:types.v4}} is 122 random bits and nothing else
([RFC 9562, section 5.4](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.4)). {{ui:types.v7}} begins with the time in
milliseconds in its first 48 bits, then a counter and random bits
([RFC 9562, section 5.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.7)). {{ui:types.ulid}} has the same 48 bits of
time and 80 random bits, written in 26 characters. As the time comes first, UUID v7 and ULID sort in the order they were
made, as text and as bytes, which keeps new database keys near each other in an index
([RFC 9562, section 6.11](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.11)). On one page each new UUID v7 is
greater than the one before, even within the same millisecond; a ULID made in the same millisecond is the one before
plus one.

### Can two UUIDs be the same? {#faq.collision}

A UUID v4 is 122 random bits from the browser's
[`crypto.getRandomValues`](https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues), a cryptographically
secure generator, as RFC 9562 asks ([section 6.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.9)). A repeat is
possible in principle, and the RFC asks you to weigh what one would cost in your application
([section 6.7](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.7)). UUID v7 and ULID made on one page never repeat:
each is greater than the one before. UUID v5 and v3 repeat on purpose: the same namespace and name give the same UUID.

### How do UUID v5 and v3 work? {#faq.named}

They hash a {{ui:generate.namespace}} and a {{ui:generate.name}}: SHA-1 for v5, MD5 for v3
([RFC 9562, section 5.5](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.5) and
[section 5.3](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.3)). The same pair always gives the same UUID: the DNS
namespace and `www.example.com` give `2ed6657d-e927-568b-95e1-2665a8aea6a2`, the example of
[RFC 9562, appendix A.4](https://www.rfc-editor.org/rfc/rfc9562.html#appendix-A.4). The name is taken as typed, in UTF-8: a
space before it gives another UUID. DNS, URL, OID and X.500 are the namespaces of
[section 6.6](https://www.rfc-editor.org/rfc/rfc9562.html#section-6.6); with {{ui:namespaces.custom}} any UUID is a
namespace, and anything else says {{ui:errors.namespace}} {{ui:generate.v3Hint}}

### Is a GUID the same as a UUID? {#faq.guid}

Yes. RFC 9562 defines UUIDs, also known as GUIDs
([section 1](https://www.rfc-editor.org/rfc/rfc9562.html#section-1)). The tool reads a GUID in braces and in upper case, and
writes one with {{ui:formats.braces}} and {{ui:generate.uppercase}}.

### How long is a UUID, and is it upper or lower case? {#faq.format}

128 bits, written as 32 hex digits, or 36 characters with the four hyphens
([RFC 9562, section 4](https://www.rfc-editor.org/rfc/rfc9562.html#section-4)). Upper case, lower case and mixed case are
the same UUID. {{ui:generate.format}} writes it as {{ui:formats.standard}}, {{ui:formats.noHyphens}},
{{ui:formats.braces}} or {{ui:formats.urn}} with `urn:uuid:`, and {{ui:generate.uppercase}} changes the hex digits
only. {{ui:types.nil}} is all zeros and {{ui:types.max}} all ones
([sections 5.9](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.9) and
[5.10](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.10)). A ULID is 26 characters in one form only.

### Can I get the time out of a UUID? {#faq.time}

Out of UUID v1, v6 and v7 and a ULID, yes. Paste it into {{ui:inspect.title}}: the {{ui:inspect.rows.time}} row shows
when it was made, in UTC, in local time and relative to now. UUID v1 and v6 count 100-nanosecond intervals since
1582-10-15 ([RFC 9562, section 5.1](https://www.rfc-editor.org/rfc/rfc9562.html#section-5.1)); UUID v7 and ULID count
milliseconds since 1970. For v1 and v6 the tool also shows the {{ui:inspect.rows.clockSequence}} and the
{{ui:inspect.rows.node}}. UUID v4 has no time: its {{ui:inspect.rows.fields}} row says
{{ui:inspect.values.fields.random}}. From v5 and v3: {{ui:inspect.values.fields.nameBased}}

### Can it turn a UUID into a ULID and back? {#faq.convert}

Yes: both are 128 bits. {{ui:inspect.title}} shows {{ui:inspect.rows.asUlid}} for a UUID and {{ui:inspect.rows.asUuid}}
for a ULID, each with a copy button. {{ui:inspect.notes.asUlid}} For a ULID whose bits do not form a UUID v7, the note
says {{ui:inspect.notes.asUuid}}

### What do the messages of {{ui:inspect.title}} mean? {#faq.messages}

- A wrong length: a UUID has 36 characters with hyphens or 32 without, a ULID has 26. The tool says how many it got.
  Spaces at the edges, the `urn:uuid:` prefix and braces are taken off first.
- A missing hyphen or a character that is not a hex digit is named with its position, counted from 1.
- A ULID uses Crockford Base32, without the letters I, L, O and U; another character is named with its position.
- {{ui:inspect.errors.ulidFirst}}
- {{ui:inspect.errors.onePerLine}} The text has more than one line.

### How many can it make at once? {#faq.limits}

Up to {{facts.limits.MAX_COUNT}} in one batch; otherwise {{ui:errors.count max=MAX_COUNT}} The name of UUID v5 and v3 takes up to
{{facts.limits.MAX_NAME}} characters. Two messages are rare: {{ui:errors.ulidOverflow}} The 80 random bits of a ULID
are counted up within one millisecond, and the count ran past its end. {{ui:errors.clockRange}} The 48 bits of time hold
milliseconds up to the year 10889.

### Is it safe to generate UUIDs here? {#faq.safe}

The random bits come from the browser's cryptographic generator, SHA-1 for v5 from its Web Crypto, and the tool's code
makes no network request, so it works offline. With Pro, the history keeps the identifiers you generated or inspected,
with the namespace and name of UUID v5 and v3, in clear: a master password does not encrypt them. A UUID is an
identifier, not a secret: RFC 9562 says not to assume UUIDs are hard to guess or use them as security capabilities
([section 8](https://www.rfc-editor.org/rfc/rfc9562.html#section-8)).

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
