import { fakeTerminal } from './backend/fake';
import { fakeModule } from './fakeModule';
import {
  FALLBACK_NOTICE_GAP_MS,
  modifierGesture,
  newTabImagePlacement,
  newTabPlacement,
  settingAddressOpener,
  startLinkGesture,
  startPageLinks,
} from './links';
import { DEFAULT_TERMINAL_SETTINGS } from './settings';
import { fileManagerName, TERMINAL_TEXT } from './text';
import { CompanionError } from '../projects/types';
import { idle, settle } from '../test/settle';
import { MODE_MOUSE } from '@extension/terminal-wasm';
import { describe, expect, it } from 'vitest';
import type { FakeTerminalOptions } from './backend/fake';
import type { TerminalBackend } from './backend/types';
import type { FakeModule } from './fakeModule';
import type { ModifierState } from './links';
import type { TerminalSettings } from './settings';
import type { ModuleEvent } from '@extension/terminal-wasm';

const APP = 'chrome-extension://abcdefghijklmnop/src/app/index.html';
const PATHS: FakeTerminalOptions['paths'] = {
  'src/main.rs': { kind: 'file', place: { project: 'p_abcdefgh23', path: 'src/main.rs' } },
  'report.pdf': { kind: 'file', place: null },
  'shot.png': { kind: 'file', place: null, image: true },
  build: { kind: 'folder', place: null },
};

interface Stand {
  module: FakeModule;
  backend: TerminalBackend & { calls: { method: string; params: unknown }[] };
  tabs: string[];
  notices: string[];
  clock: { now: number };
  settings: { now: TerminalSettings };
  position: { now: 'allow' | 'watch' | null };
  session: string;
  send(event: ModuleEvent): void;
  apply(): void;
}

/** The page's links over a fake companion with a shell open (its session is pane 1's), and Chrome's tabs recorded. */
const stand = async (
  options: {
    position?: 'allow' | 'watch' | null;
    settings?: Partial<TerminalSettings>;
    fake?: FakeTerminalOptions;
    backend?: (fake: ReturnType<typeof fakeTerminal>) => Partial<TerminalBackend>;
    /** False: no shell is opened (a companion that would refuse it). */
    shell?: boolean;
  } = {},
): Promise<Stand> => {
  const fake = fakeTerminal({ paths: PATHS, ...options.fake });
  const session = options.shell === false ? 't_none' : (await fake.open(80, 24, { kind: 'home' })).session;
  fake.calls.length = 0;
  const backend = Object.assign(fake, options.backend?.(fake) ?? {});
  const module = fakeModule();
  const tabs: string[] = [];
  const notices: string[] = [];
  const clock = { now: 1_000 };
  const settings = { now: { ...DEFAULT_TERMINAL_SETTINGS, ...options.settings } };
  const position = { now: options.position === undefined ? ('allow' as const) : options.position };
  const openTab = (url: string): void => void tabs.push(url);
  const notice = (text: string): void => void notices.push(text);
  const links = startPageLinks({
    module,
    backend,
    position: () => position.now,
    session: pane => (pane === 1 ? session : null),
    settings: () => settings.now,
    opener: settingAddressOpener({
      setting: () => settings.now.addressOpensIn,
      openTab,
      backend,
      position: () => position.now,
      notice,
      now: () => clock.now,
    }),
    placement: newTabPlacement({ openTab, appUrl: APP }),
    imagePlacement: newTabImagePlacement({ openTab, appUrl: APP }),
    notice,
    fileManager: () => fileManagerName('mac'),
  });
  return {
    module,
    backend,
    tabs,
    notices,
    clock,
    settings,
    position,
    session,
    send: event => links.onModuleEvent(event),
    apply: () => links.apply(),
  };
};

const address = (target: string): ModuleEvent => ({
  name: 'link-open',
  detail: { pane: 1, kind: 'address', target, action: 'open' },
});
const path = (target: string, action: 'editor' | 'reveal' | 'system' = 'editor', pane = 1): ModuleEvent => ({
  name: 'link-open',
  detail: { pane, kind: 'path', target, action },
});
const probe = (text: string, request = 1): ModuleEvent => ({ name: 'link-probe', detail: { pane: 1, request, text } });
const methods = (s: Stand) => s.backend.calls.map(call => call.method);

