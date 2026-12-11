/**
 * The companion's update in words (./updateLines.ts): one sentence for each state, in the order that decides between
 * them; what a ready version waits for as a list; the notes; the three settings each with the other values' commands.
 */
import { updateNotes, updateSentence, updateSettingLines, waitsWords } from './updateLines';
import { describe, expect, it } from 'vitest';
import type { UpdateStatus } from '@src/projects/companionUpdate';

const base: UpdateStatus = {
  running: '0.1.1',
  mode: 'auto',
  modeFrom: 'default',
  channel: 'stable',
  channelFrom: 'default',
  source: 'auto',
  sourceFrom: 'default',
  takenBack: [],
  restartable: false,
};
const NONE = { sessions: 0, git: 0, confirmation: false, pageActive: false };

describe('the update in words', () => {
  it('one sentence per state, a build that cannot check and an installation that never updates first', () => {
    const ready = { ...base, state: 'ready', version: '0.2.0' };
    expect(updateSentence({ ...ready, unavailable: 'no-keys', never: 'development' })).toBe(
      'This build of the companion does not check for updates: it carries no update key.',
    );
    expect(updateSentence({ ...ready, never: 'development' })).toBe(
      'This companion is a development build: it does not update itself.',
    );
    expect(updateSentence({ ...ready, never: 'something-new' })).toBe(
      'This companion is a development build: it does not update itself.',
    );
    expect(updateSentence(ready)).toBe('0.2.0 is ready and installs now.');
    expect(updateSentence({ ...ready, mode: 'notify' })).toBe('0.2.0 is ready. Restart to update when it suits you.');
    expect(updateSentence({ ...ready, state: 'downloading' })).toBe('Downloading 0.2.0…');
    expect(updateSentence({ ...ready, state: 'installing' })).toBe('Installing 0.2.0…');
    expect(updateSentence({ ...ready, state: 'found' })).toBe('0.2.0 is available.');
    expect(updateSentence({ ...base, failedMs: 0, checkedMs: 0 })).toMatch(
      /^Could not check at .+: the update sources did not answer\.$/,
    );
    expect(updateSentence({ ...base, mode: 'off' })).toBe('Updates are off: the companion checks only when you ask.');
    expect(updateSentence({ ...base, mode: 'off', checkedMs: 0 })).toMatch(/^This is 0\.1\.1, the newest version\./);
    expect(updateSentence(base)).toBe('This is 0.1.1. Not checked for updates yet.');
  });

  it('what a ready version waits for, counted, as one list; the page’s own typing only where the companion waits', () => {
    expect(waitsWords(undefined)).toBe('');
    expect(waitsWords(NONE)).toBe('');
    expect(waitsWords({ ...NONE, sessions: 1 })).toBe('1 terminal session stops running a program');
    expect(waitsWords({ sessions: 3, git: 2, confirmation: true, pageActive: false })).toBe(
      '3 terminal sessions stop running programs, 2 git operations end, and a confirmation is answered',
    );
    expect(updateSentence({ ...base, state: 'ready', version: '0.2.0', waitsFor: { ...NONE, pageActive: true } })).toBe(
      '0.2.0 is ready. It installs when nothing is typed or saved in the page for 10 minutes.',
    );
  });

  it('notes: where the version came from, and each version taken back with why', () => {
    expect(updateNotes({ ...base, version: '0.2.0', versionSource: 'github' })).toEqual(['From GitHub.']);
    expect(
      updateNotes({
        ...base,
        takenBack: [
          { version: '0.2.0', reason: 'swap-failed', atMs: 1 },
          { version: '0.2.1', reason: 'something-new', atMs: 2 },
        ],
      }),
    ).toEqual([
      '0.2.0 was taken back (its files could not be put in place); it is not installed again by itself.',
      '0.2.1 was taken back (it could not be installed); it is not installed again by itself.',
    ]);
  });

  it('the settings: each value in words, where it was set, and the commands of the other values', () => {
    const [mode, channel, source] = updateSettingLines({
      ...base,
      mode: 'off',
      modeFrom: 'config',
      channel: 'beta',
      channelFrom: 'config',
      source: 'github',
      sourceFrom: 'env',
    });
    expect(mode).toMatchObject({ id: 'updateMode', value: 'Checks only when you ask' });
    expect(mode!.commands.map(c => c.command)).toEqual(['devtab update mode auto', 'devtab update mode notify']);
    expect(channel!.commands.map(c => c.command)).toEqual(['devtab update channel stable']);
    expect(source).toMatchObject({
      value: 'GitHub, then the release service',
      note: 'Set by DEVTAB_UPDATE_SOURCE in the companion’s environment.',
    });
    expect(source!.commands.map(c => c.command)).toEqual(['devtab update source auto']);
  });
});
