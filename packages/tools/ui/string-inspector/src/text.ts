/**
 * Every word of the String Inspector: one area, `tool-string-inspector`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic gives data, not phrases: the summary, the warnings and the forms are worded here (the logic's
 * `warningLines` and `summaryText` are the English of the specification). What stays as the standards write it: the
 * names of the characters, the categories and scripts, the markers of the invisible characters, `NFC`/`NFD`/`NFKC`/
 * `NFKD`, `UTF-8` and `UTF-16`. The catalogue's `definition` and `history` groups are the words of the definition
 * (title, summary, the history declaration) for a host that lists the tool in another language; the definition itself
 * stays English data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { FormResult, Summary, Warnings } from '@workspace/tool-logic-string-inspector';

const area = defineArea('tool-string-inspector', en, code => import(`../locales/${code}.json`));

const listed = (m: Message, count: number, list: string) => m({ count, list });

export const WORDS = wordsOf(area, {
  panes: {
    unicode: (m: Message, version: string) => m({ version }),
    tooLarge: (m: Message, max: number) => m({ max }),
    versionLater: (m: Message, version: string) => m({ version }),
    versionOlder: (m: Message, version: string) => m({ version }),
  },
  forms: {
    notChecked: (m: Message, max: number) => m({ max: String(max) }),
    changes: (m: Message, form: string, points: string, bytes: string) => m({ form, points, bytes }),
    leaves: (m: Message, form: string) => m({ form }),
  },
  warnings: {
    invisible: listed,
    bidi: (m: Message, list: string) => m({ list }),
    lookalikes: listed,
    unusual: listed,
    andMore: (m: Message, more: number, shown: string) => m({ count: more, shown }),
  },
  limits: {
    shown: (m: Message, count: number, shown: number) => m({ count, shown }),
  },
  table: {
    looksLike: (m: Message, char: string) => m({ char }),
  },
  restore: {
    opened: (m: Message, label: string) => m({ label }),
  },
  entry: {
    invisible: (m: Message, count: number) => m({ count }),
  },
});

/** The tool's words in one language. */
export type StringInspectorText = ReturnType<typeof WORDS.in>;

/** The value of the summary's Normalization line (the logic's `Summary['normalization']` is its English). */
export const normalizationWords = (TEXT: StringInspectorText, value: Summary['normalization']): string => {
  switch (value) {
    case 'NFC and NFD':
      return TEXT.summary.nfcAndNfd;
    case 'Neither':
      return TEXT.summary.neither;
    case 'Not checked':
      return TEXT.summary.notChecked;
    default:
      return value;
  }
};

/** The Unicode version the engine knows: `17.0 or later`, `16.0`, `older than 14.0` (the logic's English). */
export const unicodeWords = (TEXT: StringInspectorText, english: string): string => {
  const later = / or later$/.exec(english);
  if (later) return TEXT.panes.versionLater(english.slice(0, later.index));
  const older = /^older than (.+)$/.exec(english);
  return older ? TEXT.panes.versionOlder(older[1]!) : english;
};

/** One value of the summary: a count in the language's digits, or the normalization in words. */
export const summaryWords = (
  TEXT: StringInspectorText,
  format: (n: number) => string,
  summary: Summary,
  key: keyof Summary,
): string => {
  const v = summary[key];
  return typeof v === 'number' ? format(v) : normalizationWords(TEXT, v);
};

/** The summary's lines in the order of the specification (§5.1): the key of the data and of the label. */
export const SUMMARY_KEYS = {
  graphemes: 'graphemes',
  codePoints: 'codePoints',
  utf16Units: 'utf16Units',
  utf8Bytes: 'utf8Bytes',
  utf16Bytes: 'utf16Bytes',
  words: 'words',
  lines: 'lines',
  normalization: 'normalization',
} as const satisfies Record<keyof Summary, string>;

