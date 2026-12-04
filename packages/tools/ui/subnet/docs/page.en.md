---
title: Subnet calculator for IPv4 and IPv6
description: 'Work out the network, mask, range and host count of an IPv4 or IPv6 CIDR block, split it, match addresses and summarize lists, offline in a tab.'
draft: true
keywords: [subnet calculator, cidr calculator, ip subnet, netmask calculator, ipv6 subnet, split subnet, summarize cidr]
params:
  keyphrases: [subnet calculator, cidr calculator]
---

# Subnet calculator for IPv4 and IPv6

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

## Related tools {#related}

{{facts.related}}

{{facts.checked}}
