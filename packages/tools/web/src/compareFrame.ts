/**
 * The editor in its frame (compare.ts): what the extension's editor page (extension/src/viewer/main.ts) does for
 * «Compare code», for a web page — the same module, started by the same host wrapper, given two texts to compare. What
 * the extension's page adds around it (its storage, its theme files, its shortcuts and drops, the strip's commands,
 * the focus guard against a page behind a modal) is the extension's and stays there; here the visitor has the editor
 * itself: both sides editable, compared again as they type.
 *
 * The texts it opens with are the example «Compare code» shows for plain text (extension/src/compare/examples/text),
 * so the page shows what the extension shows. The theme is gpui-kit's default light or dark one, by the page's mode.
 */
import after from '../../../../extension/src/compare/examples/text/after.txt.txt?raw';
import before from '../../../../extension/src/compare/examples/text/before.txt.txt?raw';
import { startReview } from '@extension/review-wasm/host';
import type { CompareMode } from './compare';
import type { ControllerHooks, ReviewController, RunOptions } from '@extension/review-wasm';

/** What the page hands the frame (on the frame element: the frame is of the page's origin). */
export interface FrameLink {
  /** The page's mode when the frame was made. */
  readonly mode: CompareMode;
  /** The module is compiled and running; its first frame should follow soon. */
  started(): void;
  /** The editor has drawn its first frame, with the texts in. */
  ready(editor: { setMode(mode: CompareMode): void }): void;
  /** The editor did not start. */
  failed(error: unknown): void;
  /** The visitor changed a text. */
  used(): void;
}

/** The example's texts, as «Compare code» names them for plain text. */
export const EXAMPLE = { path: 'after.txt', language: 'text', oldText: before, newText: after } as const;

type Start = (options: RunOptions, hooks: ControllerHooks) => Promise<ReviewController>;

/**
 * Which graphics the editor draws with. gpui-web tries WebGPU, then WebGL 2 — but when the browser has WebGPU and no
 * usable adapter (no GPU for it, a blocklisted driver, a headless browser), its WebGPU attempt has already taken the
 * canvas, and WebGL 2 then gets no context: nothing is drawn. So WebGPU is left to it only when an adapter comes;
 * otherwise it goes straight to WebGL 2.
 */
export const graphics = async (
  gpu: { requestAdapter(): Promise<unknown> } | undefined,
): Promise<'webgl' | undefined> => {
  if (!gpu) return 'webgl';
  try {
    return (await gpu.requestAdapter()) ? undefined : 'webgl';
  } catch {
    return 'webgl';
  }
};

/** Starts the editor in this frame for the page's link. */
export const runFrame = async (link: FrameLink, start: Start = startReview): Promise<void> => {
  let used = false;
  const fontSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  try {
    // The first frame may come before `start` hands the controller over: the page hears of it once both are there.
    let controller: ReviewController | null = null;
    let drawn = false;
    let told = false;
    const tell = () => {
      const editor = controller;
      if (!editor || !drawn || told) return;
      told = true;
      link.ready({ setMode: mode => editor.setTheme({ dark: mode === 'dark' }) });
    };
    const backend = await graphics((navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu);
    controller = await start(
      { dark: link.mode === 'dark', fontSize, ...(backend && { backend }) },
      {
        onEvent: event => {
          if (event.name === 'first-frame') {
            drawn = true;
            tell();
          } else if (event.name === 'shown' && event.shown.cause === 'edit' && !used) {
            used = true;
            link.used();
          }
        },
        // A call the module refused: nothing the visitor can act on; the editor goes on.
        // eslint-disable-next-line no-console -- the page's own console: where a site developer reads why
        onError: error => console.warn('The editor refused a call.', error),
      },
    );
    link.started();
    controller.compare(EXAMPLE);
    controller.setEditable('old', true);
    controller.setEditable('new', true);
    tell();
  } catch (error) {
    link.failed(error);
  }
};
