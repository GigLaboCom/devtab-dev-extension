/**
 * Seam `OnboardingReset` (./reset.ts): the root adds nothing in a build people get and only a development build reads
 * the panel by itself; the panel shows each onboarding's record as stored, «Reset» and «Reset all» remove them — and a
 * section's next visit is a real first visit again —, follows a change made elsewhere and sets the checks' switch.
 */
import { onboardingReset } from './index';
import { devPanel } from './devPanel';
import { DEV_PANEL_MARKERS, DEV_TEXT, recordTime } from './devText';
import { none } from './none';
import { OnboardingRecords } from './OnboardingRecords';
import { DEVELOPMENT_VARIANTS, parseVariants, withDevelopmentVariants, writtenChoice } from '../../build/variants';
import { OnboardingProvider } from '../app/onboarding/context';
import { Introductions } from '../app/onboarding/Introductions';
import { chromeOnboardingStore, ONBOARDING_KEY } from '../app/onboarding/store';
import { useOnboarding } from '../app/onboarding/useOnboarding';
import { AUTO_SHOW_KEY } from '../onboarding/onRequest';
import { idle, settle } from '../test/settle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OnboardingEntry } from '../app/onboarding/entries';
import type { OnboardingRecord } from '../app/onboarding/store';
import type { OnboardingAutoShow } from '../onboarding/autoShow';
import type { RecordsStorage } from './OnboardingRecords';
import type { ReactNode } from 'react';

const HERE = resolve(__dirname);
const SRC = resolve(HERE, '..');

afterEach(cleanup);

type Listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => void;

/** chrome.storage.local as a test holds it: get, set, remove and the change event, for the given keys only. */
const fakeStorage = (initial: Record<string, unknown> = {}) => {
  const data: Record<string, unknown> = structuredClone(initial);
  const listeners = new Set<Listener>();
  const emit = (keys: string[], before: Record<string, unknown>) => {
    const changes = Object.fromEntries(keys.map(k => [k, { oldValue: before[k], newValue: data[k] }]));
    for (const listener of [...listeners]) listener(changes, 'local');
  };
  const area = {
    get: vi.fn((keys: string | string[]) =>
      Promise.resolve(
        Object.fromEntries(
          [keys]
            .flat()
            .filter(k => k in data)
            .map(k => [k, structuredClone(data[k])]),
        ),
      ),
    ),
    set: vi.fn((items: Record<string, unknown>) => {
      const before = { ...data };
      Object.assign(data, structuredClone(items));
      emit(Object.keys(items), before);
      return Promise.resolve();
    }),
    remove: vi.fn((keys: string | string[]) => {
      const before = { ...data };
      for (const k of [keys].flat()) delete data[k];
      emit([keys].flat(), before);
      return Promise.resolve();
    }),
  };
  const onChanged = {
    addListener: (l: Listener) => void listeners.add(l),
    removeListener: (l: Listener) => void listeners.delete(l),
  };
  /** A change made by another page: the data moved, the event said so. */
  const elsewhere = (key: string, value: unknown) => {
    const before = { ...data };
    data[key] = structuredClone(value);
    emit([key], before);
  };
  return { data, area, onChanged, elsewhere, storage: { area, onChanged } as unknown as RecordsStorage };
};

const record = (outcome: OnboardingRecord['outcome'], step: number, card: string): OnboardingRecord => ({
  outcome,
  step,
  card,
  version: '0.2.0',
  at: new Date(2026, 11, 19, 14, 3, 7).getTime(),
});

const entry = (id: string, order: number, title: string): OnboardingEntry => ({
  id,
  order,
  title: () => title,
  replay: vi.fn(),
});
const ENTRIES = [
  entry('companion', 1, 'Companion'),
  entry('projects', 2, 'Projects'),
  entry('terminal', 3, 'Terminal'),
];

const firstVisit: OnboardingAutoShow = { id: 'firstVisit', firstVisit: () => Promise.resolve(true) };

const withEnvironment = (children: ReactNode, autoShow: OnboardingAutoShow = firstVisit) => (
  <OnboardingProvider value={{ autoShow }}>{children}</OnboardingProvider>
);

const row = (id: string) => document.querySelector(`[data-onboarding-record="${id}"]`) as HTMLElement;
const line = (id: string) => row(id).querySelector('[data-onboarding-record-line]')?.textContent;
const resetButton = (id: string) => within(row(id)).getByRole('button', { name: DEV_TEXT.reset });
const resetAll = () => screen.getByRole('button', { name: DEV_TEXT.resetAll });
const read = () => settle(() => expect(document.querySelector('[data-onboarding-records="read"]')).not.toBeNull());

