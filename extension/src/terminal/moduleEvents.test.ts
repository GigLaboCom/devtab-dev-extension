import { TERMINAL_MODULE_EVENT, passOnModuleEvent } from './moduleEvents';
import { describe, expect, it } from 'vitest';
import type { ModuleEvent } from '@extension/terminal-wasm';

describe('passOnModuleEvent', () => {
  it('hands the module’s events to the page’s listeners in order, the detail as the module sent it', () => {
    const target = new EventTarget();
    const heard: ModuleEvent[] = [];
    target.addEventListener(TERMINAL_MODULE_EVENT, event => heard.push((event as CustomEvent<ModuleEvent>).detail));
    const copy: ModuleEvent = {
      name: 'clipboard-write',
      detail: { pane: 1, text: 'beta gamma\nsecond', reason: 'copy' },
    };
    const menu: ModuleEvent = { name: 'menu', detail: { open: true } };
    passOnModuleEvent(target, copy);
    passOnModuleEvent(target, menu);
    expect(heard).toEqual([copy, menu]);
  });
});
