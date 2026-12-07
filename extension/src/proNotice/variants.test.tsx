/**
 * Seam `ProNotice` and its root: both variants pass the one contract (./contract.tsx); the root names the quiet line,
 * which — like the list — imports nothing of the popover, and the build's override reaches the root's one line. The
 * popover itself: a real button named after what it is about, a popover with the feature's words, Escape closing it
 * with the focus back on the button, the action only where the way towards buying Pro leads somewhere, and pressed,
 * the way asked with the feature and the place, the popover closed.
 */
import { proNotice } from './index';
import { ALL_PLACES, proNoticeContract, recordingPurchase } from './contract';
import { popover } from './popover';
import { POPOVER_TEXT } from './popoverText';
import { ProNotice, ProNoticeProvider } from './ProNotice';
import { quietLine } from './quietLine';
import { ROOT_LINE, parseVariants, writtenChoice } from '../../build/variants';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Purchase } from '../purchase/purchase';

const HERE = resolve(__dirname);
const SRC = resolve(HERE, '..');

/** What a module imports, by its import lines (type-only ones included). */
const importsOf = (file: string): string[] =>
  [...readFileSync(resolve(HERE, file), 'utf-8').matchAll(/^import [^;]*? from '([^']+)';$/gms)].map(m => m[1]!);

proNoticeContract(quietLine);
proNoticeContract(popover);

describe('the root of the Pro notices', () => {
  it('names the quiet line (D40: the page as it was)', () => {
    expect(proNotice).toBe(quietLine);
    expect(writtenChoice(resolve(HERE, 'index.ts'))).toBe('quietLine');
  });

  it('the quiet line and the list import nothing of the popover — a default build carries none of it', () => {
    for (const file of ['quietLine.tsx', 'ProLink.tsx', 'features.ts', 'notice.ts', 'index.ts'])
      expect(importsOf(file).filter(path => /popover/i.test(path))).toEqual([]);
    expect(importsOf('ProNotice.tsx').filter(path => /popover/i.test(path))).toEqual([]);
  });

  it('is switched by the build without editing it: DEVTAB_VARIANT=proNotice:popover', () => {
    expect(parseVariants('edition:fixedFree,proNotice:popover', SRC).get('proNotice')).toBe('popover');
    const switched = readFileSync(resolve(HERE, 'index.ts'), 'utf-8').replace(
      ROOT_LINE,
      (_all, _was: string, name: string) => `export { popover as ${name} } from './popover';`,
    );
    expect(switched).toContain("export { popover as proNotice } from './popover';");
  });

  it('in the quiet line every place ends with one «Pro» link to the plans where the way leads, none where not', () => {
    for (const [feature, place] of ALL_PLACES) {
      for (const leads of [true, false]) {
        const purchase = recordingPurchase(leads);
        const { container } = render(
          <ProNoticeProvider value={{ variant: quietLine, purchase }}>
            <ProNotice feature={feature} place={place as never} title="A setting" />
          </ProNoticeProvider>,
        );
        const focusable = container.querySelectorAll('button, a, input, [tabindex]');
        if (!leads) expect(focusable.length).toBe(0);
        else {
          expect(focusable.length).toBe(1);
          const link = focusable[0] as HTMLButtonElement;
          expect([link.textContent, link.getAttribute('aria-label')]).toEqual(['Pro', 'Pro: See the Pro plans']);
          fireEvent.click(link);
          expect(purchase.asked).toHaveBeenCalledExactlyOnceWith({ feature, place });
        }
        cleanup();
      }
    }
  });
});

describe('the popover', () => {
  afterEach(cleanup);

  const draw = (purchase: Purchase) =>
    render(
      <ProNoticeProvider value={{ variant: popover, purchase }}>
        <p data-place="">
          <ProNotice feature="history" place="tool-page" />
        </p>
      </ProNoticeProvider>,
    );

  it('the sentence stays, then a real button: the word «Pro», named after the feature, closed', () => {
    draw(recordingPurchase(false));
    const place = document.querySelector('[data-place]')!;
    expect(place.textContent).toBe('History is part of Pro: nothing is kept. Pro');
    const trigger = screen.getByRole('button', { name: 'Pro: Tool history' });
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger.textContent).toBe('Pro');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('tabindex')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens on a press: what it is, that it is part of Pro — and, where the way leads nowhere, no action', async () => {
    draw(recordingPurchase(false));
    const trigger = screen.getByRole('button', { name: 'Pro: Tool history' });
    await act(async () => fireEvent.click(trigger));
    const dialog = await settle(() => screen.getByRole('dialog', { name: 'Tool history' }));
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const words = POPOVER_TEXT.features.history;
    expect(dialog.textContent).toContain(words.about);
    expect(dialog.textContent).toContain(words.sentence);
    expect(dialog.getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
    expect(within(dialog).queryAllByRole('button')).toEqual([]);
  });

  it('Escape closes it and gives the focus back to the button', async () => {
    draw(recordingPurchase(true));
    const trigger = screen.getByRole('button', { name: 'Pro: Tool history' });
    act(() => trigger.focus());
    await act(async () => fireEvent.click(trigger));
    const dialog = await settle(() => screen.getByRole('dialog'));
    await settle(() => expect(dialog.contains(document.activeElement)).toBe(true));
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: 'Escape' }));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
    await settle(() => expect(document.activeElement).toBe(trigger));
  });

  it('closes when the page loses the focus (to an editor’s frame, whose presses never reach the page)', async () => {
    draw(recordingPurchase(false));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pro: Tool history' })));
    await settle(() => screen.getByRole('dialog'));
    await act(async () => window.dispatchEvent(new Event('blur')));
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('where the way leads somewhere: one action, which asks it with the feature and the place and closes', async () => {
    const purchase = recordingPurchase(true);
    draw(purchase);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Pro: Tool history' })));
    const dialog = await settle(() => screen.getByRole('dialog'));
    const actions = within(dialog).getAllByRole('button');
    expect(actions.map(b => b.textContent)).toEqual([POPOVER_TEXT.action]);
    await act(async () => fireEvent.click(actions[0]!));
    expect(purchase.asked).toHaveBeenCalledTimes(1);
    expect(purchase.asked).toHaveBeenCalledWith({ feature: 'history', place: 'tool-page' });
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('a place without a sentence (automatic copying) draws the button alone; a `line` place the sentence alone', () => {
    render(
      <ProNoticeProvider value={{ variant: popover, purchase: recordingPurchase(true) }}>
        <span data-a="">
          <ProNotice feature="automaticCopying" place="settings-general" />
        </span>
        <span data-b="">
          <ProNotice feature="editorProfiles" place="profile-refusal" />
        </span>
      </ProNoticeProvider>,
    );
    expect(document.querySelector('[data-a]')!.textContent).toBe('Pro');
    expect(screen.getByRole('button', { name: 'Pro: Automatic copying' })).toBeTruthy();
    // A `line` place: the sentence and its «Pro» link to the plans (pro-entry), no popover.
    expect(document.querySelector('[data-b]')!.textContent).toBe('profiles are part of Pro. Pro');
    expect(document.querySelector('[data-b] [data-pro-link]')).toBeTruthy();
  });
});
