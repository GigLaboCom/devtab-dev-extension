/** The visitor's code font on a tool's frame (codeFont.ts): what the frame wears, what an editor's frame reads back. */
import {
  CODE_SIZE,
  codeFontOf,
  codeFonts,
  editorCodeFont,
  normalizeCodeFont,
  watchCodeFont,
  wearCodeFont,
} from './codeFont';
import { describe, expect, it, vi } from 'vitest';

describe('the code font on a web page', () => {
  it('offers the six fonts, JetBrains Mono first, and bounds the size as the editor does', () => {
    expect(codeFonts.map(font => font.id)).toEqual([
      'jetbrains-mono',
      'ibm-plex-mono',
      'fira-code',
      'source-code-pro',
      'cascadia-code',
      'hack',
    ]);
    expect(CODE_SIZE).toEqual({ default: 13, min: 8, max: 32 });
    expect(normalizeCodeFont({})).toEqual({ family: 'jetbrains-mono', size: 13, ligatures: false });
    expect(normalizeCodeFont({ family: 'comic-mono', size: 99, ligatures: 'yes' as unknown as boolean })).toEqual({
      family: 'jetbrains-mono',
      size: 13,
      ligatures: false,
    });
    expect(normalizeCodeFont({ family: 'hack', size: 15.6, ligatures: true })).toEqual({
      family: 'hack',
      size: 16,
      ligatures: true,
    });
  });

  it('is worn by the frame — attributes, variables, a face of its own on the page — and taken off again', async () => {
    const frame = document.body.appendChild(document.createElement('div'));
    const seen: unknown[] = [];
    watchCodeFont(frame, choice => seen.push(choice));
    wearCodeFont(frame, { family: 'fira-code', size: 16, ligatures: true });
    expect(frame.dataset).toMatchObject({ codeFont: 'fira-code', codeSize: '16', codeLigatures: 'on' });
    expect(frame.style.getPropertyValue('--font-mono')).toBe("'dt-code-fira-code', ui-monospace, monospace");
    expect(frame.style.getPropertyValue('--text-code')).toBe('16px');
    expect(frame.style.getPropertyValue('--text-code--line-height')).toBe('25px');
    expect(codeFontOf(frame)).toEqual({ family: 'fira-code', size: 16, ligatures: true });
    await vi.waitFor(() => expect(seen.at(-1)).toEqual({ family: 'fira-code', size: 16, ligatures: true }));
    wearCodeFont(frame, null);
    expect(codeFontOf(frame)).toBeNull();
    expect(frame.style.getPropertyValue('--font-mono')).toBe('');
    await vi.waitFor(() => expect(seen.at(-1)).toBeNull());
  });

  it("gives the editor the family and the file's bytes, none for its own font", async () => {
    const load = vi.fn(async (id: string) =>
      id === 'jetbrains-mono' ? { family: 'JetBrains Mono' } : { family: 'Hack', bytes: new Uint8Array(4) },
    );
    expect(await editorCodeFont(null, load)).toEqual({ family: 'JetBrains Mono', ligatures: false });
    expect(await editorCodeFont({ family: 'hack', size: 14, ligatures: false }, load)).toEqual({
      family: 'Hack',
      bytes: new Uint8Array(4),
      ligatures: false,
      size: 14,
    });
    expect(load).toHaveBeenCalledTimes(1);
  });
});
