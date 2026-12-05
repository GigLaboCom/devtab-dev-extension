/**
 * Every word of «History» (D17): the page and its filters, list, restore and status line, a tool's own history line
 * (./ToolHistoryPanel.tsx), the master password (./MasterPassword.tsx, ./passwordStrength.ts) and how sizes are
 * written (./format.ts). The words are the catalogue `history` (src/i18n/locales/<code>/history.json, English the
 * source); this module names how the messages with parameters are filled (src/i18n/text.ts). A count inside a sentence
 * is its plural form (`entries`, `files`, `encryptedEntries`) filled in; a size or a time comes already written
 * (./format.ts). The tools' names and their kinds come from the tool catalogue, never from here.
 */
import en from '../../i18n/locales/en/history.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const area = defineArea('history', en, code => import(`../../i18n/locales/${code}/history.json`));

const entries = (m: Message, count: number): string => m.at('entries', { count });

export const HISTORY_TEXT = textOf(area, {
  /** `size`: the number already written (./format.ts `formatBytes`). */
  size: (m: Message, unit: 'B' | 'KiB' | 'MiB' | 'GiB', size: string) => m.sub(unit, { size }),
  deleted: (m: Message, records: number, size: string) => m({ entries: entries(m, records), size }),
  exported: (m: Message, records: number, size: string) => m({ entries: entries(m, records), size }),
  count: (m: Message, records: number, size: string, filtered: boolean) =>
    m.sub(filtered ? 'filtered' : 'all', { entries: entries(m, records), size }),
  confirmDelete: (m: Message, what: string, records: number, size: string, blobs: number) =>
    blobs
      ? m.sub('withFiles', { what, entries: entries(m, records), size, files: m.at('files', { count: blobs }) })
      : m.sub('plain', { what, entries: entries(m, records), size }),
  list: {
    unknownTool: (m: Message, owner: string) => m({ owner }),
    openIn: (m: Message, tool: string) => m({ tool }),
    deleteEntry: (m: Message, time: string) => m({ time }),
  },
  tool: {
    label: (m: Message, tool: string) => m({ tool }),
  },
  vault: {
    removed: (m: Message, records: number) => m({ entries: m.at('encryptedEntries', { count: records }) }),
    hint: (m: Message, minutes: number) => m({ minutes }),
    minutes: (m: Message, minutes: number) => m({ minutes }),
    strength: (m: Message, bits: number) => m({ bits }),
    tooShort: (m: Message, min: number) => m({ min }),
    removeQuestion: (m: Message, records: number, size: string) =>
      m({ entries: m.at('encryptedEntries', { count: records }), size }),
  },
  restore: {
    problem: {
      newer: (m: Message, product: string, version: string) => m({ product, version }),
      damaged: (m: Message, detail: string) => m({ detail }),
    },
    restored: (m: Message, records: number) => m({ entries: entries(m, records) }),
    summary: (m: Message, records: number, blobs: number, size: string, producer: string, date: string) =>
      m({ entries: entries(m, records), files: m.at('files', { count: blobs }), size, producer, date }),
  },
});
