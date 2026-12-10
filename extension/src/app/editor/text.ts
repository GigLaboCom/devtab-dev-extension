/**
 * Every word of the editor's settings (D39), in one place for the owner's approval: Settings → Editor (with its
 * profiles, Pro), the indent indicator at each editor (with a project's `.editorconfig`, Pro) and the strip of the
 * editor's buttons over each editor (./EditorStrip.tsx). Working texts — minimal and factual, nothing about a price or
 * how to get Pro (D40); the owner writes the final ones (D22). The apostrophe is ’.
 *
 * The words are the catalogue `editor` (src/i18n/locales/<code>/editor.json, English the source); this module names
 * how the messages with parameters are filled (src/i18n/text.ts). The strip's texts are WORKING PLACEHOLDERS — plain
 * words; a greyed button's tooltip says why only where the reason is worth saying.
 */
import { formatList } from '../../i18n/format';
import en from '../../i18n/locales/en/editor.json';
import { defineArea, textOf } from '../../i18n/text';
import type { IndentStyle } from '../../editorSettings/model';
import type { Source } from '../../editorSettings/resolve';
import type { Message } from '../../i18n/text';

const area = defineArea('editor', en, code => import(`../../i18n/locales/${code}/editor.json`));

export const EDITOR_TEXT = textOf(area, {
  generalWith: (m: Message, value: string) => m({ value }),
  resetLanguage: (m: Message, language: string) => m({ language }),
  resetLanguageTitle: (m: Message, hasBuiltIn: boolean) => m.sub(hasBuiltIn ? 'builtIn' : 'row'),
  fieldOf: (m: Message, field: string, language: string) => m({ field, language }),
  notSaved: (m: Message, reason: string) => m({ reason }),

  /** The heading over the values, where there are profiles: whose values they are. */
  profileValues: (m: Message, name: string) => m({ name }),
  profileActive: (m: Message, name: string) => m({ name }),
  profileRename: (m: Message, name: string) => m({ name }),
  profileDuplicate: (m: Message, name: string) => m({ name }),
  profileExport: (m: Message, name: string) => m({ name }),
  profileDelete: (m: Message, name: string) => m({ name }),
  profileNameLabel: (m: Message, name: string) => m({ name }),
  deleteTitle: (m: Message, name: string) => m({ name }),
  created: (m: Message, name: string) => m({ name }),
  imported: (m: Message, name: string) => m({ name }),
  deleted: (m: Message, name: string) => m({ name }),
  exported: (m: Message, file: string) => m({ file }),
  notCreated: (m: Message, reason: string) => m({ reason }),
  notRenamed: (m: Message, reason: string) => m({ reason }),
  notImported: (m: Message, reason: string) => m({ reason }),
  nameTooLong: (m: Message, max: number) => m({ max }),
  nameTaken: (m: Message, name: string) => m({ name }),
  profilesFull: (m: Message, max: number) => m({ max }),
  fileTooLarge: (m: Message, kib: number) => m({ kib }),

  indicator: (m: Message, style: IndentStyle, size: number) => m.sub(style === 'tab' ? 'tab' : 'spaces', { size }),
  indicatorLabel: (m: Message, summary: string, from: string) => m({ summary, from }),
  /** The short word after the value: where it came from (`profile`: the profile in force when it is not Default). */
  sourceWord: (m: Message, source: Source, language: string, profile?: string): string => {
    if (source === 'language') return language;
    if (source === 'general') return profile ?? m.sub('default');
    return m.sub(source);
  },
  /**
   * The sentence in the popup: where the value came from (`profile`: the profile in force when it is not Default;
   * `files`: the `.editorconfig` files that decided).
   */
  sourceSentence: (m: Message, source: Source, language: string, profile?: string, files: readonly string[] = []) => {
    switch (source) {
      case 'project':
        return files.length ? m.sub('projectFiles', { files: formatList(files) }) : m.sub('project');
      case 'language':
        return profile ? m.sub('languageInProfile', { language, profile }) : m.sub('language', { language });
      case 'general':
        return profile ? m.sub('generalProfile', { profile }) : m.sub('general');
      default:
        return m.sub(source);
    }
  },
  projectUnreadable: (m: Message, file: string) => m({ file }),
  projectOverLimits: (m: Message, file: string) => m({ file }),
  projectProfileActive: (m: Message, name: string) => m({ name }),
  popupTitleSide: (m: Message, side: string) => m({ side }),

  stripLabelSide: (m: Message, side: string) => m({ side }),
  stripNotCopied: (m: Message, reason: string) => m({ reason }),

  /** The status bar under an editor (./EditorStatus.tsx). */
  status: {
    position: (m: Message, at: { line: number; column: number }) => m(at),
    positionTitle: (m: Message, at: { line: number; column: number }) => m(at),
    selectedLines: (m: Message, counts: { chars: number; lines: number }) => m(counts),
    withBom: (m: Message, encoding: string) => m({ encoding }),
  },
});
