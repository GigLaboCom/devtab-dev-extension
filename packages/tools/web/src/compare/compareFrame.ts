/**
 * The editor in its frame (compare.ts): the extension's editor page (extension/src/viewer/) for a web page — the same
 * work (extension/src/viewer/run.ts: the messages of «Compare code», the commands of its strips, the keys and drops that
 * go up), the same module started by the same host wrapper. What the extension's page adds — its storage, its theme
 * files, the highlighter's build choice, its diagnostics — is the extension's and stays there: here the theme is
 * gpui-kit's default light or dark one, following the page's mode, and the module is the one with every language inside
 * (syntect).
 *
 * The page side of the frame is the extension's Compare page itself (comparePage.tsx): it sends the texts and the
 * commands as it does in the extension.
 */
import { editorCodeFont } from '../codeFont';
import { startReview } from '@extension/review-wasm/host';
import { runViewer } from '@src/viewer/run';
import { codeFontLoader } from '@workspace/dna/code-font-files';
import type { CodeFontChoice } from '../codeFont';
import type { CompareMode } from './compare';
import type { ControllerHooks, ReviewController, RunOptions } from '@extension/review-wasm';
import type { FromViewer } from '@src/shared/viewerProtocol';

/** What the page hands the frame (on the frame element: the frame is of the page's origin). */
export interface FrameLink {
  /** The page's mode now. */
  mode(): CompareMode;
  /** Calls `listener` whenever the page's mode changes. */
  onMode(listener: (mode: CompareMode) => void): void;
  /** The visitor's code font the page's frame wears (../codeFont.ts), or null for the editor's own. */
  codeFont(): Required<CodeFontChoice> | null;
  /** Calls `listener` whenever the visitor's code font changes. */
  onCodeFont(listener: (choice: Required<CodeFontChoice> | null) => void): void;
  /** The module is compiled and running; its first frame should follow soon. */
  started(): void;
  /** The editor has drawn its first frame. */
  ready(): void;
  /** The editor did not start. */
  failed(error: unknown): void;
  /** The visitor changed a text. */
  used(): void;
}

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

/** Runs the editor page in this frame for the page's link. */
export const runFrame = async (
  link: FrameLink,
  win: Window & typeof globalThis = window,
  start: Start = startReview,
): Promise<void> => {
  let used = false;
  try {
    const backend = await graphics((win.navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu);
    // The frame's document is of the page's origin (`srcdoc`): `window.origin` says it; its `location` is about:srcdoc.
    const origin = win.origin;
    const toParent = (message: FromViewer): void => {
      win.parent.postMessage(message, origin);
      if (message.type === 'viewer/ready') link.ready();
      else if (message.type === 'viewer/shown' && message.shown.cause === 'edit' && !used) {
        used = true;
        link.used();
      }
    };
    await runViewer({
      win,
      origin,
      toParent,
      watchTheme: async onTheme => {
        const wear = (mode: CompareMode) => onTheme(Promise.resolve({ dark: mode === 'dark' }));
        wear(link.mode());
        link.onMode(wear);
      },
      // The visitor's code font (D94): its file is this bundle's, fetched once per font.
      watchCodeFont: async onFont => {
        const load = codeFontLoader({ base: import.meta.url });
        const send = (choice: Required<CodeFontChoice> | null) => onFont(editorCodeFont(choice, load));
        send(link.codeFont());
        link.onCodeFont(send);
      },
      start: (options, hooks) => start({ ...options, ...(backend && { backend }) }, hooks),
    });
    link.started();
  } catch (error) {
    link.failed(error);
  }
};
