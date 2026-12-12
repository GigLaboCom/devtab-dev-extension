/**
 * A tool on a web page (live.tsx, host.ts, replay.ts) in jsdom: `mount` draws the tool's own component into a frame of
 * its own, in the page's language, with the page's mode, and makes the page's example again by its tour's steps from
 * the tool's defaults — never as the start page's hand-over; it refuses a tool the bundle does not carry; and the host
 * keeps nothing and copies nothing by itself.
 */
import { webHost } from './host';
import { LIVE_CONTRACT, mount, tools } from './live';
import { NOT_ON_THE_WEB } from './tools';
import { act, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const slot = () => document.body.appendChild(document.createElement('div'));
const output = () => (document.getElementById('json-output') as HTMLTextAreaElement | null)?.value ?? null;
const valueOf = (label: string) =>
  [...document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input')].find(
    field =>
      [...(field.labels ?? [])].some(l => l.textContent?.trim() === label) ||
      field.getAttribute('aria-label') === label,
  )?.value;

describe('mount', () => {
  it("carries every tool but those that stay off the web, in the tools' order, contract 2", () => {
    expect(LIVE_CONTRACT).toBe(2);
    const folders = readdirSync(resolve(import.meta.dirname, '../../ui'), { withFileTypes: true })
      .filter(
        entry =>
          entry.isDirectory() && existsSync(resolve(import.meta.dirname, '../../ui', entry.name, 'src/definition.ts')),
      )
      .map(entry => entry.name);
    expect(Object.keys(NOT_ON_THE_WEB)).toEqual(['text-diff']);
    expect([...tools].sort()).toEqual(folders.filter(id => !(id in NOT_ON_THE_WEB)).sort());
    expect(tools[0]).toBe('json');
  });

  it('draws the tool into a frame of its own, with the example pasted into its input and the result beside it', async () => {
    const element = slot();
    const live = await act(() =>
      mount(element, {
        tool: 'json',
        locale: 'en',
        steps: [{ do: 'paste', at: { name: 'Input' }, text: '{"id":7,"ok":true}' }],
      }),
    );
    const frame = element.querySelector<HTMLElement>('.dt-live')!;
    expect(frame.dataset).toMatchObject({ tool: 'json', theme: 'default-light', mode: 'light' });
    expect(frame.querySelector('.dt-live-app [data-slot="tool-page"]')).not.toBeNull();
    expect(frame.querySelector('.dt-live-layers')).not.toBeNull();
    expect(output()).toBe('{\n  "id": 7,\n  "ok": true\n}');
    fireEvent.change(document.getElementById('json-input')!, { target: { value: '[1,2]' } });
    await waitFor(() => expect(output()).toBe('[\n  1,\n  2\n]'));
    act(() => live.setMode('dark'));
    expect(frame.dataset).toMatchObject({ theme: 'default-dark', mode: 'dark' });
    act(() => live.unmount());
    expect(element.querySelector('.dt-live')).toBeNull();
  });

  it('makes the example from the tool’s defaults, not as a hand-over: Base64 stays in Encode', async () => {
    // The page keeps its slot hidden until the tool is ready.
    const element = slot();
    element.hidden = true;
    await act(() =>
      mount(element, {
        tool: 'base64',
        locale: 'en',
        steps: [{ do: 'paste', at: { name: 'Input' }, text: 'subjects?_d' }],
      }),
    );
    await waitFor(() => expect(valueOf('Result')).toBe('c3ViamVjdHM/X2Q='));
    expect(element.querySelector('[role="radio"][aria-checked="true"]')?.textContent).toBe('Encode');
  });

  it('takes the steps before the example: a press, then a paste into the field it shows', async () => {
    const element = slot();
    await act(() =>
      mount(element, {
        tool: 'base64',
        locale: 'en',
        steps: [
          { do: 'click', at: { name: 'Decode', role: 'radio' } },
          { do: 'paste', at: { name: 'Input' }, text: 'YWRtaW46c2VjcmV0' },
        ],
      }),
    );
    await waitFor(() => expect(valueOf('Result')).toBe('admin:secret'));
  });

  it('says in the console when a step cannot be taken, and keeps the tool', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const element = slot();
      const mounting = mount(element, {
        tool: 'json',
        locale: 'en',
        steps: [{ do: 'click', at: { name: 'Nowhere' } }],
      });
      await vi.advanceTimersByTimeAsync(6000);
      await act(() => mounting);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('json'), expect.anything());
      expect(element.querySelector('.dt-live [data-slot="tool-page"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
      warn.mockRestore();
    }
  });

  it('speaks the page’s language, given as the page writes it (pt-BR)', async () => {
    const element = slot();
    await act(() => mount(element, { tool: 'json', locale: 'pt-BR', mode: 'dark' }));
    expect(element.textContent).toContain('Ordenar chaves');
    expect(element.querySelector<HTMLElement>('.dt-live')!.dataset.theme).toBe('default-dark');
  });

  it('refuses a tool it does not carry, and leaves the page as it was', async () => {
    const element = slot();
    await expect(mount(element, { tool: 'text-diff', locale: 'en' })).rejects.toThrow(
      /does not carry the tool "text-diff"/,
    );
    expect(element.childElementCount).toBe(0);
  });
});

describe('webHost', () => {
  it('copies nothing by itself, goes nowhere and speaks the language it was given', () => {
    const host = webHost('ru');
    expect(host.automaticCopying).toBe(false);
    expect(host.navigation).toBeUndefined();
    expect(host.locale?.get()).toBe('ru');
  });
});
