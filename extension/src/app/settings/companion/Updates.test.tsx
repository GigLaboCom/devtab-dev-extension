/**
 * Settings → Projects & Companion → Updates against the scripted companion (scripts/e2e-projects/updateMethods.mjs,
 * through the fake port of src/projects/companion/fakeLink.ts): the state in words, the three settings shown with the
 * commands that change them and nothing to switch, «Check now», «Restart to update» with the question about busy
 * sessions in the page's own window before `endBusySessions`, the restart said instead of the reconnecting text and how
 * it ended, and a companion without the update's methods — one plain line, nothing offered, nothing asked.
 */
import { CompanionSettings } from './CompanionSettings';
import { settingEntries } from '../catalog';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { memoryOpenFilesSettings } from '@src/projects/openFiles/settings';
import { memoryProfileName } from '@src/projects/profileName';
import { memoryDiagnosticsSetting } from '@src/shared/diagnostics/setting';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompanionLink } from '@src/projects/companionLink';
import type { PermissionGate } from '@src/projects/permission';

const permission: PermissionGate = {
  contains: () => Promise.resolve(true),
  request: () => Promise.resolve(true),
  usable: () => true,
  onAdded: () => () => undefined,
  onRemoved: () => () => undefined,
};

/** The companion with its update at the start (`false`: one before the update); while `stopped`, it is down. */
const make = (update: Record<string, unknown> | false) => {
  const fake = fakeCompanion({ update });
  const down = { stopped: false };
  const openLink: typeof fake.openLink = events =>
    down.stopped ? fakeCompanion({ mode: 'not-running' }).openLink(events) : fake.openLink(events);
  const link: CompanionLink = {
    connection: createConnection({ permission, openLink, extension: '1', reload: vi.fn() }),
    revoke: () => Promise.resolve(true),
    examples: true,
    openFiles: memoryOpenFilesSettings(),
    diagnostics: memoryDiagnosticsSetting(),
    profileName: memoryProfileName(),
  };
  render(<CompanionSettings link={() => link} />);
  const sent = (method: string) =>
    fake.ports
      .flatMap(p => p.sent)
      .filter((f): f is { method: string; params: unknown } => (f as { method?: string }).method === method)
      .map(f => f.params);
  return { fake, down, sent };
};

const updates = () => document.querySelector<HTMLElement>('[data-settings="updates"]');
const row = () => updates()?.querySelector<HTMLElement>('[data-setting="companion-updates"]');
const sentence = () => row()?.querySelector('.kit-settings-label')?.textContent;
const note = (kind: 'check' | 'restart' | 'ended') =>
  row()?.querySelector(`[data-update-${kind}]`)?.textContent ?? null;
const line = (id: string) => updates()?.querySelector<HTMLElement>(`[data-companion-line="${id}"]`) ?? null;
const commands = (id: string) =>
  [...(line(id)?.querySelectorAll('[data-command]') ?? [])].map(c => c.getAttribute('data-command'));
/** The buttons by their names, but the commands' copy buttons. */
const buttons = () =>
  within(updates()!)
    .queryAllByRole('button')
    .map(b => b.getAttribute('aria-label') ?? b.textContent)
    .filter(name => !name?.startsWith('Copy the command'));
