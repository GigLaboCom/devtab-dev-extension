/**
 * The scratches on a web page (scratches.ts, scratchesPage.tsx) in jsdom, without the editor's module: the contract;
 * the extension's Scratches group drawn with the web's copy (where they are kept said in its place of the extension's
 * lines about sync); a new scratch made from the language's popup and opened in the editor's frame of this module;
 * the page's own addresses, written in place (no entry of the session history), and an anchor of the page left alone;
 * a scratch deleted from its bar going back to the list; the frame of the scratches dressed in the page's mode.
 */
import { SCRATCHES_CONTRACT, SCRATCHES_DATABASE, SCRATCHES_FACTS, SCRATCHES_NEEDS, mountScratches } from './scratches';
import { drawScratches, scratchOf } from './scratchesPage';
import { LANGUAGES } from '@src/compare/languages';
import { memoryScratches } from '@src/projects/scratch/storage';
import { SCRATCH_MAX_CHARS, SCRATCH_MAX_COUNT } from '@src/projects/scratch/store';
import { SCRATCHES_DB } from '@src/projects/scratch/webStorage';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ScratchReplica } from '@src/projects/scratch/storage';

beforeEach(() => {
  history.replaceState(null, '', '/scratches/');
});

afterEach(async () => {
  cleanup();
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
  const { setLocale } = await import('@workspace/i18n/text');
  await setLocale('en');
});

const draw = async (replica: ScratchReplica, locale = 'en') => {
  const element = document.body.appendChild(document.createElement('div'));
  const drawn = await drawScratches(element, { locale, mode: 'light', viewerDoc: '<!doctype html><p>editor', replica });
  return { element, drawn };
};

const frameOf = (element: HTMLElement) => element.querySelector<HTMLIFrameElement>('iframe.kit-projects-frame');

describe('the contract', () => {
  it('is contract 2, asks the page for nothing but compiling wasm, and names the copy’s database', () => {
    expect(SCRATCHES_CONTRACT).toBe(2);
    expect(SCRATCHES_NEEDS).toEqual({ scriptSrc: ["'wasm-unsafe-eval'"] });
    expect(SCRATCHES_DATABASE).toBe(SCRATCHES_DB);
  });

  it('states the copy’s limits and the editor’s languages as the code has them', () => {
    expect(SCRATCHES_FACTS).toEqual({
      maxScratches: SCRATCH_MAX_COUNT,
      maxChars: SCRATCH_MAX_CHARS,
      languages: LANGUAGES.filter(l => l.id !== 'text').map(l => l.label),
    });
  });

  it('refuses a browser that keeps nothing for the page, and leaves the element as it was', async () => {
    const element = document.body.appendChild(document.createElement('div'));
    // jsdom has no IndexedDB.
    await expect(mountScratches(element, { locale: 'en' })).rejects.toThrow(/IndexedDB/);
    expect(element.childElementCount).toBe(0);
  });
});

describe('the page’s addresses', () => {
  it('a scratch is #/<id>, the list #/ or nothing; any other anchor is not the scratches’', () => {
    expect(scratchOf('#/s_abcdefghij')).toBe('s_abcdefghij');
    expect(scratchOf('')).toBeNull();
    expect(scratchOf('#/')).toBeNull();
    expect(scratchOf('#faq')).toBeUndefined();
    expect(scratchOf('#/projects/scratches/s_abcdefghij')).toBeUndefined();
  });
});