describe('the root of the onboardings’ development panel', () => {
  it('adds nothing in the builds people get', () => {
    expect(onboardingReset).toBe(none);
    expect(none.Panel).toBeNull();
    expect(writtenChoice(resolve(HERE, 'index.ts'))).toBe('none');
  });

  it('is read by itself in a development build only; a pair given wins', () => {
    expect(DEVELOPMENT_VARIANTS.get('onboardingReset')).toBe(devPanel.id);
    for (const [part, variant] of DEVELOPMENT_VARIANTS)
      expect(
        ['ts', 'tsx'].some(ext => existsSync(resolve(SRC, part, `${variant}.${ext}`))),
        `${part}:${variant}`,
      ).toBe(true);
    expect(withDevelopmentVariants(undefined, false)).toBeUndefined();
    expect(withDevelopmentVariants('projects:withDemo', false)).toBe('projects:withDemo');
    expect(withDevelopmentVariants(undefined, true)).toBe('onboardingReset:devPanel');
    expect(withDevelopmentVariants('', true)).toBe('onboardingReset:devPanel');
    const demo = withDevelopmentVariants('projects:withDemo', true);
    expect(demo).toBe('projects:withDemo,onboardingReset:devPanel');
    expect(parseVariants(demo, SRC).get('onboardingReset')).toBe('devPanel');
    expect(withDevelopmentVariants('onboardingReset:none', true)).toBe('onboardingReset:none');
  });

  it('keeps its words apart, whole and plain, for build Check 24', () => {
    expect(DEV_PANEL_MARKERS.length).toBeGreaterThan(1);
    for (const marker of DEV_PANEL_MARKERS) {
      expect(marker.length).toBeGreaterThan(20);
      expect(marker).toMatch(/^[\x20-\x7e]+$/);
    }
  });
});

describe('Introductions with the development panel', () => {
  it('draws it under the introductions in a development build, and nothing as the root is written', async () => {
    const { storage } = fakeStorage();
    const withStorage = {
      id: 'test',
      Panel: (p: { entries: readonly OnboardingEntry[] }) => <OnboardingRecords {...p} storage={storage} />,
    };
    const { container, unmount } = render(withEnvironment(<Introductions entries={ENTRIES} reset={withStorage} />));
    await read();
    const intro = container.querySelector('[data-setting="about-introductions"]')!;
    const panel = container.querySelector('[data-onboarding-records]')!;
    expect(intro.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('heading', { name: DEV_TEXT.title })).toBeTruthy();
    unmount();

    const plain = render(withEnvironment(<Introductions entries={ENTRIES} />));
    expect(plain.container.querySelector('[data-setting="about-introductions"]')).not.toBeNull();
    expect(plain.container.querySelector('[data-onboarding-records]')).toBeNull();
    expect(plain.container.textContent).not.toContain(DEV_TEXT.title);
  });
});

