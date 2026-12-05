import { moduleTexts } from './text';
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
});