describe('the scratches drawn', () => {
  it('lists the scratches kept, and says where they are kept instead of the extension’s sync', async () => {
    const replica = memoryScratches();
    await replica.create('python', { name: 'probe', text: 'print(1)\n' });
    const { element, drawn } = await draw(replica);
    const live = element.querySelector<HTMLElement>('.dt-live')!;
    expect(live.dataset).toMatchObject({ tool: 'scratches', theme: 'default-light', mode: 'light' });
    await screen.findByText('probe.py');
    expect(screen.getByText('Kept in this browser, for this site only: nothing is sent anywhere.')).not.toBeNull();
    expect(screen.queryByText(/Settings/)).toBeNull();
    expect(screen.getByRole('link', { name: /probe\.py/ }).getAttribute('href')).toMatch(/^#\/s_[a-z2-7]{10}$/);
    drawn.setMode('dark');
    expect(live.dataset).toMatchObject({ theme: 'default-dark', mode: 'dark' });
    act(() => drawn.unmount());
    expect(element.childElementCount).toBe(0);
  });

  it('makes a scratch from the language’s popup and opens it in the editor’s frame, in place', async () => {
    const replica = memoryScratches();
    const { element } = await draw(replica);
    const before = history.length;
    fireEvent.click(await screen.findByRole('button', { name: /New scratch/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(await waitFor(() => within(dialog).getByRole('option', { name: /^Python/ })));
    await waitFor(() => expect(frameOf(element)).not.toBeNull());
    const [made] = (await replica.list()).scratches;
    expect(made?.language).toBe('python');
    expect(location.hash).toBe(`#/${made!.id}`);
    expect(history.length).toBe(before);
    expect(frameOf(element)!.getAttribute('srcdoc')).toBe('<!doctype html><p>editor');
    expect(await screen.findByRole('heading', { level: 3, name: 'scratch.py' })).not.toBeNull();
    // The way back is the page's list, followed in place.
    const back = screen.getByRole('link', { name: 'All scratches' });
    expect(back.getAttribute('href')).toBe('#/');
    fireEvent.click(back);
    await screen.findByRole('link', { name: /scratch\.py/ });
    expect(location.hash).toBe('');
    expect(location.pathname).toBe('/scratches/');
    expect(history.length).toBe(before);
  });

  it('opens the scratch the address names, and follows the address as it changes — not another anchor', async () => {
    const replica = memoryScratches();
    const made = await replica.create('json', { name: 'data', text: '{}' });
    if (!made.ok) throw new Error('not made');
    history.replaceState(null, '', `/scratches/#/${made.value.id}`);
    const { element } = await draw(replica);
    await waitFor(() => expect(frameOf(element)).not.toBeNull());
    history.replaceState(null, '', '/scratches/#faq');
    act(() => void window.dispatchEvent(new HashChangeEvent('hashchange')));
    expect(frameOf(element)).not.toBeNull();
    history.replaceState(null, '', '/scratches/#/');
    act(() => void window.dispatchEvent(new HashChangeEvent('hashchange')));
    await screen.findByRole('link', { name: /data\.json/ });
    expect(frameOf(element)).toBeNull();
  });

  it('a scratch chosen in the list gets the keyboard; one the address names as the page loads leaves it to the page', async () => {
    const replica = memoryScratches();
    const made = await replica.create('json', { name: 'data', text: '{}' });
    if (!made.ok) throw new Error('not made');
    history.replaceState(null, '', `/scratches/#/${made.value.id}`);
    const { element } = await draw(replica);
    /** Plays the editor's page, ready; resolves with what it was sent once the scratch's text is there. */
    const sent = async (): Promise<{ type: string }[]> => {
      await waitFor(() => expect(frameOf(element)?.contentWindow).toBeTruthy());
      const source = frameOf(element)!.contentWindow!;
      const inbox: { type: string }[] = [];
      source.postMessage = ((message: { type: string }) => void inbox.push(message)) as Window['postMessage'];
      act(
        () =>
          void window.dispatchEvent(
            new MessageEvent('message', { data: { type: 'viewer/ready' }, origin: location.origin, source }),
          ),
      );
      await waitFor(() => expect(inbox.some(m => m.type === 'viewer/show-file')).toBe(true));
      return inbox;
    };
    expect((await sent()).filter(m => m.type === 'viewer/set-editable')).toEqual([]);
    fireEvent.click(screen.getByRole('link', { name: 'All scratches' }));
    fireEvent.click(await screen.findByRole('link', { name: /data\.json/ }));
    expect((await sent()).filter(m => m.type === 'viewer/set-editable')).toEqual([
      { type: 'viewer/set-editable', side: 'new', editable: true, focus: true },
    ]);
  });

  it('deleting the open scratch asks first, then goes back to the list', async () => {
    const replica = memoryScratches();
    const made = await replica.create('text', { name: 'gone', text: 'x' });
    if (!made.ok) throw new Error('not made');
    history.replaceState(null, '', `/scratches/#/${made.value.id}`);
    await draw(replica);
    fireEvent.click(await screen.findByRole('button', { name: /Delete…/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await screen.findByText('No scratches yet.');
    expect((await replica.list()).scratches).toEqual([]);
    expect(location.hash).toBe('');
  });

  it('says the scratches’ words in the page’s language', async () => {
    const replica = memoryScratches();
    await draw(replica, 'ru');
    const title = (await screen.findByRole('heading', { level: 2 })).textContent;
    expect(title).not.toBe('Scratches');
    expect(title).toMatch(/[а-я]/i);
  });
});
