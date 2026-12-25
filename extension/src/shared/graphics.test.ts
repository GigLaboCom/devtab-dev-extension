/**
 * A browser without graphics for the editor and the terminal (./graphics.ts): told only when it gives neither WebGL 2
 * nor WebGPU and the page is looked at; and a module's failures after its start, which reject nothing: heard until its
 * first frame.
 */
import { NoGraphicsError, requireGraphics, watchModuleStart } from './graphics';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

type Support = Parameters<typeof requireGraphics>[1];

/** The answers of the browser, one for each time it is asked (the last one from then on). */
const answers = (...said: Awaited<ReturnType<NonNullable<Support>>>[]) => {
  let at = 0;
  return vi.fn(async () => said[Math.min(at++, said.length - 1)]!);
};

describe('requireGraphics', () => {
  it('asks once where the editor can run, and rejects where the browser gives neither', async () => {
    const fine = answers(null);
    await expect(requireGraphics(window, fine)).resolves.toBeUndefined();
    expect(fine).toHaveBeenCalledTimes(1);
    await expect(requireGraphics(window, answers('graphics'))).rejects.toBeInstanceOf(NoGraphicsError);
  });

  it('leaves a browser without WebAssembly to the module’s own start, which says it', async () => {
    await expect(requireGraphics(window, answers('wasm'))).resolves.toBeUndefined();
  });

  it('a page in the background is not told so: it is asked again once shown', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const support = answers('graphics', null);
    let done = false;
    const asked = requireGraphics(window, support).then(() => (done = true));
    await new Promise(resolve => setTimeout(resolve));
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise(resolve => setTimeout(resolve));
    expect([done, support.mock.calls.length]).toEqual([false, 1]);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await asked;
    expect(support).toHaveBeenCalledTimes(2);
  });

  it('asked again once shown, a browser without graphics is still one', async () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const asked = requireGraphics(window, answers('graphics'));
    const said = expect(asked).rejects.toBeInstanceOf(NoGraphicsError);
    await new Promise(resolve => setTimeout(resolve));
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await said;
  });
});

describe('watchModuleStart', () => {
  const paragraph = (words: string): void => {
    const p = document.createElement('p');
    p.textContent = words;
    document.body.append(p);
  };
  /** An uncaught error of the page, as the browser reports it. */
  const uncaught = (error: unknown): void => void window.dispatchEvent(new ErrorEvent('error', { error }));
  const turn = () => new Promise(resolve => setTimeout(resolve));

  it('the module’s paragraph about its graphics is a browser without graphics; its canvas and its field are not', async () => {
    const failures: unknown[] = [];
    const stop = watchModuleStart(window, error => failures.push(error));
    document.body.append(document.createElement('canvas'), document.createElement('textarea'));
    await turn();
    expect(failures).toEqual([]);
    paragraph('Failed to initialize browser graphics: Limit ‘max_vertex_attributes’ …');
    await turn();
    expect(failures).toHaveLength(1);
    expect(failures[0]).toBeInstanceOf(NoGraphicsError);
    expect(String(failures[0])).toContain('max_vertex_attributes');
    stop();
  });

  it('a trap of the module is its failure, uncaught or in a rejection; another script’s error is not', () => {
    const failures: unknown[] = [];
    const stop = watchModuleStart(window, error => failures.push(error));
    const trap = new WebAssembly.RuntimeError('unreachable');
    uncaught(new TypeError('not the module'));
    expect(failures).toEqual([]);
    uncaught(trap);
    window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: trap }));
    expect(failures).toEqual([trap, trap]);
    stop();
  });

  it('hears nothing after the first frame', async () => {
    const failures: unknown[] = [];
    watchModuleStart(window, error => failures.push(error))();
    paragraph('Failed to initialize browser graphics');
    // Somebody listens still: an error nobody hears would be the test run's own.
    const heard = vi.fn();
    window.addEventListener('error', heard, { once: true });
    uncaught(new WebAssembly.RuntimeError('unreachable'));
    await turn();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(failures).toEqual([]);
  });
});