describe('addresses (seam AddressOpener)', () => {
  it('scheme_refused: only http and https open; anything else says so', async () => {
    const s = await stand();
    for (const target of ['javascript:alert(1)', 'file:///etc/passwd', 'chrome://settings', 'not an address'])
      s.send(address(target));
    expect(s.tabs).toEqual([]);
    expect(s.notices).toEqual(Array(4).fill(TERMINAL_TEXT.links.scheme));
  });

  it('address_opens: a new Chrome tab on the address as the URL writes it; the companion is not asked', async () => {
    const s = await stand();
    s.send(address('https://e.com'));
    await settle(() => expect(s.tabs).toEqual(['https://e.com/']));
    expect(s.notices).toEqual([]);
    expect(methods(s)).toEqual([]);
  });

  it('address_too_long: past 2 048 characters, no tab and no call', async () => {
    const s = await stand({ settings: { addressOpensIn: 'system' } });
    s.send(address(`https://e.com/${'a'.repeat(2_040)}`));
    await idle();
    expect(s.tabs).toEqual([]);
    expect(methods(s)).toEqual([]);
    expect(s.notices).toEqual([TERMINAL_TEXT.links.tooLong]);
  });

  it('address_system: the companion hands it to the system’s browser; no tab, no line', async () => {
    const s = await stand({ settings: { addressOpensIn: 'system' } });
    s.send(address('https://e.com'));
    await settle(() =>
      expect(s.backend.calls).toEqual([{ method: 'terminal.openAddress', params: { url: 'https://e.com/' } }]),
    );
    await idle();
    expect(s.tabs).toEqual([]);
    expect(s.notices).toEqual([]);
  });

  it('address_system in `watch` too: the companion opens an address at either position (21A, decision 2)', async () => {
    const s = await stand({
      settings: { addressOpensIn: 'system' },
      position: 'watch',
      fake: { position: 'watch' },
      shell: false,
    });
    s.send(address('https://e.com'));
    await settle(() => expect(methods(s)).toEqual(['terminal.openAddress']));
    await idle();
    expect(s.tabs).toEqual([]);
  });

  it('address_system_fallback: whenever the companion cannot, a Chrome tab after all and the line', async () => {
    const cases: Array<[string, Parameters<typeof stand>[0], boolean]> = [
      ['no companion', { fake: { offer: 'none' } }, false],
      ['the terminal off', { position: null }, false],
      ['no browser', { fake: { systemBrowser: 'no-opener' } }, true],
      ['a peer it cannot tell', { fake: { peerKnown: false } }, true],
      ['the companion says off', { fake: { position: 'off' } }, true],
    ];
    for (const [name, options, asked] of cases) {
      const s = await stand({ ...options, shell: false, settings: { addressOpensIn: 'system' } });
      s.send(address('https://e.com'));
      await settle(() => expect(s.tabs, name).toEqual(['https://e.com/']));
      expect(s.notices, name).toEqual([TERMINAL_TEXT.links.systemBrowserFallback]);
      expect(methods(s).includes('terminal.openAddress'), name).toBe(asked);
    }
  });

  it('address_system_fallback: the connection cut before the answer', async () => {
    const s = await stand({ settings: { addressOpensIn: 'system' } });
    (s.backend as unknown as ReturnType<typeof fakeTerminal>).cut();
    s.send(address('https://e.com'));
    await settle(() => expect(s.tabs).toEqual(['https://e.com/']));
    expect(s.notices).toEqual([TERMINAL_TEXT.links.systemBrowserFallback]);
  });

  it('address_system_notice_once: three tabs in ten seconds, one line; a minute later the line again', async () => {
    const s = await stand({ settings: { addressOpensIn: 'system' }, fake: { systemBrowser: 'no-opener' } });
    for (const [index, at] of [1_000, 5_000, 11_000].entries()) {
      s.clock.now = at;
      s.send(address('https://e.com'));
      await settle(() => expect(s.tabs).toHaveLength(index + 1));
    }
    expect(s.notices).toEqual([TERMINAL_TEXT.links.systemBrowserFallback]);
    s.clock.now = 1_000 + FALLBACK_NOTICE_GAP_MS;
    s.send(address('https://e.com'));
    await settle(() => expect(s.tabs).toHaveLength(4));
    expect(s.notices).toHaveLength(2);
  });

  it('address_system_rate: over the companion’s limit, no tab (it would go round the limit), the line', async () => {
    const s = await stand({
      settings: { addressOpensIn: 'system' },
      backend: () => ({ openAddress: () => Promise.reject(new CompanionError('rate-limited', 'too many')) }),
    });
    s.send(address('https://e.com'));
    await settle(() => expect(s.notices).toEqual([TERMINAL_TEXT.links.tooFast]));
    expect(s.tabs).toEqual([]);
  });
});

