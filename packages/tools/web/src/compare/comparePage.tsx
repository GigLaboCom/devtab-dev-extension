/**
 * The page side of the comparison (compare.ts): the extension's «Compare code» page itself
 * (extension/src/app/sections/ComparePage.tsx) — its bar (the language, Swap sides, the changes counted), a bar over
 * each side (its name and badges, the indent indicator, Open, Paste, Copy, Save, Save as, Edit, Clear) and each side's
 * strip of the editor's buttons (Undo, Redo, Cut, Copy, Paste, Select all, Indent, Outdent, Find, Replace; Wrap long
 * lines, Show whitespace) — drawn into a frame of its own (`.dt-live`, as the other tools: compare.css, scoped) with the web's
 * behaviors in place of the extension's:
 *
 *   texts          the browser's file chooser and drops, as in the extension; nothing is handed over from elsewhere
 *   clipboard      the browser's (Paste asks the visitor's permission)
 *   examples       the extension's pairs, one per language
 *   saver          File System Access where the browser has it, a download otherwise; never a project's file
 *   editor         the editor's settings in the page's memory: the Default set, the indentation detected per text; no
 *                  profiles, no project settings, no completion and no way to Settings (the extension's)
 *   shortcuts      the page's own (⌘S and ⇧⌘S); none of the shell's
 *
 * The editor's page in the frame is `viewerDoc` (compare.ts: the frame of compareFrame.ts).
 */
import { ComparePage } from '@src/app/sections/ComparePage';
import { compareActions } from '@src/compare/actions';
import { navigatorClipboard } from '@src/compare/clipboard';
import { bundledExamples } from '@src/compare/examples';
import { chooseSaver } from '@src/compare/sideSaver';
import { browserTextSource } from '@src/compare/textSource';
import { countingDetector } from '@src/editorSettings/detect';
import { memoryEditorSettings } from '@src/editorSettings/storage';
import { setLocale, whenTextReady } from '@workspace/i18n/text';
import { PortalContainer } from '@workspace/ui/portal-container';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { CompareMode } from './compare';
import type { CompareBehaviors } from '@src/compare/behaviors';
import type { EditorSettingsBehaviors } from '@src/editorSettings/behaviors';

const THEMES: Record<CompareMode, string> = { light: 'default-light', dark: 'default-dark' };

export const wear = (frame: HTMLElement, mode: CompareMode): void => {
  frame.dataset.theme = THEMES[mode];
  frame.dataset.mode = mode;
};

/**
 * The web's behaviors of «Compare code» (see the head of this file). Not the extension's composition root
 * (compare/behaviors.ts): it names the companion's saver, which a web page has no use for.
 */
export const webCompareBehaviors = (win: Window = window): CompareBehaviors => ({
  texts: browserTextSource(win, () => []),
  clipboard: navigatorClipboard(win.navigator.clipboard),
  examples: bundledExamples(),
  saver: chooseSaver(win),
  // The browser's own confirmation, as the extension's (compare/behaviors.ts, windowConfirm).
  confirmDiscard: question => Promise.resolve(win.confirm(question)),
  actions: compareActions,
});

export const webEditorSettings = (): EditorSettingsBehaviors => ({
  store: memoryEditorSettings(),
  detector: countingDetector,
});

export interface DrawnCompare {
  /** The `.dt-live` frame: wears the page's mode. */
  frame: HTMLElement;
  /** The editor's frame. */
  viewer: HTMLIFrameElement;
  unmount(): void;
}

/**
 * Draws «Compare code» into `element`, its words in `locale`; the editor's frame loads `viewerDoc`. Synchronous once
 * the words are in: the editor's frame element exists when this resolves, and its document has not run yet.
 */
export const drawCompare = async (
  element: HTMLElement,
  options: { locale: string; mode: CompareMode; viewerDoc: string },
): Promise<DrawnCompare> => {
  // The page's language for the extension's words (compare, editor): every area is registered by now (imported above).
  await setLocale(options.locale);
  await whenTextReady(options.locale);
  const frame = document.createElement('div');
  frame.className = 'dt-live';
  frame.dataset.tool = 'text-diff';
  wear(frame, options.mode);
  const app = document.createElement('div');
  app.className = 'dt-live-app';
  const layers = document.createElement('div');
  layers.className = 'dt-live-layers';
  frame.append(app, layers);
  element.append(frame);
  const root = createRoot(app, { identifierPrefix: 'dt-compare-' });
  flushSync(() =>
    root.render(
      <PortalContainer container={layers}>
        <ComparePage
          behaviors={webCompareBehaviors()}
          editorSettings={webEditorSettings()}
          viewer={{ srcDoc: options.viewerDoc }}
          editorSettingsHref={null}
          titleLevel={3}
        />
      </PortalContainer>,
    ),
  );
  const viewer = app.querySelector<HTMLIFrameElement>('iframe.kit-compare-frame');
  if (!viewer) throw new Error('the Compare page drew no editor frame');
  return {
    frame,
    viewer,
    unmount: () => {
      root.unmount();
      frame.remove();
    },
  };
};
