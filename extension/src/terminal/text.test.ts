import { desktopSystemOf } from './system';
import { fileManagerName, moduleTexts, TERMINAL_TEXT } from './text';
import en from '../i18n/locales/en/terminal.json';
import { describe, expect, it } from 'vitest';

describe('moduleTexts', () => {
  it('module_texts: every word of the group `module`, as the module draws it', () => {
    const texts = moduleTexts();
    expect(Object.keys(texts).sort()).toEqual(Object.keys(en.module).sort());
    expect(texts.newTab).toBe('New tab');
    expect(texts.watchPerson).toBe('Watching a session started in a terminal. Type there.');
  });

  it('leaves `{code}` in the line of an exited session: the module fills it', () => {
    expect(moduleTexts().endedExit).toBe(
      'Process exited with code {code}. Press Enter to start a new shell here, Esc to close.',
    );
  });

  it('file_manager_name: the menu’s item and the line of a failed reveal name this system’s file manager', () => {
    expect(desktopSystemOf({ userAgentData: { platform: 'macOS' }, platform: 'Win32' })).toBe('mac');
    expect(desktopSystemOf({ platform: 'Win32' })).toBe('windows');
    expect(desktopSystemOf({ userAgentData: { platform: 'Linux' } })).toBe('linux');
    expect(desktopSystemOf({ userAgentData: { platform: '' }, platform: 'MacIntel' })).toBe('mac');
    expect(moduleTexts('mac').menuShowInFileManager).toBe('Show in Finder');
    expect(moduleTexts('windows').menuShowInFileManager).toBe('Show in File Explorer');
    expect(moduleTexts('linux').menuShowInFileManager).toBe('Show in file manager');
    expect(TERMINAL_TEXT.links.revealFailed(fileManagerName('windows'))).toBe('Couldn’t show it in File Explorer.');
    expect(moduleTexts('linux').menuOpenLink).toBe('Open link');
  });
});
