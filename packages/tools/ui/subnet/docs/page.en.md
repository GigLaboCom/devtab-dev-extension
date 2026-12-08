---
title: IPv6 and IPv4 subnet calculator (CIDR)
description: 'Calculate the subnet mask, network, range and host count of an IPv4 or IPv6 CIDR block online, split it, match addresses and summarize lists, offline in a tab.'
draft: true
keywords: [subnet calculator, cidr calculator, ip subnet, netmask calculator, ipv6 subnet, split subnet, summarize cidr]
params:
  keyphrases: [subnet calculator, cidr calculator]
---

# IPv6 and IPv4 subnet calculator (CIDR)

{{facts.summary}}

{{media.demo}}

The Subnet Calculator reads an IPv4 or IPv6 block and shows what it holds: the network, the netmask and the wildcard
mask, the first and the last address, the broadcast address, the usable hosts and the bits in binary. It splits a block
into smaller ones, tells which block each address of a list falls into, and turns a list of blocks and ranges into the
fewest blocks that cover them.

An address is only a number here: the tool works offline in the browser tab, nothing is sent and nothing is looked up.

## How it works {#how}

Choose a task in {{ui:tasks.label}}. In {{ui:tasks.explain}}, type a block into {{ui:fields.block}}: a CIDR block, an
address with a netmask or a wildcard mask, or one address. The rows follow every edit, each with its own copy button.
An address with host bits set is read as its block, and a note under the field says so.

{{ui:tasks.split}} keeps the same block and divides it by a new prefix length or by a number of subnets. The table is
paged, and a split of up to {{facts.limits.MAX_COPY_ROWS}} subnets can be copied whole. {{ui:tasks.match}} takes a list
of addresses and a list of blocks and gives each address the narrowest block that holds it. {{ui:tasks.summarize}}
merges blocks, addresses and ranges into as few blocks as possible.

A list of up to {{facts.limits.LIVE_ENTRIES}} entries is worked out on every edit. A longer one is handled in a
background worker a moment after you stop typing, so the page keeps answering.

## Step by step {#steps}

### Explain a block and split it {#tour.main}

