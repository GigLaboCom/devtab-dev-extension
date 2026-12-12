/**
 * A tool on a web page: the one entry of the bundle scripts/tool-web.mjs builds for the product site. The page renders
 * its own static text first (the tool page of D74) and calls `mount` when the visitor comes near the tool; `mount`
 * loads that tool's chunk and its words in the page's language and draws the tool's own component — the extension's,
 * unchanged — into a frame of its own inside the element the page hands:
 *
 *   <element>                      the page's slot; the page keeps its static fallback beside it until `ready`
 *     <div class="dt-live" data-theme="default-light" data-mode="light" data-tool="json">
 *       <div class="dt-live-app">  the React root: the tool's body (options, panes, messages), no title — the page has it
 *       <div class="dt-live-layers">  the floating layers (Select's list, tooltips): @workspace/ui/portal-container
 *
 * The frame carries the tokens of @workspace/dna and the stylesheet built beside this module (live.css, scoped to
 * `.dt-live` by scope.mjs): the page's styles do not reach into the tool, and the tool's do not leak out. The faces are
 * the page's own (the stylesheet names none), so the tool reads as part of the page.
 *
 * The host is webHost (host.ts): the page's language, memory only, no navigation, no automatic copying.
 *
 * The page's worked example is made again in the tool the way the extension's tour made it — the steps from the tool's
 * defaults, taken as a person takes them (replay.ts) — not handed to the tool as its `input`.
 *
 * The page may lay the tool over the whole window and back (`expandable`, expand.ts): the tool stays where it was drawn,
 * with its state.
 *
 * The contract with the page is this module's exports, versioned by LIVE_CONTRACT; the site reads it from the bundle's
 * manifest (scripts/tool-web.mjs) and checks the number.
 */
import { wearCodeFont } from './codeFont';
import { webHost } from './host';
import { replay } from './replay';
import { webToolIds, WEB_TOOLS } from './tools';
import { matchLocale, SOURCE_LOCALE } from '@workspace/i18n/languages';
import { whenTextReady } from '@workspace/i18n/text';
import { PortalContainer } from '@workspace/ui/portal-container';
import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { CodeFontChoice } from './codeFont';
import type { LiveStep } from './replay';

export type { LiveStep, LiveTarget } from './replay';
export { CODE_SIZE, codeFontFile, codeFonts } from './codeFont';
export type { CodeFontChoice } from './codeFont';
export { expandable } from './expand';
export type { ExpandOptions, Expandable } from './expand';

/**
 * The version of what a page may rely on here: `mount`, its options and what it returns, and `expandable`. 2: the page's
 * example comes as the steps that made it (`steps`), no longer as the tool's `input`. 3: `expandable` — the tool over
 * the whole window and back, nothing moved in the document (expand.ts). 4: the visitor's code font (D94) — `codeFont`
 * on `mount`, `setCodeFont` on the tool, the list `codeFonts` and `CODE_SIZE` (codeFont.ts).
 */
export const LIVE_CONTRACT = 4;

/** The tools this bundle can mount. */
export const tools: readonly string[] = webToolIds();

export type LiveMode = 'light' | 'dark';

export interface LiveOptions {
  /** The tool's id (`json`); one of `tools`. */
  tool: string;
  /** The page's language: a BCP 47 tag (`pt-BR`) or Chrome's code (`pt_BR`); one the tools do not speak reads English. */
  locale: string;
  /** The page's mode; the tool wears the extension's default light or dark theme. Light when absent. */
  mode?: LiveMode;
  /**
   * The page's worked example, as the steps of the extension's tour that made it from the tool's defaults (replay.ts):
   * taken in the tool once it is drawn, before `mount` resolves. Absent: the tool starts as it opens. The tool's `input`
   * (the start page's hand-over, which may open it in another mode) is never used here.
   */
  steps?: readonly LiveStep[];
  /**
   * The visitor's code font (D94): family, size, ligatures (codeFont.ts), worn by the tool's code from the first render.
   * Absent: the page's own faces, as before.
   */
  codeFont?: CodeFontChoice;
}

export interface LiveTool {
  /** Follows the page's light or dark switch. */
  setMode(mode: LiveMode): void;
  /** Follows the visitor's code font; `null` — the page's own faces again. */
  setCodeFont(choice: CodeFontChoice | null): void;
  /** Takes the tool off the page. */
  unmount(): void;
}

const THEMES: Record<LiveMode, string> = { light: 'default-light', dark: 'default-dark' };

const wear = (frame: HTMLElement, mode: LiveMode): void => {
  frame.dataset.theme = THEMES[mode];
  frame.dataset.mode = mode;
};

/**
 * Draws the tool into `element` and takes the example's `steps` in it. Resolves once the tool is on the page (its chunk
 * and its words loaded, the first render committed, the steps taken); rejects on a tool this bundle does not carry or a
 * chunk that does not load — the page then keeps its static fallback. A step that cannot be taken (its place does not
 * come) is said in the console and ends the replay; the tool is on the page all the same.
 */
export const mount = async (element: HTMLElement, options: LiveOptions): Promise<LiveTool> => {
  const tool = WEB_TOOLS[options.tool];
  if (!tool) throw new Error(`This bundle does not carry the tool "${options.tool}" (it has ${tools.join(', ')}).`);
  const locale = matchLocale(options.locale) ?? SOURCE_LOCALE;
  const host = webHost(locale);
  const [{ default: Tool }] = await Promise.all([tool.load(), host.settings.readyFor(tool.id)]);
  // The tool's chunk has registered its words and the kit's: load them in the page's language before the first render,
  // so the tool never shows English first.
  await whenTextReady(locale);

  const frame = document.createElement('div');
  frame.className = 'dt-live';
  frame.dataset.tool = tool.id;
  wear(frame, options.mode ?? 'light');
  wearCodeFont(frame, options.codeFont);
  const app = document.createElement('div');
  app.className = 'dt-live-app';
  const layers = document.createElement('div');
  layers.className = 'dt-live-layers';
  frame.append(app, layers);
  element.append(frame);

  const root = createRoot(app, { identifierPrefix: `dt-${tool.id}-` });
  flushSync(() =>
    root.render(
      <StrictMode>
        <PortalContainer container={layers}>
          <section data-slot="tool-page" className="kit-tool-page">
            <Tool host={host} />
          </section>
        </PortalContainer>
      </StrictMode>,
    ),
  );
  if (options.steps?.length) {
    try {
      await replay(frame, options.steps);
    } catch (error) {
      // eslint-disable-next-line no-console -- the page's own console: where a site developer reads why
      console.warn(`The example of ${tool.id} was not made again in the tool.`, error);
    }
  }
  return {
    setMode: mode => wear(frame, mode),
    setCodeFont: choice => wearCodeFont(frame, choice),
    unmount: () => {
      root.unmount();
      frame.remove();
    },
  };
};
