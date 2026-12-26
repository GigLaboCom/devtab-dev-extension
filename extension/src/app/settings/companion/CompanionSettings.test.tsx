/**
 * Settings → Projects & Companion against the scripted companion (scripts/e2e-projects/companion.mjs, through the fake
 * port of src/projects/companion/fakeLink.ts): every connection state in one sentence with its one action, the
 * companion's settings shown with the command beside each — and nothing set —, a companion that reports less (its
 * lines absent, not guessed), the permission given back, and the page's own two settings shared with the Projects
 * section's store.
 */
import { CompanionSettings } from './CompanionSettings';
import { closeCompanionOnboarding, companionOnboarding } from '../../onboarding/companion/open';
import { ONBOARDING_TEXT } from '../../onboarding/text';
import { TEXT as PROJECTS_TEXT } from '../../projects/text';
import { VECTORS, fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { memoryOpenFilesSettings } from '@src/projects/openFiles/settings';
import { memoryProfileName } from '@src/projects/profileName';
import { memoryScratchProviders } from '@src/projects/scratch/providers';
import { memoryDiagnosticsSetting } from '@src/shared/diagnostics/setting';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompanionSettingsProps } from './CompanionSettings';
import type { CompanionLink } from '@src/projects/companionLink';
import type { PermissionGate } from '@src/projects/permission';

const gate = (granted: boolean) => {
  const state = { granted, asked: 0 };
  const removed = new Set<() => void>();
  const permission: PermissionGate = {
    contains: () => Promise.resolve(state.granted),
    request: () => {
      state.asked++;
      state.granted = true;
      return Promise.resolve(true);
    },
    usable: () => state.granted,
    onAdded: () => () => undefined,
    onRemoved: l => (removed.add(l), () => removed.delete(l)),
    remove: () => {
      state.granted = false;
      removed.forEach(l => l());
      return Promise.resolve(true);
    },
  };
  return { permission, state };
};

const make = (
  granted: boolean,
  options: Parameters<typeof fakeCompanion>[0] = {},
  examples = true,
  scratches?: CompanionLink['scratches'],
  install?: CompanionSettingsProps['install'],
) => {
  const fake = fakeCompanion(options);
  const chrome = gate(granted);
  const openFiles = memoryOpenFilesSettings();
  const diagnostics = memoryDiagnosticsSetting();
  const link: CompanionLink = {
    connection: createConnection({
      permission: chrome.permission,
      openLink: fake.openLink,
      extension: '1',
      reload: vi.fn(),
    }),
    revoke: () => chrome.permission.remove!(),
    examples,
    openFiles,
    diagnostics,
    profileName: memoryProfileName(),
    ...(scratches && { scratches }),
  };
  render(<CompanionSettings link={() => link} install={install} />);
  return { fake, chrome, openFiles, diagnostics, link };
};