1. Paste an address with its prefix: its block is explained. {#step.main.paste}
2. {{ui:tasks.split}} keeps the block. {#step.main.split}
3. A new prefix of 24 cuts it into four subnets. {#step.main.prefix}
4. {{ui:split.copySubnets}} puts them on the clipboard. {#step.main.copy}

### Split into a number of subnets {#tour.count}

1. {{ui:fields.byCount}} asks how many subnets you need. {#step.count.by}
2. For three, the block is cut into four equal ones: the nearest power of two. {#step.count.number}

### Match addresses to blocks {#tour.match}

1. Paste the addresses, one per line. {#step.match.addresses}
2. Paste the blocks: each address gets the narrowest block that holds it. {#step.match.blocks}
3. {{ui:match.copyOutside}} copies the addresses that are in no block. {#step.match.outside}

### Summarize a list {#tour.summarize}

1. Paste blocks one per line: neighbours are merged into one block. {#step.summarize.list}
2. {{ui:summarize.copyAll}} puts the result on the clipboard. {#step.summarize.copy}

## Settings {#settings}

{{facts.settings}}

- The task the tool opens with: the one you used last. {#setting.task}
- How {{ui:tasks.split}} divides a block: into subnets of a new prefix length, or into at least a number of subnets.
  {#setting.by}

## Limits {#limits}

{{facts.limits}}

## What stays on your computer {#privacy}

{{facts.history}}

## From the new tab {#new-tab}

{{facts.newTab}}

## Questions and answers {#faq}

### How many usable hosts are in a subnet? {#faq.hosts}

A block of prefix length n has 2^(32 − n) IPv4 addresses, or 2^(128 − n) IPv6 addresses. In {{ui:tasks.explain}},
{{ui:rows.addresses}} gives the number exactly, and {{ui:rows.hostCount}} gives the usable hosts with the rule under it:

- IPv4: {{ui:explain.hostsAllBut4}} A /24 has 256 addresses and 254 usable hosts, a /30 has 4 and 2.
- A /31: {{ui:explain.hostsPointToPoint4}} ([RFC 3021, section 2](https://www.rfc-editor.org/rfc/rfc3021.html#section-2))
- A /32 or a /128: {{ui:explain.hostsOne}}
- IPv6: {{ui:explain.hostsAllBut6}} ([RFC 4291, section 2.6.1](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.6.1))
- A /127: {{ui:explain.hostsPointToPoint6}} ([RFC 6164, section 5](https://www.rfc-editor.org/rfc/rfc6164.html#section-5))

An IPv6 /64 has 2^64 addresses. A block shorter than /64 also shows {{ui:rows.networks64}}: how many /64 networks it
holds.

### What are the network and broadcast addresses? {#faq.broadcast}

The network address is the first address of the block, with every host bit 0; the tool shows it in {{ui:rows.network}}
with the prefix length, and in {{ui:rows.first}}. The broadcast address of an IPv4 block is the last address, with
every host bit 1, also shown in {{ui:rows.last}}. A /31 and a /32 have none. For a /31 the row says
{{ui:explain.noBroadcast31}} For a /32: {{ui:explain.noBroadcast32}} IPv6 has no broadcast address, so an IPv6 block
has no such row.

### How do I turn a CIDR block into a range of addresses, and a range into blocks? {#faq.range}

A block's range is its {{ui:rows.first}} and {{ui:rows.last}} in {{ui:tasks.explain}}; {{ui:rows.hosts}} gives the range
a host may take. The other way, write the range as `a - b` in {{ui:tasks.summarize}}: it gives the fewest CIDR blocks
that cover exactly those addresses. A range typed into {{ui:fields.block}} is answered with
{{ui:messages.rangeNotBlock}} {{ui:fields.summarizeRange}} takes it there. {{ui:tasks.summarize}} also merges a whole
list: blocks, addresses and ranges, one per line or separated by commas; overlapping and adjacent ones become one, and
IPv4 and IPv6 are summarized apart.

### What is a wildcard mask? {#faq.wildcard}

A netmask turned over: zeros for the network bits, ones for the host bits, as Cisco writes it. The wildcard mask of a
/24 (255.255.255.0) is 0.0.0.255. {{ui:tasks.explain}} shows {{ui:rows.wildcard}} for every IPv4 block. In
{{ui:fields.block}} you may give either mask after the address: ones then zeros is read as a netmask, zeros then ones
as a wildcard mask, and a note says which. A mask that is neither, such as 255.0.255.0, is refused as not contiguous.
Two masks read both ways are taken as netmasks, with a note, such as
{{logic:0.0.0.0 is read as a netmask (/0). As a wildcard mask (Cisco) it would mean one address: write /32 for that.}}

### Is an address private or public? {#faq.private}

{{ui:rows.kind}} names the narrowest entry of IANA's address registries that holds the block, such as the
special-purpose ones ([IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry),
[IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry)), with its RFC and whether the registry marks it
globally reachable. 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16 are {{logic:Private-Use}}
([RFC 1918, section 3](https://www.rfc-editor.org/rfc/rfc1918.html#section-3)); 100.64.0.0/10 is
{{logic:Shared Address Space (carrier-grade NAT)}}; fc00::/7 is {{logic:Unique-Local}}. An IPv4 block in no special
range is {{logic:Global unicast}}, and a block that holds special ranges without lying inside one is {{logic:Mixed}}.
The registries are copied into the tool, as read on {{logic:2026-11-22}}: nothing is looked up.

### Why does it say host bits are set? {#faq.host-bits}

`10.0.12.5/22` is an address inside a block, not the block: its host bits are not all 0. The tool clears them, explains
the block `10.0.12.0/22`, and a note under {{ui:fields.block}} says how it read it. The address you typed keeps its own
{{ui:rows.address}} row, and {{ui:rows.binary}} shows its bits. In a list, such lines are read the same way, with one
note for all of them.

### Which formats can I type, and why is 010.0.0.1 refused? {#faq.formats}

{{ui:fields.blockHint}} An IPv6 block takes a prefix length only:
{{logic:An IPv6 block takes a prefix length (/48), not a mask.}} An IPv6 address may be written in any form of
[RFC 4291, section 2.2](https://www.rfc-editor.org/rfc/rfc4291.html#section-2.2), and may carry a zone index after `%`
([RFC 4007, section 11](https://www.rfc-editor.org/rfc/rfc4007.html#section-11)); in brackets the zone is written `%25`
([RFC 6874, section 2](https://www.rfc-editor.org/rfc/rfc6874.html#section-2)). A port after an address
(`192.0.2.1:443`, `[2001:db8::1]:443`) is checked and set aside, with a note.

IPv4 is read as four decimal parts of 0 to 255, nothing else. Older forms that programs read differently are refused,
and the message says what such a program would make of them: a part with a leading zero, which
[`inet_addr`](https://pubs.opengroup.org/onlinepubs/9799919799/functions/inet_addr.html) reads as octal (`010.0.0.1`
can be 10.0.0.1 or 8.0.0.1); a hexadecimal part (`0x0a`); an address of two or three parts, where zeros are filled in
(`10.1` reads as 10.0.0.1); a single number. The message names the column of the mistake (in a list, the line).

### What is the difference between {{ui:tasks.split}} and {{ui:tasks.match}}? {#faq.modes}

{{ui:tasks.split}} cuts the block of {{ui:fields.block}} into equal subnets. By {{ui:fields.byPrefix}}, a /22 split at
/24 gives four /24 subnets. By {{ui:fields.byCount}}, the tool takes the next power of two: three subnets give four, and
the summary line says how many are spare. {{ui:tasks.match}} takes a list of addresses and a list of blocks,
and gives each address the narrowest block that holds it, as a router chooses the longest prefix; {{ui:tables.inBlocks}}
says how many blocks hold it. An IPv4 address matches only IPv4 blocks: `::ffff:10.0.0.1` is an IPv6 address and is
not in 10.0.0.0/8.

### How large a list can it take? {#faq.limits}

{{ui:fields.block}} takes up to {{facts.limits.MAX_FIELD}} characters. A list of {{ui:tasks.match}} or
{{ui:tasks.summarize}} takes up to {{facts.limits.MAX_ENTRIES}} entries and {{facts.limits.MAX_LIST_CHARS}} characters;
above that the tool says {{ui:lists.tooMany max=MAX_ENTRIES}} or {{ui:lists.tooLong max=MAX_LIST_CHARS}} Up to {{facts.limits.LIVE_ENTRIES}} entries are
worked out on every edit; a longer list goes to a background worker, so the page keeps answering. A split of any size
is shown page by page, and up to {{facts.limits.MAX_COPY_ROWS}} subnets can be copied at once.

### Does it work offline? Is anything sent? {#faq.sent}

Yes, it works offline, and nothing is sent: every calculation runs in the browser tab, and the tool's code makes no
network request. {{ui:rows.reverse}} is only written out: {{ui:explain.reverseNote}} With Pro, the history keeps the
blocks and lists you work on in this browser, in clear: a master password does not encrypt it.

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