describe('paths', () => {
  it('path_in_watch: the line with the command; the companion is not asked', async () => {
    const s = await stand({ position: 'watch' });
    s.send(path('src/main.rs:12'));
    s.send(probe('src/main.rs:12'));
    await idle();
    expect(s.notices).toEqual([
      'Opening paths needs the terminal allowed on this computer (devtab terminal allow). Copy path is in the menu.',
    ]);
    expect(methods(s)).toEqual([]);
    expect(s.module.linkAnswers).toEqual([{ pane: 1, request: 1, answer: null }]);
  });

  it('path_opens_editor: the token in a new tab of the app’s Projects (seam PathOpenPlacement)', async () => {
    const s = await stand();
    s.send(path('src/main.rs:12'));
    await settle(() => expect(s.tabs).toEqual([`${APP}#/projects/open/${'1'.padStart(32, '0')}`]));
    expect(s.backend.calls).toEqual([
      { method: 'terminal.openPath', params: { session: s.session, text: 'src/main.rs:12', action: 'editor' } },
    ]);
    expect(s.notices).toEqual([]);
  });

  it('reveal and the system’s program open nothing here; a folder is revealed whatever was asked', async () => {
    const s = await stand();
    s.send(path('report.pdf', 'system'));
    s.send(path('report.pdf', 'reveal'));
    s.send(path('build', 'editor'));
    await settle(() => expect(s.backend.calls).toHaveLength(3));
    await idle();
    expect(s.tabs).toEqual([]);
    expect(s.notices).toEqual([]);
  });

  it('system_unavailable_notice: no program for the file — the line, no tab', async () => {
    const s = await stand({ fake: { systemOpen: 'no-association' } });
    s.send(path('report.pdf', 'system'));
    await settle(() => expect(s.notices).toEqual([TERMINAL_TEXT.links.systemOpenFailed]));
    expect(s.tabs).toEqual([]);
  });

  it('the companion’s refusals, each in its words; an answer this step does not know opens nothing', async () => {
    const refusals: Array<[string, string]> = [
      ['not-found', TERMINAL_TEXT.links.missing],
      ['reveal-unavailable', 'Couldn’t show it in Finder.'],
      ['rate-limited', TERMINAL_TEXT.links.tooFast],
    ];
    for (const [code, words] of refusals) {
      const s = await stand({
        backend: () => ({ openPath: () => Promise.reject(new CompanionError(code as 'not-found', code)) }),
      });
      s.send(path('src/main.rs', 'reveal'));
      await settle(() => expect(s.notices, code).toEqual([words]));
    }
    const unknown = await stand({
      backend: () => ({
        openPath: () =>
          Promise.resolve({ opened: 'later' } as unknown as Awaited<ReturnType<TerminalBackend['openPath']>>),
      }),
    });
    unknown.send(path('shot.png'));
    await settle(() => expect(unknown.notices).toEqual([TERMINAL_TEXT.links.missing]));
    expect(unknown.tabs).toEqual([]);
    const gone = await stand();
    gone.send(path('gone.txt'));
    gone.send(path('src/main.rs', 'editor', 2));
    await settle(() => expect(gone.notices).toEqual([TERMINAL_TEXT.links.missing, TERMINAL_TEXT.links.missing]));
  });

  it('probes: the companion’s answer to the module, without the place; not there; an error is null', async () => {
    const s = await stand();
    s.send(probe('src/main.rs:12', 1));
    s.send(probe('shot.png', 2));
    s.send(probe('gone.txt', 3));
    s.send(probe('', 4));
    await settle(() => expect(s.module.linkAnswers).toHaveLength(4));
    expect([...s.module.linkAnswers].sort((a, b) => a.request - b.request)).toEqual([
      { pane: 1, request: 1, answer: { found: true, kind: 'file', line: 12, column: null } },
      { pane: 1, request: 2, answer: { found: true, kind: 'file', line: null, column: null, image: true } },
      { pane: 1, request: 3, answer: { found: false } },
      { pane: 1, request: 4, answer: null },
    ]);
  });
});

