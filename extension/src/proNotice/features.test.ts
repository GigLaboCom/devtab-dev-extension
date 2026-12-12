/**
 * The one list of what the edition can leave out and where a page says so (./features.ts): every place has a sentence
 * or is absent from the quiet variant, the popover has words for every feature, each place of the list is drawn by a
 * page, and no page says "part of Pro" — or anything like it — outside the list: a place added with words of its own
 * fails here.
 */
import { PRO_FEATURES, proLine, proMark, proShows } from './features';
import { POPOVER_TEXT } from './popoverText';
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { ProFeatureId } from './features';

const SRC = resolve(__dirname, '..');
const FEATURES = Object.keys(PRO_FEATURES) as ProFeatureId[];

/** The extension's own sources, tests and this seam's directory aside, with their comments taken out. */
const sources = (): ReadonlyArray<{ file: string; code: string }> => {
  const out: Array<{ file: string; code: string }> = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
        out.push({
          file: relative(SRC, path),
          code: readFileSync(path, 'utf-8')
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .replace(/(^|[^:'"`])\/\/.*$/gm, '$1'),
        });
    }
  };
  walk(SRC);
  return out.filter(s => !s.file.startsWith('proNotice/') && !s.file.startsWith('test/'));
};

/** How a page could say that something is Pro's. */
const SAYS_PRO = [/\bpart of Pro\b/i, /\b(only )?in Pro\b/, /\bPro (only|feature|required)\b/i, /\bwith Pro\b/];
/**
 * Where the product speaks about Pro itself, not about a feature a page leaves out: Settings → Plan, the licence's lines
 * (their own words, pro-entitlement §6.7) and the plans.
 */
const SPEAKS_OF_THE_PLAN = new Set(['app/settings/proTexts.ts', 'app/settings/planTexts.ts', 'plans/sample.ts']);

describe('the list of Pro places', () => {
  it('every place: a sentence, or nothing in the quiet variant; what each variant shows is one of its values', () => {
    for (const feature of FEATURES)
      for (const [place, definition] of Object.entries(PRO_FEATURES[feature].places)) {
        const { quietLine, popover } = definition.whenExcluded;
        expect(['line', 'absent']).toContain(quietLine);
        expect(['notice', 'line', 'absent']).toContain(popover);
        if (definition.line !== null) expect(proLine(feature, place as never, 'X').length).toBeGreaterThan(0);
      }
  });

  it('automatic copying: the row and its «Pro» link in the quiet variant (pro-entry), a notice in the popover', () => {
    expect(proShows('quietLine', 'automaticCopying', 'settings-general')).toBe('line');
    expect(proShows('popover', 'automaticCopying', 'settings-general')).toBe('notice');
  });

  it('the sentences of the places are today’s words', () => {
    expect(proLine('history', 'tool-page')).toBe('History is part of Pro: nothing is kept.');
    expect(proLine('history', 'history-section')).toBe(
      'History is part of Pro. Nothing you do in the tools is kept in this version.',
    );
    expect(proLine('history', 'settings-history')).toBe(proLine('history', 'history-section'));
    expect(proLine('editorProfiles', 'settings-editor')).toBe('Profiles are part of Pro.');
    expect(proLine('editorProfiles', 'profile-refusal')).toBe('profiles are part of Pro.');
    expect(proLine('projectEditorSettings', 'indent-indicator')).toBe(
      'Settings from a project’s .editorconfig are part of Pro.',
    );
    expect(proLine('projectEditorSettings', 'settings-in-project')).toBe('A project’s own settings are part of Pro.');
    expect(proLine('openFiles', 'opened-file')).toBe('Editing files opened from your computer is part of Pro.');
    expect(proLine('historyRestore', 'history-panel')).toBe('Restoring a version in one action is part of Pro.');
    expect(proLine('historyLabels', 'history-panel')).toBe('Labels are part of Pro.');
    expect(proLine('historyAcrossRenames', 'history-junction')).toBe(
      'A renamed file’s history in one list is part of Pro.',
    );
    expect(proLine('historyRestore', 'discard-undo')).toBe(
      'Undoing a discard in one action is part of Pro: the copies are in History.',
    );
    expect(proLine('terminalSwitchInPage', 'terminal')).toBe('Allowing the terminal from here is part of Pro.');
    expect(proShows('popover', 'terminalSwitchInPage', 'terminal')).toBe('line');
    expect(proLine('automaticCopying', 'settings-search', 'Copy automatically after generating')).toBe(
      'Copy automatically after generating is part of Pro.',
    );
    expect(proMark()).toBe('Part of Pro');
  });

  it('the popover has a title, what you get, and one sentence that Pro gives it, for every feature, and nothing more', () => {
    expect(Object.keys(POPOVER_TEXT.features).sort()).toEqual([...FEATURES].sort());
    for (const words of Object.values(POPOVER_TEXT.features)) {
      expect(words.title.length).toBeGreaterThan(0);
      expect(words.about).toMatch(/\.$/);
      // pro-page: the sentence says what Pro gives («With Pro, …»), not only that it is Pro's.
      expect(words.sentence).toMatch(/^With Pro, .+\.$/);
    }
  });

  it('no price, no plan’s name, no urgency in the popover’s words', () => {
    const all = JSON.stringify(POPOVER_TEXT);
    expect(all).not.toMatch(
      /[$€£¥]|\d|price|per month|monthly|annual|yearly|\bbuy|upgrade|\bnow\b|today|limited|\bonly\b|free trial/i,
    );
  });

  it('each place of the list is drawn by a page', () => {
    const code = sources();
    for (const feature of FEATURES)
      for (const place of Object.keys(PRO_FEATURES[feature].places)) {
        const users = code.filter(
          s => s.code.includes(`'${place}'`) || s.code.includes(`"${place}"`) || s.code.includes(`\`${place}\``),
        );
        const wired =
          place === 'settings-search' ? users : users.filter(s => new RegExp(`\\b${feature}\\b`).test(s.code));
        expect(
          wired.map(s => s.file),
          `${feature} · ${place}`,
        ).not.toEqual([]);
      }
  });

  it('no page says something is part of Pro outside the list', () => {
    const offenders = sources()
      .filter(s => !SPEAKS_OF_THE_PLAN.has(s.file))
      .flatMap(s => SAYS_PRO.filter(re => re.test(s.code)).map(re => `${s.file}: ${re}`));
    expect(offenders).toEqual([]);
  });
});
