import { definition } from './definition';
import PasswordTool from './PasswordTool';
import { readPayload } from './payload';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DEFAULT_SYMBOLS, LOOK_ALIKE } from '@workspace/tool-logic-password';
import { AUTO_COPY, AUTO_COPY_REFUSED, fixedLocale, memoryHost, memoryToolSettings } from '@workspace/tools-host';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PasswordPayload } from './history';
import type {
  HistoryDraft,
  OpenedEntry,
  RecordingStatus,
  RecordOutcome,
  ToolHistory,
  ToolHost,
} from '@workspace/tools-host';

afterEach(cleanup);

const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
beforeEach(() => {
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

const STRENGTH_DEFAULT = '130 bits of entropy (20 characters from a set of 94, at least one of each chosen set)';
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const output = (n?: number) =>
  screen.getByLabelText(n === undefined ? 'Generated password' : `Generated password ${n}`);
const password = (n?: number) => output(n).textContent ?? '';
const strengthText = () => document.querySelector('[data-strength]')?.textContent ?? null;
const hint = () => document.querySelector('[data-hint]')?.textContent ?? '';
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const settle = () => act(async () => undefined);
const payloadOf = (draft: HistoryDraft) => draft.payload as unknown as PasswordPayload;

/** A host whose history records every call, with a status the test sets — the factory's sealing is not this tool's. */
const spyHost = (initial: Partial<RecordingStatus> = {}) => {
  const status: RecordingStatus = { gate: 'on', secrets: 'unlocked', declared: true, ...initial };
  const changes: HistoryDraft[] = [];
  const commits: HistoryDraft[] = [];
  const opened = new Map<string, OpenedEntry>();
  const history: ToolHistory = {
    owner: 'password',
    status: () => status,
    subscribe: () => () => undefined,
    session: () => ({
      session: undefined,
      change: draft => void changes.push(draft),
      commit: draft => {
        commits.push(draft);
        return Promise.resolve<RecordOutcome>({ recorded: true, id: String(commits.length) });
      },
      flush: () => Promise.resolve(),
      end: () => Promise.resolve(),
    }),
    list: () => Promise.resolve({ entries: [] }),
    open: id => Promise.resolve(opened.get(id) ?? { ok: false, reason: 'missing' }),
  };
  const host: ToolHost = { history: { forOwner: () => history } };
  return { host, changes, commits, opened };
};

describe('the Password Generator’s definition', () => {
  it('describes the tool, has no detect (§7), declares one secret kind and loads its component', async () => {
    expect(definition).toMatchObject({ id: 'password', title: 'Password Generator', order: 7 });
    expect(definition.summary).not.toMatch(/Nothing is stored/);
    // No `./detect` module (§7): the package exports the definition only, nothing recognises pasted text as its input.
    expect(existsSync(join(dirname(fileURLToPath(import.meta.url)), 'detect.ts'))).toBe(false);
    expect(definition.history?.kinds).toEqual([{ id: 'generated', title: 'Generated', secret: true }]);
    expect((await definition.load()).default).toBe(PasswordTool);
  });
});

describe('the Password Generator, rendered with no host (§2, §8)', () => {
  it('scenario 1: opens with a password of 20 characters of all four sets, its strength, and copies it', async () => {
    render(<PasswordTool />);
    const p = password();
    expect(p).toHaveLength(20);
    expect(/[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p)).toBe(true);
    expect(output().tagName).toBe('OUTPUT');
    expect(strengthText()).toBe(STRENGTH_DEFAULT);
    expect(
      screen.getByText(
        'Entropy of these settings, not of a single password: someone who knows the settings needs up to 2^130 guesses.',
      ),
    ).toBeTruthy();
    fireEvent.click(button('Copy'));
    await settle();
    expect(writeText).toHaveBeenCalledWith(p);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
  });

  it('scenario 2: Symbols "-_!@" — a new password at once, 120 bits', () => {
    render(<PasswordTool />);
    const before = password();
    type('Symbols to use', '-_!@');
    const p = password();
    expect(p).not.toBe(before);
    expect(p).toMatch(/^[A-Za-z0-9\-_!@]{20}$/);
    expect(strengthText()).toBe(
      '120 bits of entropy (20 characters from a set of 66, at least one of each chosen set)',
    );
    fireEvent.click(button('Reset'));
    expect((screen.getByLabelText('Symbols to use') as HTMLInputElement).value).toBe(DEFAULT_SYMBOLS);
    expect(strengthText()).toBe(STRENGTH_DEFAULT);
  });

  it('scenario 3: Avoid look-alike characters — none of 0 O 1 I l |, 128 bits', () => {
    render(<PasswordTool />);
    fireEvent.click(screen.getByLabelText('Avoid look-alike characters (0 O 1 I l |)'));
    expect([...password()].some(c => LOOK_ALIKE.includes(c))).toBe(false);
    expect(strengthText()).toMatch(/^128 bits of entropy \(20 characters from a set of 88, /);
  });

  it('scenario 4: Words — six words through "-", then capitalized with spaces', async () => {
    render(<PasswordTool />);
    fireEvent.click(screen.getByRole('radio', { name: 'Words' }));
    await waitFor(() => expect(strengthText()).toBe('77 bits of entropy (6 words from a list of 7,776)'));
    expect(screen.getByText('Word list: EFF Large Wordlist (CC BY).')).toBeTruthy();
    expect(password()).toMatch(/^[a-z]+(-[a-z]+){5,9}$/);
    fireEvent.click(screen.getByLabelText('Capitalize words'));
    fireEvent.keyDown(screen.getByLabelText('Separator'), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('option', { name: 'Space' }));
    await waitFor(() => expect(password()).toMatch(/^[A-Z][a-z-]+( [A-Z][a-z-]+){5}$/));
    expect(strengthText()).toBe('77 bits of entropy (6 words from a list of 7,776)');
    // Back to characters: the character options and a 20-character password again.
    fireEvent.click(screen.getByRole('radio', { name: 'Random characters' }));
    expect(password()).toHaveLength(20);
  });

  it('scenario 5: a PIN — Digits only, length 6, 19 bits; the last chosen set cannot be turned off', () => {
    render(<PasswordTool />);
    for (const name of ['Uppercase (A–Z)', 'Lowercase (a–z)', 'Symbols']) fireEvent.click(screen.getByLabelText(name));
    type('Length', '6');
    expect(password()).toMatch(/^\d{6}$/);
    expect(strengthText()).toBe('19 bits of entropy (6 characters from a set of 10)');
    expect((screen.getByLabelText('Digits (0–9)') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByLabelText('Symbols to use') as HTMLInputElement).disabled).toBe(true);
  });

  it('scenario 6: How many 5 — five passwords, each with its copy button, and Copy all', async () => {
    render(<PasswordTool />);
    type('How many', '5');
    const values = [1, 2, 3, 4, 5].map(password);
    expect(values.every(v => v.length === 20)).toBe(true);
    expect(new Set(values).size).toBe(5);
    fireEvent.click(button('Copy password 3'));
    await settle();
    expect(writeText).toHaveBeenLastCalledWith(values[2]);
    fireEvent.click(button('Copy all'));
    await settle();
    expect(writeText).toHaveBeenLastCalledWith(values.join('\n'));
    expect(screen.getByText('5 new passwords generated')).toBeTruthy();
  });

  it('scenario 7: Length 200 — the message under the field, no password, Generate and Copy off', () => {
    render(<PasswordTool />);
    type('Length', '200');
    const message = screen.getByText('Length must be a whole number from 4 to 128.');
    expect(screen.getByLabelText('Length').getAttribute('aria-describedby')).toBe(message.id);
    expect(screen.getByLabelText('Length').getAttribute('aria-invalid')).toBe('true');
    expect(password()).toBe('');
    expect(strengthText()).toBeNull();
    expect(button('Generate').disabled).toBe(true);
    expect(button('Copy').disabled).toBe(true);
    type('Length', '20');
    expect(password()).toHaveLength(20);
    expect(button('Generate').disabled).toBe(false);
  });

  it('§6: every invalid field at once, each message under its field', () => {
    render(<PasswordTool />);
    type('Length', '');
    type('How many', '21');
    type('Symbols to use', 'é!');
    expect(screen.getByText('Length must be a whole number from 4 to 128.')).toBeTruthy();
    expect(screen.getByText('How many must be a whole number from 1 to 20.')).toBeTruthy();
    expect(screen.getByText('Only ASCII punctuation can be used here. Remove "é".')).toBeTruthy();
    expect(screen.getByLabelText('Symbols to use').getAttribute('aria-describedby')).toBe('password-symbols-error');
    expect(button('Generate').disabled).toBe(true);
    expect(button('Copy all').disabled).toBe(true);
  });

  it('§6: the Symbols field — empty, a space, look-alikes only', () => {
    render(<PasswordTool />);
    type('Symbols to use', '');
    expect(screen.getByText('Add at least one symbol or turn Symbols off.')).toBeTruthy();
    type('Symbols to use', ' ');
    expect(screen.getByText('Only ASCII punctuation can be used here. Remove " ".')).toBeTruthy();
    type('Symbols to use', '|');
    fireEvent.click(screen.getByLabelText('Avoid look-alike characters (0 O 1 I l |)'));
    expect(
      screen.getByText('All symbols are excluded as look-alikes. Add others or turn Avoid look-alike characters off.'),
    ).toBeTruthy();
    type('Symbols to use', '!!!@');
    expect(password()).toMatch(/^[A-Za-z0-9!@]{20}$/);
  });

  it('§6: Words 2 and the word options', async () => {
    render(<PasswordTool />);
    fireEvent.click(screen.getByRole('radio', { name: 'Words' }));
    await waitFor(() => expect(strengthText()).not.toBeNull());
    type('Words', '2');
    expect(screen.getByText('Words must be a whole number from 3 to 20.')).toBeTruthy();
    expect(password()).toBe('');
    type('Words', '4');
    expect(strengthText()).toBe('51 bits of entropy (4 words from a list of 7,776)');
  });

  it('Generate makes a new set with the same settings and says so without the password', () => {
    render(<PasswordTool />);
    const first = password();
    fireEvent.click(button('Generate'));
    const second = password();
    expect(second).not.toBe(first);
    expect(second).toHaveLength(20);
    const live = document.querySelector('[aria-live="polite"]');
    expect(live?.textContent).toBe('New password generated');
    expect(live?.textContent).not.toContain(second);
  });

  it('says the passwords are not kept without a master password (D17)', () => {
    render(<PasswordTool />);
    expect(hint()).toBe(
      "Passwords are made in this tab with the browser's cryptographic random generator. They are not sent anywhere. Generated passwords are not kept (no master password). Copied passwords stay in the clipboard until you copy something else.",
    );
  });
});

describe('the Password Generator’s history (D17)', () => {
  it('with no master password a Generate records nothing (the in-memory host)', async () => {
    const host = memoryHost();
    render(<PasswordTool host={host} />);
    fireEvent.click(button('Generate'));
    fireEvent.click(button('Copy'));
    await settle();
    const history = host.history.forOwner('password', definition.history!);
    expect(history.status().secrets).toBe('no-password');
    expect((await history.list()).entries).toEqual([]);
  });

  it('records nothing on opening; a change of settings is a change, Generate and Copy are commits', async () => {
    const { host, changes, commits } = spyHost();
    render(<PasswordTool host={host} />);
    expect(changes).toHaveLength(0);
    expect(commits).toHaveLength(0);

    type('Length', '12');
    expect(changes).toHaveLength(1);
    const changed = payloadOf(changes[0]!);
    expect(changes[0]).toMatchObject({ kind: 'generated', label: 'Password · 12 characters · 78 bits' });
    expect(changed.settings).toMatchObject({ mode: 'chars', count: 1, chars: { length: 12 } });
    expect(changed.values).toEqual([password()]);

    type('Length', '200');
    expect(changes).toHaveLength(1); // an invalid setting shows no password and records nothing

    type('Length', '16');
    fireEvent.click(button('Generate'));
    expect(commits).toHaveLength(1);
    expect(payloadOf(commits[0]!).values).toEqual([password()]);
    expect(commits[0]!.label).not.toContain(password());

    fireEvent.click(button('Copy'));
    await settle();
    expect(commits).toHaveLength(2);
    expect(commits[1]!.payload).toEqual(commits[0]!.payload);
  });

  it('says what the history does with the passwords now', () => {
    const kept = spyHost({ secrets: 'unlocked' });
    const { unmount } = render(<PasswordTool host={kept.host} />);
    expect(hint()).toContain('Generated passwords are kept encrypted in this browser.');
    unmount();
    render(<PasswordTool host={spyHost({ secrets: 'locked' }).host} />);
    expect(hint()).toContain('Generated passwords are not kept while the history is locked.');
    cleanup();
    render(<PasswordTool host={spyHost({ gate: 'off' }).host} />);
    expect(hint()).toContain('Generated passwords are not kept (history is off).');
  });

  it('opens an entry back: its settings and its passwords as they were, recording nothing', async () => {
    const { host, opened, changes, commits } = spyHost();
    const payload: PasswordPayload = {
      settings: { mode: 'words', count: 2, words: { words: 4, separator: '.', capitalize: true } },
      values: ['Abacus.Zoom.Yo-yo.Woven', 'Turtle.Retool.Spelling.Manliness'],
    };
    opened.set('e1', {
      ok: true,
      entry: {
        id: 'e1',
        owner: 'password',
        kind: 'generated',
        session: 's',
        time: 0,
        schema: 1,
        encrypted: true,
        bytes: 1,
      },
      label: '2 passphrases · 4 words · 51 bits',
      payload: payload as unknown as HistoryDraft['payload'],
      blobs: {},
    });
    render(<PasswordTool host={host} restore={{ id: 'e1' }} />);
    expect(await screen.findByText('Opened from History: 2 passphrases · 4 words · 51 bits.')).toBeTruthy();
    expect(password(1)).toBe('Abacus.Zoom.Yo-yo.Woven');
    expect(password(2)).toBe('Turtle.Retool.Spelling.Manliness');
    expect((screen.getByLabelText('Words') as HTMLInputElement).value).toBe('4');
    expect((screen.getByLabelText('How many') as HTMLInputElement).value).toBe('2');
    expect(screen.getByLabelText('Capitalize words').getAttribute('data-state')).toBe('checked');
    expect(strengthText()).toBe('51 bits of entropy (4 words from a list of 7,776)');
    expect(changes).toHaveLength(0);
    expect(commits).toHaveLength(0);
  });

  it('an encrypted entry while the history is locked: says so', async () => {
    const { host, opened } = spyHost({ secrets: 'locked' });
    opened.set('e2', { ok: false, reason: 'locked' });
    render(<PasswordTool host={host} restore={{ id: 'e2' }} />);
    expect(await screen.findByText('This entry is encrypted: unlock the history to open it.')).toBeTruthy();
    expect(password()).toHaveLength(20);
  });

  it('an entry that is not this tool’s payload: could not be opened', async () => {
    const { host, opened } = spyHost();
    opened.set('e3', {
      ok: true,
      entry: {
        id: 'e3',
        owner: 'password',
        kind: 'generated',
        session: 's',
        time: 0,
        schema: 1,
        encrypted: true,
        bytes: 1,
      },
      payload: { settings: { mode: 'chars' }, values: 'x' },
      blobs: {},
    });
    render(<PasswordTool host={host} restore={{ id: 'e3' }} />);
    expect(await screen.findByText('This entry could not be opened.')).toBeTruthy();
  });

  it('reads back only a payload of schema 1', () => {
    expect(readPayload(null)).toBeNull();
    expect(
      readPayload({ settings: { mode: 'words', count: 1, words: { words: 6, separator: '+' } }, values: [] }),
    ).toBeNull();
    expect(
      readPayload({
        settings: {
          mode: 'chars',
          count: 1,
          chars: { length: 8, symbols: '!', sets: { upper: true, lower: true, digits: true, symbols: true } },
        },
        values: ['a'],
      }),
    ).toEqual({
      settings: {
        mode: 'chars',
        count: 1,
        chars: {
          length: 8,
          symbols: '!',
          sets: { upper: true, lower: true, digits: true, symbols: true },
          avoidLookAlike: false,
        },
      },
      values: ['a'],
    });
  });
});

/** The spy host with "Copy automatically after generating" switched on for this tool (or not). */
const autoCopyHost = async (on: boolean) => {
  const spy = spyHost();
  const settings = memoryToolSettings();
  await settings.setForAll(['password', 'uuid'], { [AUTO_COPY]: on });
  return { ...spy, host: { ...spy.host, settings } satisfies ToolHost, settings };
};
const live = () => document.querySelector('[aria-live="polite"]')?.textContent ?? '';

describe('Copy automatically after generating (docs/tools/copying.md)', () => {
  it('off (the default): Generate copies nothing', async () => {
    render(<PasswordTool host={(await autoCopyHost(false)).host} />);
    fireEvent.click(button('Generate'));
    await settle();
    expect(writeText).not.toHaveBeenCalled();
    expect(live()).toBe('New password generated');
    expect(button('Copy').textContent).toBe('Copy');
  });

  it('on: opening and a change of the settings copy nothing; Generate copies the password, once, recorded once', async () => {
    const { host, commits } = await autoCopyHost(true);
    render(<PasswordTool host={host} />);
    await settle();
    type('Length', '24');
    fireEvent.click(screen.getByLabelText('Avoid look-alike characters (0 O 1 I l |)'));
    await settle();
    expect(writeText).not.toHaveBeenCalled();

    fireEvent.click(button('Generate'));
    await settle();
    expect(writeText.mock.calls).toEqual([[password()]]);
    expect(password()).toHaveLength(24);
    // The button's own "Copied", and one sentence for the screen reader (never the password).
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(live()).toBe('New password generated and copied');
    expect(live()).not.toContain(password());
    expect(screen.queryByText(AUTO_COPY_REFUSED)).toBeNull();
    // Generate is the commit; the automatic copy is not a second one.
    expect(commits).toHaveLength(1);
    expect(payloadOf(commits[0]!).values).toEqual([password()]);
  });

  it('on, a batch: Generate copies what Copy all copies — one per line, no line break at the end', async () => {
    render(<PasswordTool host={(await autoCopyHost(true)).host} />);
    type('How many', '5');
    await settle();
    expect(writeText).not.toHaveBeenCalled();
    fireEvent.click(button('Generate'));
    await settle();
    const all = [1, 2, 3, 4, 5].map(n => password(n));
    expect(writeText.mock.calls).toEqual([[all.join('\n')]]);
    expect(all.join('\n').endsWith('\n')).toBe(false);
    expect(button('Copied').textContent).toBe('Copied');
    expect(live()).toBe('5 new passwords generated and copied');
  });

  it('on, the browser refuses: one line says so, the copy buttons still work', async () => {
    const { host } = await autoCopyHost(true);
    render(<PasswordTool host={host} />);
    writeText.mockImplementationOnce(() =>
      Promise.reject(
        new DOMException("Failed to execute 'writeText' on 'Clipboard': Document is not focused.", 'NotAllowedError'),
      ),
    );
    fireEvent.click(button('Generate'));
    await settle();
    const line = screen.getByText(AUTO_COPY_REFUSED);
    expect(line.getAttribute('role')).toBeNull();
    expect(live()).toBe('New password generated, not copied automatically');
    expect(button('Copy').textContent).toBe('Copy');
    fireEvent.click(button('Copy'));
    await settle();
    expect(writeText).toHaveBeenLastCalledWith(password());
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    // A new result: the refusal was about the old one.
    type('Length', '30');
    expect(screen.queryByText(AUTO_COPY_REFUSED)).toBeNull();
  });

  it('on: opening an entry from History copies nothing', async () => {
    const { host, opened } = await autoCopyHost(true);
    opened.set('e1', {
      ok: true,
      entry: {
        id: 'e1',
        owner: 'password',
        kind: 'generated',
        session: 's',
        time: 0,
        schema: 1,
        encrypted: true,
        bytes: 1,
      },
      label: 'Password · 20 characters · 130 bits',
      payload: {
        settings: {
          mode: 'chars',
          count: 1,
          chars: {
            length: 20,
            sets: { upper: true, lower: true, digits: true, symbols: true },
            symbols: DEFAULT_SYMBOLS,
            avoidLookAlike: false,
          },
        },
        values: ['q7#Vd!x2LmR9$ZpT4@kc'],
      } as unknown as HistoryDraft['payload'],
      blobs: {},
    });
    render(<PasswordTool host={host} restore={{ id: 'e1' }} />);
    expect(await screen.findByText('Opened from History: Password · 20 characters · 130 bits.')).toBeTruthy();
    await settle();
    expect(password()).toBe('q7#Vd!x2LmR9$ZpT4@kc');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('follows the switch live: turned on while the tool is open, the next Generate copies', async () => {
    const { host, settings } = await autoCopyHost(false);
    render(<PasswordTool host={host} />);
    fireEvent.click(button('Generate'));
    await settle();
    expect(writeText).not.toHaveBeenCalled();
    await act(() => settings.setForAll(['password'], { [AUTO_COPY]: true }));
    fireEvent.click(button('Generate'));
    await settle();
    expect(writeText.mock.calls).toEqual([[password()]]);
  });
});

describe('the Password Generator’s sources (§5.1, §5.7)', () => {
  it('use no Math.random, no console and no debug logger', () => {
    const root = dirname(fileURLToPath(import.meta.url));
    const files = readdirSync(root).filter(f => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    expect(files.sort()).toEqual([
      'PasswordTool.tsx',
      'definition.ts',
      'history.ts',
      'payload.ts',
      'settings.ts',
      'text.ts',
    ]);
    for (const file of files)
      expect(readFileSync(join(root, file), 'utf8')).not.toMatch(/Math\.random|console\.|createDebug/);
  });

  it('lists the passwords in the order of the rows', () => {
    render(<PasswordTool />);
    type('How many', '3');
    const rows = document.querySelectorAll('[data-slot="result-row"]');
    expect(rows).toHaveLength(3);
    expect(within(rows[1] as HTMLElement).getByRole('button', { name: 'Copy password 2' })).toBeTruthy();
  });
});

describe('the Password Generator’s saved parameters (D21, docs/tools/settings.md)', () => {
  type Host = ReturnType<typeof memoryHost>;
  const savedOf = (host: Host) => host.settings.forTool('password').saved();
  const seed = async (host: Host, values: Record<string, unknown>) => {
    host.settings.forTool('password').save(1, values as never);
    await host.settings.forTool('password').flush();
  };
  const field = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;
  const checked = (label: string) => screen.getByLabelText(label).getAttribute('data-state');
  const all = () => [...document.querySelectorAll('[data-slot="result-row"] output')].map(o => o.textContent ?? '');

  it('saves how passwords are made, never a password; reopened, the first passwords follow what was left', async () => {
    const host = memoryHost();
    const first = render(<PasswordTool host={host} />);
    type('Length', '2');
    await host.settings.forTool('password').flush();
    // A length being typed is not saved.
    expect(savedOf(host)).toBeUndefined();
    type('Length', '24');
    fireEvent.click(screen.getByLabelText('Digits (0–9)'));
    type('Symbols to use', '-_!');
    type('How many', '3');
    const shown = all();
    first.unmount();
    expect(savedOf(host)).toEqual({ schema: 1, values: { length: 24, setsDigits: false, symbols: '-_!', count: 3 } });
    const stored = JSON.stringify(savedOf(host));
    for (const value of shown) expect(stored).not.toContain(value);

    render(<PasswordTool host={host} />);
    expect([field('Length'), field('How many'), field('Symbols to use')]).toEqual(['24', '3', '-_!']);
    expect(checked('Digits (0–9)')).toBe('unchecked');
    expect(all()).toHaveLength(3);
    for (const value of all()) expect(value).toMatch(/^[A-Za-z_!-]{24}$/);
  });

  it('a saved record it cannot show falls back field by field; every set off opens with the sets’ defaults', async () => {
    const host = memoryHost();
    await seed(host, {
      length: 200,
      count: 5,
      separator: '+',
      symbols: 'é',
      setsUpper: false,
      setsLower: false,
      setsDigits: false,
      setsSymbols: false,
      avoidLookAlike: 'yes',
    });
    render(<PasswordTool host={host} />);
    expect([field('Length'), field('How many'), field('Symbols to use')]).toEqual(['20', '5', DEFAULT_SYMBOLS]);
    for (const set of ['Uppercase (A–Z)', 'Lowercase (a–z)', 'Digits (0–9)', 'Symbols'])
      expect(checked(set)).toBe('checked');
    expect(checked('Avoid look-alike characters (0 O 1 I l |)')).toBe('unchecked');
    expect(all()).toHaveLength(5);
  });

  it('saved in Words: the page opens in Words and makes passphrases once the list is there, recording nothing', async () => {
    const spy = spyHost();
    const host = { ...spy.host, settings: memoryToolSettings() };
    host.settings.forTool('password').save(1, { mode: 'words', words: 4, separator: '.' });
    render(<PasswordTool host={host} />);
    await waitFor(() => expect(password()).toMatch(/^[a-z-]+(\.[a-z-]+){3}$/), { timeout: 10_000 });
    expect(field('Words')).toBe('4');
    expect(spy.changes).toHaveLength(0);
    expect(spy.commits).toHaveLength(0);
  });

  it('an entry opened from History shows its settings for the visit; what is saved stays', async () => {
    const spy = spyHost();
    const host = { ...spy.host, settings: memoryToolSettings() };
    host.settings.forTool('password').save(1, { length: 30 });
    spy.opened.set('e1', {
      ok: true,
      entry: {
        id: 'e1',
        owner: 'password',
        kind: 'generated',
        session: 's',
        time: 0,
        schema: 1,
        encrypted: true,
        bytes: 1,
      },
      label: 'kept',
      payload: {
        settings: { mode: 'words', count: 1, words: { words: 4, separator: '.', capitalize: true } },
        values: ['Abacus.Zoom.Yo-yo.Woven'],
      } as unknown as HistoryDraft['payload'],
      blobs: {},
    });
    const opened = render(<PasswordTool host={host} restore={{ id: 'e1' }} />);
    expect(await screen.findByText('Opened from History: kept.')).toBeTruthy();
    expect(password()).toBe('Abacus.Zoom.Yo-yo.Woven');
    opened.unmount();
    expect(host.settings.forTool('password').saved()).toEqual({ schema: 1, values: { length: 30 } });
    render(<PasswordTool host={host} />);
    expect(field('Length')).toBe('30');
    expect(password()).toHaveLength(30);
  });

  it('reset makes new passwords with the defaults, as any change would', async () => {
    const host = memoryHost();
    await seed(host, { length: 30, count: 2 });
    render(<PasswordTool host={host} />);
    expect(all()).toHaveLength(2);
    await act(async () => host.settings.forTool('password').reset());
    expect([field('Length'), field('How many')]).toEqual(['20', '1']);
    expect(password()).toHaveLength(20);
    expect(savedOf(host)).toBeUndefined();
  });
});

describe('the Password Generator in its host’s language (D55: ToolHost.locale)', () => {
  it('the host’s language reaches the options, the strength, the hint, the kit and the logic’s refusals', async () => {
    const { host } = spyHost();
    render(<PasswordTool host={{ ...host, locale: fixedLocale('ru') }} />);
    expect(await screen.findByRole('button', { name: 'Сгенерировать' })).toBeTruthy();
    expect(screen.getByLabelText('Сгенерированный пароль').textContent).toHaveLength(20);
    expect(strengthText()).toBe(
      '130 бит энтропии (20 символов, набор из 94, хотя бы по одному из каждого выбранного набора)',
    );
    expect(hint()).toContain('Сгенерированные пароли хранятся в этом браузере в зашифрованном виде.');
    expect(button('Копировать')).toBeTruthy();
    type('Длина', '3');
    expect(screen.getByText('Длина — целое число от 4 до 128.')).toBeTruthy();
    type('Длина', '20');
    type('Какие спецсимволы использовать', 'é');
    expect(screen.getByText('Здесь можно использовать только знаки препинания ASCII. Уберите «é».')).toBeTruthy();
  });

  it('a history label is written in the language of the moment it is recorded', async () => {
    const { host, commits } = spyHost();
    render(<PasswordTool host={{ ...host, locale: fixedLocale('de') }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Generieren' }));
    await settle();
    expect(commits.at(-1)?.label).toBe('Passwort · 20 Zeichen · 130 Bit');
  });
});