describe('paths with blanks (terminal.findPath)', () => {
  const SHOT = '~/Desktop/screens/Screenshot 2023-03-03 at 19.29.00.png';
  const BLANKS: FakeTerminalOptions['paths'] = {
    ...PATHS,
    // The name as macOS writes it: U+202F before the time.
    [SHOT.replace(' 19.29', '\u202f19.29')]: {
      kind: 'file',
      place: null,
      image: true,
    },
  };
  const LINE = `I saved it to ${SHOT}, then resized it.`;
  /** A window's probe of LINE with the pointer on `19.29`. */
  const windowProbe = (request = 1, fallback: string | null = null): ModuleEvent => ({
    name: 'link-probe',
    detail: {
      pane: 1,
      request,
      text: LINE,
      hover: LINE.indexOf('19.29'),
      starts: [{ at: LINE.indexOf('~/'), kind: 'root' }],
      bases: [],
      views: ['plain'],
      fallback,
    },
  });

  it('a window’s probe asks findPath and hands the module the stretch; the place stays with the page', async () => {
    const s = await stand({ fake: { paths: BLANKS } });
    s.send(windowProbe());
    await settle(() => expect(s.module.linkAnswers).toHaveLength(1));
    const start = LINE.indexOf('~/');
    expect(s.module.linkAnswers[0]).toEqual({
      pane: 1,
      request: 1,
      answer: {
        found: true,
        kind: 'file',
        line: null,
        column: null,
        start,
        end: start + SHOT.length,
        view: 'plain',
        base: null,
        image: true,
      },
    });
    expect(methods(s)).toEqual(['terminal.findPath']);
    expect(s.backend.calls[0]!.params).toMatchObject({ text: LINE, hover: LINE.indexOf('19.29'), views: ['plain'] });
  });

  it('nothing there is `found: false`; too slow and errors are null (not kept)', async () => {
    const s = await stand({
      fake: { paths: BLANKS },
      backend: fake => {
        const walk = fake.findPath.bind(fake);
        return {
          findPath: (session, question) =>
            question.hover === 1 ? Promise.resolve({ found: false, reason: 'too-slow' }) : walk(session, question),
        };
      },
    });
    s.send({
      name: 'link-probe',
      detail: {
        ...(windowProbe(1) as { detail: object }).detail,
        text: 'see /gone/a b.txt',
        hover: 6,
        starts: [{ at: 4, kind: 'root' }],
      },
    } as ModuleEvent);
    s.send({
      name: 'link-probe',
      detail: {
        ...(windowProbe(2) as { detail: object }).detail,
        text: 'x/a b.txt',
        hover: 1,
        starts: [{ at: 0, kind: 'line' }],
      },
    } as ModuleEvent);
    await settle(() => expect(s.module.linkAnswers).toHaveLength(2));
    expect([...s.module.linkAnswers].sort((a, b) => a.request - b.request).map(a => a.answer)).toEqual([
      { found: false },
      null,
    ]);
  });

  it('a companion without findPath: stage 0’s path through resolvePath, none — not there', async () => {
    const s = await stand({ fake: { paths: BLANKS, findPath: false } });
    s.send(windowProbe(1, 'src/main.rs:12'));
    s.send(windowProbe(2, null));
    await settle(() => expect(s.module.linkAnswers).toHaveLength(2));
    expect([...s.module.linkAnswers].sort((a, b) => a.request - b.request).map(a => a.answer)).toEqual([
      { found: true, kind: 'file', line: 12, column: null },
      { found: false },
    ]);
    expect(methods(s)).toEqual(['terminal.resolvePath']);
  });

  it('opens with the base the path was found in; with another blank than the file’s name', async () => {
    const s = await stand({ fake: { paths: { ...BLANKS, 'docs/a b.txt': { kind: 'file', place: null } } } });
    s.send({ name: 'link-open', detail: { pane: 1, kind: 'path', target: 'a b.txt', action: 'reveal', base: 'docs' } });
    s.send(path(SHOT, 'editor'));
    await settle(() => expect(s.tabs).toHaveLength(1));
    expect(s.backend.calls.map(call => call.params)).toEqual([
      { session: s.session, text: 'a b.txt', action: 'reveal', base: 'docs' },
      { session: s.session, text: SHOT, action: 'editor' },
    ]);
    expect(s.tabs[0]).toMatch(/#\/projects\/open\//);
    expect(s.notices).toEqual([]);
  });
});

describe('images from a path (step 22, seam ImagePlacement)', () => {
  /** A PNG's signature: all the scripted companion reads to call the file an image. */
  const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const IMAGES: FakeTerminalOptions['images'] = {
    'docs/logo.png': { bytes: PNG, place: { project: 'p_abcdefgh23', path: 'docs/logo.png' } },
  };

  it('opens_viewer_tab: the companion’s image opens a new tab of the app on #/projects/images/<id>', async () => {
    const s = await stand({ fake: { images: IMAGES } });
    s.send(path('docs/logo.png'));
    await settle(() => expect(s.tabs).toEqual([`${APP}#/projects/images/i_aaaaaaaaab`]));
    expect(s.backend.calls).toEqual([
      { method: 'terminal.openPath', params: { session: s.session, text: 'docs/logo.png', action: 'editor' } },
    ]);
    expect(s.notices).toEqual([]);
  });

  it('terminal_notices: too large — the line with both sizes in MiB, the size rounded up; HEIC — the line with its name; no tab', async () => {
    const refusals: Array<[CompanionError, string]> = [
      [
        new CompanionError('too-large', 'too large', { size: 7_340_032, limit: 5_242_880 }),
        'This image is 7.0 MiB; images up to 5.0 MiB open in the browser. Show it in Finder from the menu.',
      ],
      // One byte over the limit: the size rounded up, never read as the limit itself.
      [
        new CompanionError('too-large', 'too large', { size: 5_242_881, limit: 5_242_880 }),
        'This image is 5.1 MiB; images up to 5.0 MiB open in the browser. Show it in Finder from the menu.',
      ],
      [new CompanionError('unsupported-image', 'heic', { format: 'heic' }), 'Chrome can’t show HEIC images.'],
      [new CompanionError('unsupported-image', 'tiff', { format: 'tiff' }), 'Chrome can’t show TIFF images.'],
    ];
    for (const [refusal, words] of refusals) {
      const s = await stand({ backend: () => ({ openPath: () => Promise.reject(refusal) }) });
      s.send(path('docs/logo.png'));
      await settle(() => expect(s.notices, refusal.code).toEqual([words]));
      expect(s.tabs).toEqual([]);
    }
    expect(TERMINAL_TEXT.images.tooLarge('7.0 MiB', '5.0 MiB', 'Finder')).toBe(refusals[0]![1]);
  });

  it('the companion’s own refusals of an image: a HEIC by its bytes, and a PNG over the limit', async () => {
    const heic = new TextEncoder().encode('\0\0\0\u0018ftypheic\0\0\0\0mif1heic');
    const big = new Uint8Array(5_242_881);
    big.set(PNG);
    const s = await stand({
      fake: { images: { 'shot.heic': { bytes: heic, place: null }, 'big.png': { bytes: big, place: null } } },
    });
    s.send(path('shot.heic'));
    s.send(path('big.png'));
    await settle(() => expect(s.notices).toHaveLength(2));
    expect([...s.notices].sort()).toEqual([
      'Chrome can’t show HEIC images.',
      'This image is 5.1 MiB; images up to 5.0 MiB open in the browser. Show it in Finder from the menu.',
    ]);
    expect(s.tabs).toEqual([]);
  });

  it('a probe of an image tells the module `image: true` (its menu says «Open image»)', async () => {
    const s = await stand({ fake: { images: IMAGES } });
    s.send(probe('docs/logo.png'));
    await settle(() =>
      expect(s.module.linkAnswers).toEqual([
        { pane: 1, request: 1, answer: { found: true, kind: 'file', line: null, column: null, image: true } },
      ]),
    );
  });
});

describe('the module’s options', () => {
  it('settings: set_links follows the position and the settings, once per change', async () => {
    const s = await stand();
    s.apply();
    s.apply();
    s.position.now = 'watch';
    s.apply();
    s.settings.now = { ...s.settings.now, pathClick: 'reveal', linksInText: false };
    s.apply();
    expect(s.module.linkOptions).toEqual([
      { plainText: true, paths: 'confirm', pathClick: 'editor' },
      { plainText: true, paths: 'copy-only', pathClick: 'editor' },
      { plainText: false, paths: 'copy-only', pathClick: 'reveal' },
    ]);
  });
});

describe('the gesture (seam LinkGesture)', () => {
  const keys = (held: Partial<ModifierState> & { altGraph?: boolean } = {}): ModifierState => ({
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...held,
    getModifierState: key => key === 'AltGraph' && !!held.altGraph,
  });
  const free = () => false;
  const taken = () => true;

  it('⌘ on a Mac, Ctrl elsewhere; with ⌥ / Alt the second gesture; Shift too where the program took the mouse', () => {
    const mac = modifierGesture(true);
    const other = modifierGesture(false);
    expect(mac.read(keys({ metaKey: true }), taken)).toEqual({ held: true, alternate: false, third: false });
    expect(mac.read(keys({ metaKey: true, altKey: true }), taken)).toEqual({
      held: true,
      alternate: true,
      third: false,
    });
    expect(mac.read(keys({ ctrlKey: true }), free)).toEqual({ held: false, alternate: false, third: false });
    expect(other.read(keys({ ctrlKey: true }), free)).toEqual({ held: true, alternate: false, third: false });
    expect(other.read(keys({ ctrlKey: true }), taken)).toEqual({ held: false, alternate: false, third: false });
    expect(other.read(keys({ ctrlKey: true, shiftKey: true }), taken)).toEqual({
      held: true,
      alternate: false,
      third: false,
    });
    expect(other.read(keys({ ctrlKey: true, shiftKey: true, altKey: true }), taken)).toEqual({
      held: true,
      alternate: true,
      third: false,
    });
    expect(other.read(keys({ metaKey: true }), free)).toEqual({ held: false, alternate: false, third: false });
  });

  it('third gesture: ⌘⇧ on a Mac; Ctrl+Shift elsewhere only while the program has not taken the mouse', () => {
    const mac = modifierGesture(true);
    const other = modifierGesture(false);
    expect(mac.read(keys({ metaKey: true, shiftKey: true }), taken)).toEqual({
      held: true,
      alternate: false,
      third: true,
    });
    expect(mac.read(keys({ metaKey: true, shiftKey: true, altKey: true }), free)).toEqual({
      held: true,
      alternate: true,
      third: false,
    });
    expect(other.read(keys({ ctrlKey: true, shiftKey: true }), free)).toEqual({
      held: true,
      alternate: false,
      third: true,
    });
    expect(other.read(keys({ ctrlKey: true, shiftKey: true, altKey: true }), free)).toEqual({
      held: true,
      alternate: true,
      third: false,
    });
    expect(other.read(keys({ shiftKey: true }), free)).toEqual({ held: false, alternate: false, third: false });
  });

  it('altgr_is_not_a_gesture: Ctrl and Alt that are AltGr hold nothing', () => {
    expect(modifierGesture(false).read(keys({ ctrlKey: true, altKey: true, altGraph: true }), free)).toEqual({
      held: false,
      alternate: false,
      third: false,
    });
  });

  it('the page’s keys tell the module as they change; blur and a hidden page let go', () => {
    const module = fakeModule();
    module.modes.set(1, MODE_MOUSE);
    let active = true;
    const undo = startLinkGesture({ win: window, gesture: modifierGesture(false), module, active: () => active });
    const key = (type: string, init: KeyboardEventInit) => window.dispatchEvent(new KeyboardEvent(type, init));
    key('keydown', { key: 'Control', ctrlKey: true });
    key('keydown', { key: 'Shift', ctrlKey: true, shiftKey: true });
    key('keydown', { key: 'Alt', ctrlKey: true, shiftKey: true, altKey: true });
    key('keyup', { key: 'Alt', ctrlKey: true, shiftKey: true });
    window.dispatchEvent(new Event('blur'));
    key('keydown', { key: 'Control', ctrlKey: true, shiftKey: true });
    document.dispatchEvent(new Event('visibilitychange'));
    // AltGr: a key with Ctrl and Alt whose AltGraph is down.
    const altGr = new KeyboardEvent('keydown', { key: 'AltGraph', ctrlKey: true, altKey: true, shiftKey: true });
    Object.defineProperty(altGr, 'getModifierState', { value: (name: string) => name === 'AltGraph' });
    window.dispatchEvent(altGr);
    active = false;
    key('keydown', { key: 'Control', ctrlKey: true, shiftKey: true });
    undo();
    key('keydown', { key: 'Control', ctrlKey: true, shiftKey: true });
    expect(module.linkModifiers).toEqual([
      // Ctrl alone over a program with the mouse is the program's.
      { held: true, alternate: false, third: false },
      { held: true, alternate: true, third: false },
      { held: true, alternate: false, third: false },
      { held: false, alternate: false, third: false },
      { held: true, alternate: false, third: false },
      { held: false, alternate: false, third: false },
    ]);
  });
});