const connectionSentence = () =>
  screen.getByRole('group', { name: 'The companion’s connection' }).querySelector('[role="status"]')?.textContent;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Settings → Projects & Companion → Updates', () => {
  it('the state in words; how it updates, the channel and the source with the commands that change them — nothing to switch', async () => {
    make({ mode: 'notify', modeFrom: 'config', checkedMs: Date.UTC(2026, 0, 2, 3, 4), checkedSource: 'service' });
    await settle(() => expect(sentence()).toMatch(/^This is 0\.1\.0, the newest version\. Checked .+\.$/));
    expect(line('updateMode')!.textContent).toContain('Tells you about new versions; you install them');
    expect(line('updateMode')!.textContent).toContain('Set with the devtab command.');
    expect(commands('updateMode')).toEqual(['devtab update mode auto', 'devtab update mode off']);
    expect(line('updateChannel')!.textContent).toContain('Released versions');
    expect(commands('updateChannel')).toEqual(['devtab update channel beta']);
    expect(line('updateSource')!.textContent).toContain('The release service, then GitHub');
    expect(line('updateSource')!.textContent).toContain('The default.');
    expect(commands('updateSource')).toEqual(['devtab update source github']);
    expect(updates()!.textContent).toContain('The page cannot change these');
    expect(
      updates()!.querySelectorAll('[role="switch"], input, select, [role="radio"], [role="combobox"]'),
    ).toHaveLength(0);
    expect(buttons()).toEqual(['Check now']);
  });

  it('Check now: a newer version becomes the state; asked again too soon, it says when to try', async () => {
    const { sent } = make({ offers: '0.2.0' });
    await settle(() => expect(sentence()).toBe('This is 0.1.0. Not checked for updates yet.'));
    click('Check now');
    await settle(() => expect(sentence()).toBe('0.2.0 is ready and installs now.'));
    expect(row()!.textContent).toContain('From the release service.');
    expect(note('check')).toBeNull();
    click('Check now');
    await settle(() => expect(note('check')).toBe('It was checked a moment ago. Try again in 5 min.'));
    expect(sent('update.check')).toEqual([{}, {}]);
  });

  it('Restart to update: what the restart would end is asked in the page’s window first; only a yes sends endBusySessions', async () => {
    const { sent } = make({
      state: 'ready',
      version: '0.2.0',
      versionSource: 'service',
      waitsFor: { sessions: 2, git: 0, confirmation: false, pageActive: false },
    });
    await settle(() =>
      expect(sentence()).toBe('0.2.0 is ready. It installs when 2 terminal sessions stop running programs.'),
    );
    click('Restart to update');
    const question = await settle(() => screen.getByRole('dialog'));
    expect(question.textContent).toContain('Restart the companion now?');
    expect(question.textContent).toContain(
      'The companion waits until 2 terminal sessions stop running programs. Restarting now interrupts that work.',
    );
    click('Not now');
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent('update.restart')).toHaveLength(0);
    click('Restart to update');
    await settle(() => screen.getByRole('dialog'));
    click('Restart now');
    await settle(() => expect(note('restart')).toBe('Restarting the companion into 0.2.0…'));
    expect(sent('update.restart')).toEqual([{ endBusySessions: true }]);
  });

  it('a restart the companion finds busy after all: the question is asked then; a refusal is said in words', async () => {
    const { fake, sent } = make({ mode: 'notify', state: 'ready', version: '0.2.0' });
    await settle(() => expect(sentence()).toBe('0.2.0 is ready. Restart to update when it suits you.'));
    fake.companion.update.state.waitsFor = { sessions: 0, git: 1, confirmation: false, pageActive: false };
    click('Restart to update');
    const question = await settle(() => screen.getByRole('dialog'));
    expect(question.textContent).toContain('The companion waits until a git operation ends.');
    expect(sent('update.restart')).toEqual([{}]);
    fake.companion.failNext('update.restart', 'update-unavailable', { reason: 'failed' });
    click('Restart now');
    await settle(() => expect(note('restart')).toBe('The companion could not start its update. Nothing changed.'));
    expect(sent('update.restart')).toEqual([{}, { endBusySessions: true }]);
  });

  /** The companion restarts: its port is lost, and nothing answers until the version that runs then does. */
  const restartInto = async (made: ReturnType<typeof make>, comesBack: () => void) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    click('Restart to update');
    await settle(() => expect(note('restart')).toBe('Restarting the companion into 0.2.0…'));
    made.down.stopped = true;
    made.fake.ports.at(-1)!.lose();
    await settle(() => expect(connectionSentence()).toBe('Updating the companion to 0.2.0…'));
    expect(updates()).toBeNull();
    comesBack();
    made.down.stopped = false;
    await settle(() => expect(note('ended')).not.toBeNull(), 400);
  };

  it('while it restarts the page says «Updating the companion to X…» instead of reconnecting, then that it was updated', async () => {
    const made = make({ mode: 'notify', state: 'ready', version: '0.2.0', versionSource: 'service' });
    await settle(() => expect(sentence()).toBe('0.2.0 is ready. Restart to update when it suits you.'));
    await restartInto(made, () => {
      made.fake.companion.welcome.companion = '0.2.0';
      const state = made.fake.companion.update.state;
      for (const key of ['state', 'version', 'versionSource']) delete state[key];
      state.running = '0.2.0';
    });
    expect(note('ended')).toBe('Companion updated to 0.2.0.');
    expect(connectionSentence()).toBe('Connected.');
    await settle(() => expect(sentence()).toBe('This is 0.2.0. Not checked for updates yet.'));
  });

  it('a version taken back: the page says the companion was not updated, and why', async () => {
    const made = make({ mode: 'notify', state: 'ready', version: '0.2.0', versionSource: 'service' });
    await settle(() => expect(sentence()).toBe('0.2.0 is ready. Restart to update when it suits you.'));
    await restartInto(made, () => {
      const state = made.fake.companion.update.state;
      for (const key of ['state', 'version', 'versionSource']) delete state[key];
      state.takenBack = [{ version: '0.2.0', reason: 'not-healthy', atMs: Date.now() }];
    });
    await settle(() => expect(note('ended')).toBe('The companion was not updated to 0.2.0: 0.1.0 runs again.'));
    await settle(() =>
      expect(row()!.textContent).toContain(
        '0.2.0 was taken back (it did not start properly); it is not installed again by itself.',
      ),
    );
  });

  it('Settings’ search finds the block: each of its controls stands inside the entry’s places', async () => {
    make({ mode: 'notify', state: 'ready', version: '0.2.0' });
    await settle(() => expect(sentence()).toBe('0.2.0 is ready. Restart to update when it suits you.'));
    const entry = settingEntries().find(e => e.id === 'companion-updates')!;
    expect(entry.title).toBe('Updates');
    const parts = entry.anchor.flatMap(selector =>
      [...document.querySelectorAll<HTMLElement>(selector)].map(
        el => el.closest<HTMLElement>('.kit-settings-row') ?? el,
      ),
    );
    const controls = [...updates()!.querySelectorAll<HTMLElement>('button, input, select, [role="switch"]')];
    expect(controls.length).toBeGreaterThan(2);
    expect(controls.filter(c => !parts.some(p => p.contains(c))).map(c => c.outerHTML.slice(0, 80))).toEqual([]);
  });

  it('an installation that does not update itself says why, and offers no restart', async () => {
    make({ never: 'not-this-install' });
    await settle(() => expect(sentence()).toMatch(/^This companion was not installed into its own folder/));
    expect(buttons()).toEqual(['Check now']);
  });

  it('a companion without the update’s methods: one plain line, nothing offered, nothing asked', async () => {
    const { sent } = make(false);
    await settle(() =>
      expect(updates()?.textContent).toContain(
        'This companion does not tell the page about its updates. A newer companion does.',
      ),
    );
    expect(buttons()).toEqual([]);
    expect(line('updateMode')).toBeNull();
    expect(sent('update.status')).toEqual([]);
  });
});
