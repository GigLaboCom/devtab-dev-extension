/**
 * A tool on a web page (live.tsx, host.ts) in jsdom: `mount` draws the tool's own component into a frame of its own,
 * in the page's language, starting from the page's example, with the page's mode; it refuses a tool the bundle does not
 * carry; and the host keeps nothing and copies nothing by itself.
 */
import { webHost } from './host';
import { LIVE_CONTRACT, mount, tools } from './live';
import { NOT_ON_THE_WEB } from './tools';
import { act, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

const slot = () => document.body.appendChild(document.createElement('div'));
const output = () => (document.getElementById('json-output') as HTMLTextAreaElement | null)?.value ?? null;

describe('mount', () => {
  it("carries every tool but those that stay off the web, in the tools' order, contract 1", () => {
    expect(LIVE_CONTRACT).toBe(1);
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

  it('draws the tool into a frame of its own, with the example as its input and the result beside it', async () => {
    const element = slot();
    const live = await act(() => mount(element, { tool: 'json', locale: 'en', input: '{"id":7,"ok":true}' }));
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