describe('the onboardings’ records (development build)', () => {
  it('shows each record as stored — outcome, card, step, version, time — or «No record»; one no entry lists too', async () => {
    const { storage } = fakeStorage({
      [ONBOARDING_KEY]: {
        projects: record('skipped', 1, 'examples'),
        companion: record('finished', 3, 'done'),
        old: record('finished', 0, 'what'),
        broken: { outcome: 'maybe' },
      },
    });
    render(withEnvironment(<OnboardingRecords entries={ENTRIES} storage={storage} />));
    await read();
    const time = recordTime(new Date(2026, 11, 19, 14, 3, 7).getTime());
    expect(time).toBe('2026-12-19 14:03:07');
    expect(line('projects')).toBe(`skipped, card examples (step 2), version 0.2.0, ${time}`);
    expect(line('companion')).toBe(`finished, card done (step 4), version 0.2.0, ${time}`);
    expect(line('terminal')).toBe(DEV_TEXT.noRecord);
    expect(row('old').textContent).toContain(DEV_TEXT.unlisted('old'));
    expect(row('broken')).toBeNull();
    expect(row('projects').dataset.outcome).toBe('skipped');
    expect(row('terminal').dataset.outcome).toBe('none');
    expect((resetButton('terminal') as HTMLButtonElement).disabled).toBe(true);
    expect((resetButton('projects') as HTMLButtonElement).disabled).toBe(false);
    expect((resetAll() as HTMLButtonElement).disabled).toBe(false);
  });

  it('«Reset» removes that record alone; with the last one gone, the key goes', async () => {
    const s = fakeStorage({
      [ONBOARDING_KEY]: { projects: record('skipped', 1, 'examples'), terminal: record('finished', 2, 'tricks') },
    });
    render(withEnvironment(<OnboardingRecords entries={ENTRIES} storage={s.storage} />));
    await read();
    fireEvent.click(resetButton('projects'));
    await settle(() => expect(line('projects')).toBe(DEV_TEXT.noRecord));
    expect(Object.keys(s.data[ONBOARDING_KEY] as object)).toEqual(['terminal']);
    expect(line('terminal')).toContain('finished');

    fireEvent.click(resetButton('terminal'));
    await settle(() => expect(line('terminal')).toBe(DEV_TEXT.noRecord));
    expect(ONBOARDING_KEY in s.data).toBe(false);
    expect((resetAll() as HTMLButtonElement).disabled).toBe(true);
  });

  it('«Reset all» removes every record, the switch stays', async () => {
    const s = fakeStorage({
      [ONBOARDING_KEY]: { projects: record('skipped', 1, 'examples'), companion: record('finished', 3, 'done') },
      [AUTO_SHOW_KEY]: true,
      language: 'ru',
    });
    render(withEnvironment(<OnboardingRecords entries={ENTRIES} storage={s.storage} />));
    await read();
    fireEvent.click(resetAll());
    await settle(() => expect(line('companion')).toBe(DEV_TEXT.noRecord));
    expect(line('projects')).toBe(DEV_TEXT.noRecord);
    expect(s.data).toEqual({ [AUTO_SHOW_KEY]: true, language: 'ru' });
  });

  it('follows a record written elsewhere — an onboarding that ended in another tab', async () => {
    const s = fakeStorage();
    render(withEnvironment(<OnboardingRecords entries={ENTRIES} storage={s.storage} />));
    await read();
    expect(line('terminal')).toBe(DEV_TEXT.noRecord);
    s.elsewhere(ONBOARDING_KEY, { terminal: record('finished', 2, 'tricks') });
    await settle(() => expect(line('terminal')).toContain('finished, card tricks (step 3)'));
  });

  it('turns the checks’ switch on and off, and says which variant this build shows first visits by', async () => {
    const s = fakeStorage();
    render(withEnvironment(<OnboardingRecords entries={ENTRIES} storage={s.storage} />));
    await read();
    const toggle = screen.getByRole('switch', { name: DEV_TEXT.autoShow });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(document.getElementById('dev-onboarding-auto-show-hint')?.textContent).toBe(
      DEV_TEXT.autoShowHint('firstVisit'),
    );
    fireEvent.click(toggle);
    await settle(() => expect(s.data[AUTO_SHOW_KEY]).toBe(true));
    await settle(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    fireEvent.click(toggle);
    await settle(() => expect(AUTO_SHOW_KEY in s.data).toBe(false));
    await settle(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
  });

  it('makes the next visit a first visit again: the section shows its onboarding by itself', async () => {
    const s = fakeStorage({ [ONBOARDING_KEY]: { projects: record('skipped', 0, 'what') } });
    const store = chromeOnboardingStore({ area: s.area, onChanged: s.onChanged, version: () => '0.2.0' } as never);
    const Section = () => {
      const { shown, start } = useOnboarding('projects');
      useEffect(() => start(), [start]);
      return <p data-section="">{shown ? 'shown' : 'not shown'}</p>;
    };
    const visit = async () => {
      const view = render(
        <OnboardingProvider value={{ store, autoShow: firstVisit }}>
          <Section />
        </OnboardingProvider>,
      );
      // Enough turns for the record to be read and the seam to answer.
      await idle(10);
      const said = view.container.querySelector('[data-section]')?.textContent;
      view.unmount();
      return said;
    };
    expect(await visit()).toBe('not shown');

    render(withEnvironment(<OnboardingRecords entries={ENTRIES} storage={s.storage} />));
    await read();
    fireEvent.click(resetButton('projects'));
    await settle(() => expect(line('projects')).toBe(DEV_TEXT.noRecord));
    cleanup();

    expect(await visit()).toBe('shown');
  });
});