/** The summary as Copy summary takes it: `Label: value`, a line each, in the tool's language. */
export const summaryLines = (TEXT: StringInspectorText, format: (n: number) => string, summary: Summary): string =>
  (Object.keys(SUMMARY_KEYS) as Array<keyof typeof SUMMARY_KEYS>)
    .map(key => `${TEXT.summary[SUMMARY_KEYS[key]]}: ${summaryWords(TEXT, format, summary, key)}`)
    .join('\n');

/** The header of the table: the columns of the specification (§5.6), in the tool's language. */
export const tableColumns = (TEXT: StringInspectorText): string[] => [
  TEXT.table.index,
  TEXT.table.char,
  TEXT.table.codePoint,
  TEXT.table.name,
  TEXT.table.category,
  TEXT.table.script,
  'UTF-8',
  'UTF-16',
  TEXT.table.escape,
];

/** What the normalisation forms would change, in one sentence. */
export const formsWords = (
  TEXT: StringInspectorText,
  forms: readonly FormResult[] | null,
  maxMarkRun: number,
): string =>
  forms === null
    ? TEXT.forms.notChecked(maxMarkRun)
    : `${forms
        .map(f =>
          f.changes
            ? TEXT.forms.changes(f.form, TEXT.forms.codePoints(f.codePoints), TEXT.forms.utf8Bytes(f.utf8Bytes))
            : TEXT.forms.leaves(f.form),
        )
        .join(TEXT.forms.separator)}.`;

/** A list of at most `max` items, then how many kinds more. */
export const listWords = (TEXT: StringInspectorText, items: string[], max: number): string => {
  const shown = items.slice(0, max).join(', ');
  const more = items.length - max;
  return more > 0 ? TEXT.warnings.andMore(more, shown) : shown;
};

export const MAX_KINDS = 5;

/** `ZWSP ×3`: a marker and how many times. */
export const countedMarker = (format: (n: number) => string, marker: string, count: number): string =>
  count > 1 ? `${marker} \u{D7}${format(count)}` : marker;

/** The warnings, worded in the order of the specification (§5.5); the mixed scripts' line is only its head. */
export const warningWords = (
  TEXT: StringInspectorText,
  format: (n: number) => string,
  w: Warnings,
  codePointLabel: (cp: number) => string,
): { key: string; text: string }[] => {
  const out: { key: string; text: string }[] = [];
  const invisible = w.invisible.reduce((n, x) => n + x.count, 0);
  if (invisible > 0)
    out.push({
      key: 'invisible',
      text: TEXT.warnings.invisible(
        invisible,
        listWords(
          TEXT,
          w.invisible.map(x => countedMarker(format, x.marker, x.count)),
          MAX_KINDS,
        ),
      ),
    });
  if (w.bidi.length > 0) out.push({ key: 'bidi', text: TEXT.warnings.bidi(w.bidi.join(', ')) });
  // The words quoted in this line are drawn by the page, isolated; here is its head.
  if (w.mixedScripts.length > 0) out.push({ key: 'mixed', text: TEXT.warnings.mixed(w.mixedScripts.length) });
  const lookalikes = w.lookalikes.reduce((n, x) => n + x.count, 0);
  if (lookalikes > 0)
    out.push({
      key: 'lookalikes',
      text: TEXT.warnings.lookalikes(
        lookalikes,
        listWords(
          TEXT,
          w.lookalikes.map(x => `${x.char} \u{2192} ${x.ascii}`),
          MAX_KINDS,
        ),
      ),
    });
  if (w.loneSurrogates > 0) out.push({ key: 'lone', text: TEXT.warnings.loneSurrogates(w.loneSurrogates) });
  const unusual = w.privateOrUnassigned.reduce((n, x) => n + x.count, 0);
  if (unusual > 0)
    out.push({
      key: 'unusual',
      text: TEXT.warnings.unusual(
        unusual,
        listWords(
          TEXT,
          w.privateOrUnassigned.map(x => codePointLabel(x.codePoint)),
          MAX_KINDS,
        ),
      ),
    });
  return out;
};
