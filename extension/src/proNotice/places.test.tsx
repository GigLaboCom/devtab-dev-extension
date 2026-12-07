/**
 * Every place of the list (./features.ts) on its own page part, in the free edition, in both variants of seam
 * `ProNotice`: the quiet line says the place's sentence word for word with nothing else (the page as it was); the
 * popover keeps the sentence and adds the «Pro» button whose popover says what the feature is — with no action where
 * the build's way leads nowhere, with it where it leads to Settings → Plan. Automatic copying: absent in the quiet line,
 * a row with its switch off and inactive in the popover. The opened file's place is drawn on the Projects page in
 * app/projects/openedFiles.test.tsx, the settings search's in ./popoverBuild.test.tsx.
 */
import { popover } from './popover';
import { POPOVER_TEXT } from './popoverText';
import { ProNoticeProvider } from './ProNotice';
import { quietLine } from './quietLine';
import { IndentIndicator } from '../app/editor/IndentIndicator';
import { HistoryPage } from '../app/history/HistoryPage';
import { HistorySettings } from '../app/history/HistorySettings';
import { ToolHistoryPanel } from '../app/history/ToolHistoryPanel';
import { BLOCK_RENDERERS } from '../app/settings/blocks';
import { EditorSettingsGroup } from '../app/settings/EditorSettingsGroup';
import { fixedSource } from '../edition/fixed';
import { countingDetector } from '../editorSettings/detect';
import { builtInSet } from '../editorSettings/model';
import { noEditorProfiles } from '../editorSettings/profilesStore';
import { noProjectEditorSettings } from '../editorSettings/project';
import { effectiveEditorSettings } from '../editorSettings/resolve';
import { memoryEditorArea, memoryEditorSettings } from '../editorSettings/storage';
import { memoryHistoryHost } from '../history/behaviors';
import { toPlan } from '../purchase/toPlan';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { BlockContext } from '../app/settings/blocks';
import type { ProFeatureId } from './features';
import type { ProNoticeVariant } from './notice';
import type { ReactElement, ReactNode } from 'react';

// The page's lazy code is loaded before the tests: the waits count turns of the page, not a module's first load.
beforeAll(() => preloadPage(), PRELOAD_LIMIT);

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const TOOLS = [{ id: 'probe', title: 'Probe', history: { kinds: [], schema: 1, records: 'test', never: 'test' } }];
const freeHost = () => memoryHistoryHost(TOOLS, fixedSource('free'));

/** The way of a build whose edition source is `id` (toPlan: Settings → Plan only with a licence). */
const wayOf = (id: 'fixedFree' | 'licensed') => {
  const navigate = vi.fn();
  return { purchase: toPlan({ source: { id }, navigate }), navigate };
};

const drawIn = (variant: ProNoticeVariant, id: 'fixedFree' | 'licensed', node: ReactNode) => {
  const way = wayOf(id);
  render(<ProNoticeProvider value={{ variant, purchase: way.purchase }}>{node}</ProNoticeProvider>);
  return way;
};

const features = (on: boolean): BlockContext['features'] => ({
  history: on,
  automaticCopying: on,
  editorProfiles: on,
  projectEditorSettings: on,
});
const block = (id: 'editor-projects' | 'tools'): ReactElement => (
  <>{BLOCK_RENDERERS[id]({ features: features(false), history: freeHost() } as unknown as BlockContext)}</>
);

const effective = effectiveEditorSettings({
  profile: builtInSet(),
  language: 'toml',
  detected: null,
  project: null,
  file: null,
});
const Indicator = (): ReactElement => (
  <IndentIndicator
    effective={effective}
    choice={null}
    languageLabel="TOML"
    onChoose={() => undefined}
    open
    settingsHref="#/settings/editor"
    project={{ included: false, deciding: [], problem: null }}
  />
);

/** Each place: what draws it, the element its sentence stands in, the sentence, its feature. */
const PLACES: ReadonlyArray<{
  name: string;
  node: () => ReactElement;
  at: () => Promise<Element>;
  line: string;
  feature: ProFeatureId;
}> = [
  {
    name: 'the line under a tool’s title',
    node: () => {
      const host = freeHost();
      return <ToolHistoryPanel host={host} source={host.sources[0]!} onOpen={() => undefined} />;
    },
    at: async () => (await settle(() => screen.getByRole('status'))).querySelector('span')!,
    line: 'History is part of Pro: nothing is kept.',
    feature: 'history',
  },
  {
    name: 'the History section',
    node: () => <HistoryPage host={freeHost()} />,
    at: async () =>
      (await settle(() => screen.getByRole('heading', { name: 'History' }))).parentElement!.querySelector('p')!,
    line: 'History is part of Pro. Nothing you do in the tools is kept in this version.',
    feature: 'history',
  },
  {
    name: 'Settings → History & data',
    node: () => <HistorySettings host={freeHost()} />,
    at: async () =>
      (await settle(() => screen.getByRole('heading', { name: 'History' }))).parentElement!.querySelector('p')!,
    line: 'History is part of Pro. Nothing you do in the tools is kept in this version.',
    feature: 'history',
  },
  {
    name: 'Settings → Editor, where the profiles would be',
    node: () => (
      <EditorSettingsGroup
        behaviors={{
          store: memoryEditorSettings(memoryEditorArea()),
          detector: countingDetector,
          profiles: noEditorProfiles,
          projectSettings: noProjectEditorSettings,
        }}
      />
    ),
    at: () => settle(() => document.querySelector('[data-editor-profiles="excluded"]')!),
    line: 'Profiles are part of Pro.',
    feature: 'editorProfiles',
  },
  {
    name: 'Settings → Editor → In a project: a project’s own profile',
    node: () => block('editor-projects'),
    at: async () => document.querySelector('[data-setting="project-profile"] .kit-settings-hint')!,
    line: 'Profiles are part of Pro.',
    feature: 'editorProfiles',
  },
  {
    name: 'Settings → Editor → In a project: a project’s .editorconfig',
    node: () => block('editor-projects'),
    at: async () => document.querySelector('[data-setting="editorconfig"] .kit-settings-hint')!,
    line: 'A project’s own settings are part of Pro.',
    feature: 'projectEditorSettings',
  },
  {
    name: 'the popup of the indent indicator at a project’s file',
    node: () => <Indicator />,
    at: async () => (await settle(() => screen.getByRole('dialog'))).querySelector('[data-project-note="excluded"]')!,
    line: 'Settings from a project’s .editorconfig are part of Pro.',
    feature: 'projectEditorSettings',
  },
];

