// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- the generated module's ambient types must enter every program that imports this file
/// <reference path="./glue.d.ts" />
/**
 * Loads the terminal module on the current page (the terminal page, its own document: gpui-web appends one canvas to
 * <body> and stretches it). The module's JS is a chunk of its own, loaded here and only here; the wasm (~10 MB) ships
 * as a separate file the page fetches from the extension itself (`?url`: never inlined, never remote).
 */
import { createTerminalModule } from './module';
import wasmUrl from '../pkg/terminal_wasm_bg.wasm?url';
import type { TerminalModule } from './module';

export const loadTerminalModule = async (): Promise<TerminalModule> => {
  const glue = await import('../pkg/terminal_wasm.js');
  await glue.default({ module_or_path: wasmUrl });
  return createTerminalModule(glue);
};
