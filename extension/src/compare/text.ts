/**
 * Every word of «Compare code»: the page (app/sections/ComparePage.tsx), its toolbar (./actions.ts), what its seams say
 * when a file or the clipboard cannot be used (./files.ts, ./textSource.ts, ./sideSaver.ts, ./clipboard.ts) and the
 * names of the sides (./state.ts). The words are the catalogue `compare` (src/i18n/locales/<code>/compare.json, English
 * the source); this module names how the messages with parameters are filled (src/i18n/text.ts). The programming
 * languages' names are proper names and stay in ./languages.ts; "Plain text" is a word and lives here.
 */
import en from '../i18n/locales/en/compare.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';
import type { Side } from './state';

const area = defineArea('compare', en, code => import(`../i18n/locales/${code}/compare.json`));

export const COMPARE_TEXT = textOf(area, {
  sideGroup: (m: Message, side: Side) => m.sub(side),
  sideWord: (m: Message, side: Side) => m.sub(side),
  actionOnSide: (m: Message, action: string, side: string) => m({ action, side }),
  saved: (m: Message, how: 'file' | 'download', file: string, side: string) => m.sub(how, { file, side }),
  openProblems: (m: Message, problems: string) => m({ problems }),
  copied: (m: Message, lines: number, side: string) => m({ count: lines, side }),
  clipboard: {
    unreadable: (m: Message, error: string) => m({ error }),
  },
  fileNotOpened: (m: Message, error: string) => m({ error }),
  saver: {
    notAllowed: (m: Message, file: string) => m({ file }),
    notWritten: (m: Message, file: string, error: string) => m({ file, error }),
    notSaved: (m: Message, error: string) => m({ error }),
  },
  files: {
    /** `size`: the number already written with its one decimal. */
    kilobytes: (m: Message, size: string) => m({ size }),
    megabytes: (m: Message, size: string) => m({ size }),
    problem: (m: Message, name: string, problem: string) => m({ name, problem }),
    tooLarge: (m: Message, name: string, size: string, limit: string) => m({ name, size, limit }),
    unreadable: (m: Message, name: string, error: string) => m({ name, error }),
    folder: (m: Message, name: string) => m({ name }),
    neither: (m: Message, name: string) => (name ? m.sub('named', { name }) : m.sub('unnamed')),
  },
  confirmLoss: (m: Message, side: string | null) => (side === null ? m.sub('both') : m.sub('side', { side })),
  arrived: {
    pair: (m: Message, original: string, changed: string) => m({ original, changed }),
    pairProject: (m: Message, original: string, changed: string, side: string) => m({ original, changed, side }),
    pairOpened: (m: Message, original: string, changed: string, side: string) => m({ original, changed, side }),
    single: (m: Message, name: string, side: string) => m({ name, side }),
  },
  editing: (m: Message, editable: boolean, side: string) => m.sub(editable ? 'on' : 'off', { side }),
  nothingOpened: (m: Message, problems: string) => m({ problems }),
  editorFailed: (m: Message, notice: string) => m({ notice }),
  countsTitle: (m: Message, changes: number, added: number, removed: number) => m({ changes, added, removed }),
  badge: {
    openedFileTitle: (m: Message, path: string) => m({ path }),
    projectTitle: (m: Message, path: string) => m({ path }),
  },
  drop: {
    label: (m: Message, side: string) => m({ side }),
  },
});
