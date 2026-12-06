/**
 * Every word of the Subnet Calculator: one area, `tool-subnet`, its catalogues in ../locales/<code>.json — English,
 * the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool is shown
 * in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into the
 * context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The page words what it can from data: the names of the rows, the rules of the hosts and of the binary row, the
 * refusals of a split (from the block and what was asked), the status lines of Match and Summarize, the frames of a
 * list's messages, the labels of the history. What stays as the logic writes it: the diagnoses of a text that is not a
 * block or an address (`TextError.message`, the notes of a block), and in Explain the kind of a block (the names of the
 * IANA registries) and the counts' power-of-two and short-scale words. A count is formatted by `Intl`, so a number
 * beyond 2^53 loses none of its digits (a template takes it as a string).
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { Block } from '@workspace/tool-logic-subnet';

const area = defineArea('tool-subnet', en, code => import(`../locales/${code}.json`));

/** A plural over a count that may exceed 2^53: its category from the number, its digits from the string. */
const many = (m: Message, count: number, n: string) => m({ count, n });
const text = (m: Message, text: string) => m({ text });

export const WORDS = wordsOf(
  area,
  {
    messages: {
      columnAt: (m: Message, column: number, message: string) => m({ column: String(column), message }),
      matchFailed: (m: Message, reason: string) => m({ reason }),
      summarizeFailed: (m: Message, reason: string) => m({ reason }),
      copyLimit: (m: Message, max: string, total: string) => m({ max, total }),
    },
    split: {
      askPrefix: (m: Message, from: number, to: number) => m({ from: String(from), to: String(to) }),
      askCount: (m: Message, max: string) => m({ max }),
      prefixTooLong: (m: Message, family: number, bits: number, value: string) =>
        m({ family: String(family), bits: String(bits), value }),
      prefixTooShort: (m: Message, prefix: number, block: number, bits: number) =>
        m({ prefix: String(prefix), block: String(block), bits: String(bits) }),
      countTooBig: (m: Message, sizeCount: number, prefix: number, size: string, subnets: string) =>
        m({ count: sizeCount, prefix: String(prefix), size, subnets }),
      subnets: many,
      addresses: many,
      usableHosts: many,
      line: (m: Message, subnets: string, prefix: number, addresses: string, hosts: string) =>
        m({ subnets, prefix: String(prefix), addresses, hosts }),
      asked: (m: Message, asked: string, prefix: number, subnets: string, addresses: string) =>
        m({ asked, prefix: String(prefix), subnets, addresses }),
      askedExact: text,
      askedSpare: (m: Message, text: string, spare: string) => m({ text, spare }),
    },
    match: {
      some: (m: Message, inside: number, total: number) => m({ count: total, inside, total }),
    },
    summarize: {
      entries: many,
      blocks: many,
      addresses: many,
      bothFamilies: (m: Message, v4: string, v6: string) => m({ v4, v6 }),
      status: (m: Message, entries: string, blocks: string, addresses: string) => m({ entries, blocks, addresses }),
      skipped: many,
    },
    lists: {
      error: (m: Message, line: number, message: string) => m({ line: String(line), message }),
      tooLong: (m: Message, max: number) => m({ max }),
      tooMany: (m: Message, max: number) => m({ max }),
      errorMore: (m: Message, line: number, message: string, count: number) =>
        m({ line: String(line), message, count }),
      note: (m: Message, line: number, text: string) => m({ line: String(line), text }),
      noteMore: (m: Message, line: number, text: string, count: number) => m({ line: String(line), text, count }),
      hostBits: (m: Message, block: string) => m({ block }),
    },
    pager: {
      range: (m: Message, noun: string, from: string, to: string, total: string) => m({ noun, from, to, total }),
    },
    explain: {
      allHost: (m: Message, bits: number) => m({ bits: String(bits) }),
      allNetwork: (m: Message, bits: number) => m({ bits: String(bits) }),
      split: (m: Message, prefix: number, host: number) => m({ prefix: String(prefix), host: String(host) }),
    },
    restore: {
      opened: (m: Message, label: string) => m({ label }),
    },
    entry: {
      split: (m: Message, network: string, prefix: number, subnets: string) =>
        m({ network, prefix: String(prefix), subnets }),
      match: (m: Message, addresses: string, blocks: string, inside: string) => m({ addresses, blocks, inside }),
      summarize: (m: Message, entries: string, blocks: string) => m({ entries, blocks }),
      addresses: many,
      blocks: many,
      entries: many,
      subnets: many,
    },
  },
  {
    // Samples of what to write: addresses, never translated.
    placeholderCount: '4',
    placeholderAddresses: '10.0.12.77\n192.168.1.10\n2001:db8::1',
    placeholderBlocks: '10.0.0.0/8\n10.0.12.0/22\n192.168.0.10 - 192.168.0.20',
    placeholderList: '10.0.0.0/24\n10.0.1.0/24\n192.168.0.5 - 192.168.0.20',
  },
);

/** The tool's words in one language. */
export type SubnetText = ReturnType<typeof WORDS.in>;

/** A number in the language, with every digit (a bigint is not rounded). */
export const numberIn = (locale: string, n: bigint | number): string => new Intl.NumberFormat(locale).format(n);

/** A plural message over a bigint count: `plural(TEXT.split.subnets, locale, 4n)` → "4 subnets". */
export const plural = (words: (count: number, n: string) => string, locale: string, n: bigint | number): string =>
  words(Number(n), numberIn(locale, n));

/** The name of a row of Explain by its id (the logic's `row.id`). */
const ROW_KEYS = {
  network: 'network',
  netmask: 'netmask',
  wildcard: 'wildcard',
  prefix: 'prefix',
  first: 'first',
  last: 'last',
  broadcast: 'broadcast',
  hosts: 'hosts',
  'host-count': 'hostCount',
  addresses: 'addresses',
  networks64: 'networks64',
  address: 'address',
  zone: 'zone',
  binary: 'binary',
  canonical: 'canonical',
  expanded: 'expanded',
  integer: 'integer',
  hex: 'hex',
  reverse: 'reverse',
  embedded: 'embedded',
  kind: 'kind',
} as const;

export type RowId = keyof typeof ROW_KEYS;

const isRow = (id: string): id is RowId => id in ROW_KEYS;

/** A row's label and the label of its copy button; an id this page does not know keeps the logic's English. */
export const rowWords = (TEXT: SubnetText, id: string, english: string): { label: string; copy: string } =>
  isRow(id) ? { label: TEXT.rows[ROW_KEYS[id]], copy: TEXT.rowCopy[ROW_KEYS[id]] } : { label: english, copy: english };

/** The rule of the usable hosts of a block (the logic's `usableHosts(...).rule` is its English). */
export const hostRuleWords = (TEXT: SubnetText, block: Block, bits: number): string => {
  if (block.prefix === bits) return TEXT.explain.hostsOne;
  if (block.prefix === bits - 1)
    return block.family === 4 ? TEXT.explain.hostsPointToPoint4 : TEXT.explain.hostsPointToPoint6;
  return block.family === 4 ? TEXT.explain.hostsAllBut4 : TEXT.explain.hostsAllBut6;
};

/** What the binary row says under its bits: how many are the network, how many the host. */
export const binaryWords = (TEXT: SubnetText, prefix: number, bits: number): string =>
  prefix === 0
    ? TEXT.explain.allHost(bits)
    : prefix === bits
      ? TEXT.explain.allNetwork(bits)
      : TEXT.explain.split(prefix, bits - prefix);
