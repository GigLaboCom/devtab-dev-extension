---
title: UUID and ULID generator and decoder
description: 'Generate UUID v4, v7, v5 and v3 or ULIDs, one or a thousand at a time, and inspect one: its version, variant and the time inside it. Runs in the tab.'
draft: true
keywords: [uuid generator, uuid v4, uuid v7, ulid generator, uuid decoder, guid generator, uuid v5]
params:
  keyphrases: [uuid generator, uuid decoder]
---

# UUID and ULID generator and decoder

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