const connection = () => screen.getByRole('group', { name: 'The companion’s connection' });
const stateOf = () => connection().getAttribute('data-state');
const line = (id: string) => document.querySelector<HTMLElement>(`[data-companion-line="${id}"]`);
const decides = () => document.querySelector<HTMLElement>('[data-setting="companion-decides"]')!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Settings → Projects & Companion', () => {
  it('says how the companion is set up, in one paragraph', async () => {
    make(false);
    expect((await settle(() => screen.getByText(/The companion is set up in Terminal/))).textContent).toContain(
      'devtab',
    );
  });

  it('no permission: said quietly, with where its settings live; the one action asks Chrome and connects', async () => {
    const { chrome } = make(false);
    await settle(() => expect(stateOf()).toBe('no-permission'));
    expect(connection().textContent).toContain('Until it is, Projects shows example projects.');
    expect(decides().textContent).toContain('Its settings live in its config.toml');
    expect(line('folders')).toBeNull();
    fireEvent.click(within(connection()).getByRole('button', { name: 'Connect the companion' }));
    expect(chrome.state.asked).toBe(1);
    await settle(() => expect(stateOf()).toBe('ready'));
    await settle(() => expect(line('executes')).toBeTruthy());
  });

  it('a build without the example projects does not speak of them', async () => {
    make(false, {}, false);
    await settle(() => expect(stateOf()).toBe('no-permission'));
    // The install link's words depend on the system the test runs on; its own test is src/shared/companionInstall.test.ts.
    const install = connection().querySelector('[data-companion-install]')?.textContent ?? '';
    expect(connection().textContent?.replace(install, '')).toBe(
      'Not connected. This browser has not allowed the extension to talk to the companion.Set up the companionConnect the companion',
    );
  });

  it('a step left to take: «Set up the companion» opens its onboarding over Settings; connected, it is gone', async () => {
    make(false);
    await settle(() => expect(stateOf()).toBe('no-permission'));
    fireEvent.click(within(connection()).getByRole('button', { name: 'Set up the companion' }));
    expect(companionOnboarding()).toMatchObject({ purpose: 'settings' });
    closeCompanionOnboarding();
    cleanup();
    make(true);
    await settle(() => expect(connection().textContent).toContain('Connected.'));
    expect(within(connection()).queryByRole('button', { name: 'Set up the companion' })).toBeNull();
  });

  it('connected: each thing the companion reports, in plain words, with the command beside it — nothing to switch', async () => {
    make(true);
    await settle(() => expect(line('limits')).toBeTruthy());
    expect(connection().textContent).toContain('Connected.');
    expect(connection().textContent).toContain('Companion 0.1.0 · Its server 0.1.44 · running');
    const text = (id: string) => line(id)!.textContent;
    expect(text('folders')).toContain('Trusted folders');
    expect(text('folders')).toContain('writable');
    expect(
      within(line('folders')!)
        .getAllByRole('button')
        .map(b => b.getAttribute('aria-label')),
    ).toEqual(['Copy the command: devtab trust <folder>', 'Copy the command: devtab untrust <folder>']);
    expect(text('executes')).toContain('Writable, marked, with a copy before each write.');
    expect(text('executes')).toContain('devtab files policy --executes read');
    expect(text('deleting')).toContain('this companion has no Trash yet');
    expect(within(line('deleting')!).queryByRole('button')).toBeNull();
    expect(text('paused')).toContain('Not paused.');
    expect(text('environment')).toContain('Not captured yet');
    expect(text('environment')).toContain('devtab env capture');
    expect(text('limits')).toMatch(/A file of up to [\d.]+ MiB opens in the editor\./);
    expect(line('problems')).toBeNull();
    // What the companion decides has no switch, no field, no choice: commands to copy only.
    expect(
      decides().querySelectorAll('[role="switch"], input, select, [role="radio"], [role="combobox"]'),
    ).toHaveLength(0);
  });

  it('the local history: its term and size as the companion reports them, with the commands that show and change it', async () => {
    make(true);
    await settle(() => expect(line('history')).toBeTruthy());
    expect(line('history')!.textContent).toContain('Local history');
    expect(line('history')!.textContent).toContain(
      '5 working days and up to 512 MiB per project, in each of its two stores.',
    );
    expect(line('history')!.textContent).not.toContain('its own');
    expect(
      within(line('history')!)
        .getAllByRole('button')
        .map(b => b.getAttribute('aria-label')),
    ).toEqual(['Copy the command: devtab history status', 'Copy the command: devtab history keep --all --days <days>']);
    // After writing, before the environment; shown, never set.
    const ids = [...decides().querySelectorAll('[data-companion-line]')].map(l =>
      l.getAttribute('data-companion-line'),
    );
    expect(ids.indexOf('history')).toBe(ids.indexOf('paused') + 1);
    expect(ids.indexOf('environment')).toBe(ids.indexOf('history') + 1);
    expect(line('history')!.querySelectorAll('[role="switch"], input, select, [role="combobox"]')).toHaveLength(0);
  });

  it('the local history in the language’s plural forms, with the projects that have their own', async () => {
    const states = VECTORS['companion.state.json'] as { response: { result: Record<string, unknown> } }[];
    const reporting = (history: unknown) => ({
      vectors: {
        ...VECTORS,
        'companion.state.json': states.map(v => ({
          ...v,
          response: { ...v.response, result: { ...v.response.result, history } },
        })),
      },
    });
    make(true, reporting({ days: 1, maxBytes: 1_073_741_824, ownProjects: 1 }));
    await settle(() => expect(line('history')).toBeTruthy());
    expect(line('history')!.textContent).toContain(
      '1 working day and up to 1.0 GiB per project, in each of its two stores.',
    );
    expect(line('history')!.textContent).toContain('1 project has its own.');
    cleanup();
    make(true, reporting({ days: 30, maxBytes: 536_870_912, ownProjects: 3 }));
    await settle(() => expect(line('history')).toBeTruthy());
    expect(line('history')!.textContent).toContain('30 working days and up to 512 MiB per project');
    expect(line('history')!.textContent).toContain('3 projects have their own.');
  });

  it('copies a command from the click (into the page’s clipboard, as every copy button does)', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    make(true);
    await settle(() => expect(line('executes')).toBeTruthy());
    await act(async () =>
      fireEvent.click(
        within(line('executes')!).getByRole('button', {
          name: 'Copy the command: devtab files policy --executes read',
        }),
      ),
    );
    expect(writeText).toHaveBeenCalledWith('devtab files policy --executes read');
  });

  it('asks the companion only what it lists, and nothing that changes anything', async () => {
    const { fake } = make(true);
    await settle(() => expect(line('limits')).toBeTruthy());
    const methods = fake.ports
      .flatMap(p => p.sent)
      .map(f => (f as { method?: string }).method)
      .filter(Boolean);
    // `update.status`: the Updates block reads the update's state (./Updates.tsx; its own test: ./Updates.test.tsx).
    expect(new Set(methods)).toEqual(new Set(['projects.list', 'companion.state', 'locations.list', 'update.status']));
  });

  it('a companion that reports less: its lines are absent, not guessed', async () => {
    // Set up never (`fresh`): no open files' setting in its state, no folder, no environment; an older one's welcome
    // carries two limits.
    make(true, { mode: 'fresh', contentFlag: false });
    await settle(() => expect(stateOf()).toBe('not-initialised'));
    await settle(() => expect(line('limits')).toBeTruthy());
    expect(connection().textContent).toContain('Connected, but the companion is not set up yet.');
    expect(connection().textContent).toContain('devtab init');
    expect(line('executes')).toBeNull();
    // Older than the history's setting: it does not send the term, and the line is left out.
    expect(line('history')).toBeNull();
    expect(line('folders')!.textContent).toContain('None.');
    expect(line('limits')!.textContent).not.toContain('files opened from the system');
    cleanup();
    // A companion of stage 3 does not list trusted folders: no line for them.
    make(true, { methods: 'stage3' });
    await settle(() => expect(line('deleting')).toBeTruthy());
    expect(line('folders')).toBeNull();
  });

  it('a companion older than the extension: its version, that some features are off, and how to update it', async () => {
    const links = { site: 'https://site.example', installScript: 'https://site.example/install.sh' };
    const install = { system: 'mac', extensionId: 'abcdefghijklmnopabcdefghijklmnop', links } as const;
    const older = () => connection().querySelector('[data-companion-older]');
    // One that does not know its update: installed anew over itself.
    make(true, { methods: 'stage3' }, true, undefined, install);
    await settle(() => expect(older()).toBeTruthy());
    expect(older()!.textContent).toBe(PROJECTS_TEXT.olderCompanion('0.1.0'));
    expect(connection().querySelector('[data-command]')?.getAttribute('data-command')).toContain('/install.sh | sh');
    cleanup();
    // No command for this system: the install page.
    make(true, { methods: 'stage3' }, true, undefined, { ...install, system: 'windows' });
    await settle(() => expect(older()).toBeTruthy());
    expect(connection().querySelector('[data-command]')).toBeNull();
    expect(connection().querySelector('[data-companion-install]')).toBeTruthy();
  });

  it('not installed, not running, another version: one sentence each, with its action', async () => {
    const cases = [
      ['not-installed', {}, 'not installed'],
      ['not-running', { mode: 'not-running' }, 'installed but not running'],
      ['version-mismatch', { mode: 'version' }, 'Update the extension'],
    ] as const;
    for (const [state, options, words] of cases) {
      const made = make(true, options);
      if (state === 'not-installed') made.fake.next = 'not-found';
      await settle(() => expect(stateOf()).toBe(state));
      expect(connection().textContent).toContain(words);
      expect(within(connection()).getByRole('button', { name: 'Check again' })).toBeTruthy();
      if (state === 'not-running') expect(connection().textContent).toContain('devtab doctor');
      expect(decides().textContent).toContain('Connect the companion to see what it is set to.');
      cleanup();
    }
  });

  it('not installed, on macOS and Linux: the one command that installs it, as its onboarding words it, with Copy', async () => {
    const id = 'abcdefghijklmnopabcdefghijklmnop';
    const links = { site: 'https://site.example', installScript: 'https://site.example/install.sh' };
    const command = `curl -fsSL https://site.example/install.sh | sh -s -- --extension-id ${id}`;
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const made = make(true, {}, true, undefined, { system: 'mac', extensionId: id, links });
    made.fake.next = 'not-found';
    await settle(() => expect(stateOf()).toBe('not-installed'));
    expect(connection().textContent).toContain(ONBOARDING_TEXT.companion.install.run);
    expect(connection().querySelector('[data-command]')?.getAttribute('data-command')).toBe(command);
    expect(connection().querySelector('[data-companion-install]')?.getAttribute('href')).toBe(
      'https://site.example/docs/companion/install/#macos',
    );
    await act(async () =>
      fireEvent.click(within(connection()).getByRole('button', { name: `Copy the command: ${command}` })),
    );
    expect(writeText).toHaveBeenCalledWith(command);
    cleanup();
    // Windows: the page only, as before.
    const windows = make(true, {}, true, undefined, { system: 'windows', extensionId: id, links });
    windows.fake.next = 'not-found';
    await settle(() => expect(stateOf()).toBe('not-installed'));
    expect(connection().querySelector('[data-command]')).toBeNull();
    expect(connection().textContent).not.toContain(ONBOARDING_TEXT.companion.install.run);
    cleanup();
    // Allowed and found, not set up: `devtab init`, never the install command.
    make(true, { mode: 'fresh' }, true, undefined, { system: 'mac', extensionId: id, links });
    await settle(() => expect(stateOf()).toBe('not-initialised'));
    expect(connection().querySelector('[data-command]')?.getAttribute('data-command')).toBe('devtab init');
  });

  it('the permission: said, and given back from here — the page then talks to the companion no more', async () => {
    const { chrome } = make(true);
    await settle(() => expect(stateOf()).toBe('ready'));
    const row = document.querySelector<HTMLElement>('[data-setting="companion-permission"]')!;
    expect(row.textContent).toContain('Allowed');
    await act(async () => fireEvent.click(within(row).getByRole('button', { name: 'Take the permission back' })));
    await settle(() => expect(stateOf()).toBe('no-permission'));
    expect(chrome.state.granted).toBe(false);
    expect(row.textContent).toContain('Taken back.');
    expect(line('executes')).toBeNull();
  });

  describe('allowed while the service worker runs (companion-grant-connect)', () => {
    /** The worker's connection, started before the grant: Chrome holds the permission, `connectNative` is not here. */
    const stale = (restart: Promise<boolean>) => {
      const fake = fakeCompanion();
      const chrome = gate(false);
      chrome.permission.usable = () => false;
      const link: CompanionLink = {
        connection: createConnection({
          permission: chrome.permission,
          openLink: fake.openLink,
          extension: '1',
          reload: () => restart,
        }),
        revoke: () => chrome.permission.remove!(),
        permission: chrome.permission,
        examples: true,
        openFiles: memoryOpenFilesSettings(),
        diagnostics: memoryDiagnosticsSetting(),
        profileName: memoryProfileName(),
      };
      render(<CompanionSettings link={() => link} />);
      return { fake, chrome };
    };
    const permissionRow = () => document.querySelector<HTMLElement>('[data-setting="companion-permission"]')!;

    it('the click: what happens is said at once — DevTab.Dev restarts to connect —, the permission line says Allowed, nothing to press', async () => {
      const { chrome, fake } = stale(new Promise<boolean>(() => undefined));
      await settle(() => expect(stateOf()).toBe('no-permission'));
      expect(permissionRow().textContent).toContain('Not allowed yet.');
      fireEvent.click(within(connection()).getByRole('button', { name: 'Connect the companion' }));
      expect(chrome.state.asked).toBe(1);
      await settle(() =>
        expect(connection().textContent).toContain(
          'Allowed. DevTab.Dev restarts to connect, then opens this page again.',
        ),
      );
      expect(connection().textContent).not.toContain('This browser has not allowed');
      expect(within(connection()).queryByRole('button', { name: 'Connect the companion' })).toBeNull();
      await settle(() => expect(permissionRow().textContent).toContain('Allowed: this extension may talk'));
      expect(permissionRow().textContent).not.toContain('Not allowed yet.');
      expect(fake.ports).toHaveLength(0);
    });

    it('the restart did not help: «restart Chrome», said plainly, still Allowed', async () => {
      stale(Promise.resolve(false));
      await settle(() => expect(stateOf()).toBe('no-permission'));
      fireEvent.click(within(connection()).getByRole('button', { name: 'Connect the companion' }));
      await settle(() => expect(connection().textContent).toContain('Quit Chrome and open it again.'));
      expect(connection().getAttribute('data-connecting')).toBeNull();
      expect(within(connection()).queryByRole('button', { name: 'Connect the companion' })).toBeNull();
      expect(permissionRow().textContent).toContain('Allowed: this extension may talk');
    });
  });

  it('when a file arrives: the page’s own two settings, in the store the Projects section reads, both ways', async () => {
    const { openFiles } = make(false);
    const row = await settle(() => document.querySelector<HTMLElement>('[data-setting="open-files-in"]')!);
    await settle(() => expect(row.getAttribute('data-open-in')).toBe('last-active'));
    const choice = within(row).getByRole('combobox', { name: 'Open files and scratches in' });
    expect(choice.textContent).toBe('The last active DevTab.Dev tab');
    await act(async () => fireEvent.click(choice));
    await act(async () => fireEvent.click(screen.getByRole('option', { name: 'A new tab' })));
    expect(openFiles.kept.openIn).toBe('new-tab');
    await settle(() => expect(row.getAttribute('data-open-in')).toBe('new-tab'));
    // Changed elsewhere (the Projects section's «Files» group): the same value here.
    await act(async () => openFiles.set({ bringForward: false }));
    expect(screen.getByRole('switch', { name: 'Bring this window to the front' }).getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('diagnostics: the page’s own setting, Off by default, followed when it changes elsewhere', async () => {
    const { diagnostics } = make(false);
    const row = await settle(() => document.querySelector<HTMLElement>('[data-setting="companion-diagnostics"]')!);
    await settle(() => expect(row.getAttribute('data-level')).toBe('off'));
    const choice = within(row).getByRole('combobox', { name: 'Send diagnostics to the companion' });
    expect(choice.textContent).toBe('Off');
    await act(async () => diagnostics.set('warn'));
    expect(row.getAttribute('data-level')).toBe('warn');
    expect(choice.textContent).toBe('Warnings');
  });

  it('whether the companion accepts diagnostics: a line with its level and the command (`companion.state.log`)', async () => {
    make(true, { log: 'warn' });
    await settle(() => expect(line('browserLog')).toBeTruthy());
    expect(line('browserLog')!.textContent).toContain('Accepted up to warnings, written to the companion’s log.');
    expect(line('browserLog')!.textContent).toContain('devtab log browser off');
    cleanup();
    // Not turned on: the companion says `off` and does not list `log.write`. (One older than the method says
    // nothing, and the line is left out: ../../../projects/companionReport.test.ts.)
    make(true);
    await settle(() => expect(line('browserLog')).toBeTruthy());
    expect(line('browserLog')!.textContent).toContain('Not accepted');
    expect(line('browserLog')!.textContent).toContain('devtab log browser on');
  });

  it('scratches (D59): what they are synced with — the disk on by default, Chrome sync —, this browser always, why the disk waits', async () => {
    const providers = memoryScratchProviders();
    make(true, {}, true, { providers, sync: true });
    const disk = await settle(() => document.querySelector<HTMLElement>('[data-setting="scratches-sync-disk"]')!);
    const sync = document.querySelector<HTMLElement>('[data-setting="scratches-sync-sync"]')!;
    await settle(() => expect(disk.getAttribute('data-on')).toBe('true'));
    expect(sync.getAttribute('data-on')).toBe('false');
    expect(within(disk).getByRole('switch', { name: 'Sync with the disk (companion)' })).toBeTruthy();
    expect(disk.textContent).toContain('Files in the companion’s folder of scratches on this computer.');
    expect(sync.textContent).toContain('About 96.0 KiB for all scratches together');
    expect(document.querySelector('[data-scratches-here]')?.textContent).toBe(
      'Always kept in this browser profile: up to 200 scratches of up to 262,144 characters each.',
    );
    // This companion does not keep scratches yet: the changes go to the disk once it is updated.
    await settle(() => expect(disk.getAttribute('data-now')).toBe('not-offered'));
    expect(disk.textContent).toContain('This companion does not keep scratches yet');
    await act(async () => {
      fireEvent.click(within(sync).getByRole('switch', { name: 'Sync with Chrome sync' }));
    });
    expect(providers.providers).toEqual(['disk', 'sync']);
    expect(sync.getAttribute('data-now')).toBeNull();
    await act(async () => {
      fireEvent.click(within(disk).getByRole('switch', { name: 'Sync with the disk (companion)' }));
    });
    expect(providers.providers).toEqual(['sync']);
    expect(disk.getAttribute('data-now')).toBeNull();
    // Changed elsewhere (another tab): followed.
    await act(async () => providers.set([]));
    expect(sync.getAttribute('data-on')).toBe('false');
    cleanup();
    // A companion that keeps them: nothing to say.
    make(true, { scratches: true }, true, { providers: memoryScratchProviders(), sync: true });
    const kept = await settle(() => document.querySelector<HTMLElement>('[data-setting="scratches-sync-disk"]')!);
    await settle(() =>
      expect(document.querySelector('[data-setting="companion-connection"]')?.getAttribute('data-state')).toBe('ready'),
    );
    expect(kept.getAttribute('data-now')).toBeNull();
    cleanup();
    // A page without Chrome sync, its sync turned on: said.
    make(true, { scratches: true }, true, { providers: memoryScratchProviders(['sync']), sync: false });
    const none = await settle(() => document.querySelector<HTMLElement>('[data-setting="scratches-sync-sync"]')!);
    await settle(() => expect(none.getAttribute('data-now')).toBe('no-sync'));
    expect(none.textContent).toContain('This page has no Chrome sync.');
  });
});