describe.each(PLACES)('$name', ({ node, at, line, feature }) => {
  const title = POPOVER_TEXT.features[feature].title;

  it('quiet line: the sentence, word for word, and nothing else', async () => {
    drawIn(quietLine, 'fixedFree', node());
    const element = await at();
    expect(element.textContent).toBe(line);
    expect(element.querySelector('button, a, input')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Pro:/ })).toBeNull();
  });

  it('popover, fixed edition: the sentence and «Pro»; its popover says what it is, with no action', async () => {
    drawIn(popover, 'fixedFree', node());
    const element = await at();
    expect(element.textContent).toBe(`${line} Pro`);
    const trigger = within(element as HTMLElement).getByRole('button', { name: `Pro: ${title}` });
    await act(async () => fireEvent.click(trigger));
    const dialog = await settle(() => screen.getByRole('dialog', { name: title }));
    expect(dialog.textContent).toContain(POPOVER_TEXT.features[feature].sentence);
    expect(within(dialog).queryAllByRole('button')).toEqual([]);
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' }));
    await settle(() => expect(screen.queryByRole('dialog', { name: title })).toBeNull());
    await settle(() => expect(document.activeElement).toBe(trigger));
  });

  it('popover, with a licence: the action goes to the plans in Settings → Pro', async () => {
    const way = drawIn(popover, 'licensed', node());
    const element = await at();
    await act(async () =>
      fireEvent.click(within(element as HTMLElement).getByRole('button', { name: `Pro: ${title}` })),
    );
    const dialog = await settle(() => screen.getByRole('dialog', { name: title }));
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: POPOVER_TEXT.action })));
    expect(way.navigate).toHaveBeenCalledExactlyOnceWith('#/settings/plan/plans');
  });
});

describe('the indent indicator’s popup holds the popover inside its own', () => {
  it('Escape closes the Pro popover only; the indicator’s popup stays, with the focus on «Pro»', async () => {
    drawIn(popover, 'fixedFree', <Indicator />);
    const popup = await settle(() => screen.getByRole('dialog', { name: 'Indentation of this file' }));
    const trigger = within(popup).getByRole('button', { name: 'Pro: Settings from .editorconfig' });
    await act(async () => fireEvent.click(trigger));
    await settle(() => screen.getByRole('dialog', { name: 'Settings from .editorconfig' }));
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' }));
    await settle(() => expect(screen.queryByRole('dialog', { name: 'Settings from .editorconfig' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Indentation of this file' })).toBeTruthy();
    await settle(() => expect(document.activeElement).toBe(trigger));
  });
});

describe('automatic copying in Settings → General', () => {
  it('quiet line, nowhere to buy: the row with its switch off and inactive, no link', () => {
    drawIn(quietLine, 'fixedFree', block('tools'));
    const toggle = screen.getByRole('switch', { name: 'Copy automatically after generating' });
    expect(toggle.hasAttribute('disabled')).toBe(true);
    expect(document.querySelector('[data-pro-link]')).toBeNull();
  });

  it('quiet line, with a licence: the «Pro» link beside the row goes to the plans (pro-entry)', async () => {
    const way = drawIn(quietLine, 'licensed', block('tools'));
    const link = document.querySelector<HTMLButtonElement>(
      '[data-settings="tools"] [data-pro-link="automaticCopying"]',
    )!;
    expect(link.textContent).toBe('Pro');
    await act(async () => fireEvent.click(link));
    expect(way.navigate).toHaveBeenCalledExactlyOnceWith('#/settings/plan/plans');
  });

  it('popover: the row with its switch off and inactive, and «Pro» beside it; nothing is written', async () => {
    drawIn(popover, 'licensed', block('tools'));
    const row = document.querySelector('[data-settings="tools"] [data-pro-excluded]')!;
    const toggle = within(row as HTMLElement).getByRole('switch', { name: 'Copy automatically after generating' });
    expect(toggle.hasAttribute('disabled')).toBe(true);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    await act(async () =>
      fireEvent.click(within(row as HTMLElement).getByRole('button', { name: 'Pro: Automatic copying' })),
    );
    expect((await settle(() => screen.getByRole('dialog', { name: 'Automatic copying' }))).textContent).toContain(
      'Automatic copying is part of Pro.',
    );
  });
});
