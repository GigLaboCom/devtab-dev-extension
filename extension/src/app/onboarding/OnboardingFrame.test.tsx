import { OnboardingProvider } from './context';
import { OnboardingFrame, OnboardingPath } from './OnboardingFrame';
import { OnboardingCommand } from './parts';
import { memoryOnboardingStore } from './store';
import { ONBOARDING_TEXT } from './text';
import { settle } from '../../test/settle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OnboardingCard, OnboardingFrameProps } from './OnboardingFrame';
import type { OnboardingStore } from './store';

const T = ONBOARDING_TEXT.frame;

const CARDS: OnboardingCard[] = [
  { id: 'one', title: 'First thought', body: 'The first card.' },
  { id: 'two', title: 'Second thought', body: 'The second card, longer than the others in any language.' },
  { id: 'three', title: 'Third thought', body: 'The last card.' },
];

const show = (props: Partial<OnboardingFrameProps> = {}, store: OnboardingStore = memoryOnboardingStore()) => {
  const onFinish = vi.fn();
  const onSkip = vi.fn();
  const view = render(
    <OnboardingProvider value={{ store }}>
      <button type="button">Behind</button>
      <OnboardingFrame id="test" cards={CARDS} onFinish={onFinish} onSkip={onSkip} {...props} />
    </OnboardingProvider>,
  );
  return { view, store, onFinish, onSkip };
};

afterEach(cleanup);

const dialog = () => screen.getByRole('dialog');
/** The text of the elements an attribute names by id (`aria-labelledby`, `aria-describedby`). */
const named = (element: Element, attribute: string) =>
  (element.getAttribute(attribute) ?? '')
    .split(' ')
    .map(id => document.getElementById(id)?.textContent ?? '')
    .join(' ');
const title = () => named(dialog(), 'aria-labelledby');
const press = (name: string) => fireEvent.click(within(dialog()).getByRole('button', { name }));
const current = () => dialog().querySelector('[data-current]')!;

describe('OnboardingFrame', () => {
  it('is a modal dialog named by the card shown, with the page behind out of reach', async () => {
    show();
    await settle(() => expect(title()).toBe('First thought'));
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(named(dialog(), 'aria-describedby')).toBe('The first card.');
    // Radix hides the rest of the page from assistive technology while the dialog is open.
    expect(screen.queryByRole('button', { name: 'Behind' })).toBeNull();
  });

  it('lays every card in the frame, only the current one visible and reachable', async () => {
    show();
    await settle(() => expect(dialog()).toBeTruthy());
    const cards = dialog().querySelectorAll('.kit-onboarding-card');
    expect(cards).toHaveLength(3);
    // All of them are laid out — the frame is as high as the highest — and the others are inert and hidden.
    expect([...cards].map(c => c.hasAttribute('inert'))).toEqual([false, true, true]);
    expect([...cards].map(c => c.getAttribute('aria-hidden'))).toEqual([null, 'true', 'true']);
    expect(current().getAttribute('data-card')).toBe('one');
  });

  it('labels the dots by step and marks the current one', async () => {
    show();
    await settle(() => expect(dialog()).toBeTruthy());
    const dots = within(dialog()).getByRole('list', { name: T.progress });
    const items = within(dots).getAllByRole('listitem');
    expect(items.map(i => i.textContent)).toEqual([T.step(1, 3), T.step(2, 3), T.step(3, 3)]);
    expect(items[0].getAttribute('aria-current')).toBe('step');
    press(T.next);
    await settle(() => expect(items[1].getAttribute('aria-current')).toBe('step'));
    expect(items[0].hasAttribute('aria-current')).toBe(false);
    expect(items[0].hasAttribute('data-done')).toBe(true);
  });

  it('moves with Next and Back, says each change, and keeps Skip until the last card', async () => {
    show();
    await settle(() => expect(dialog()).toBeTruthy());
    expect(within(dialog()).queryByRole('button', { name: T.back })).toBeNull();
    press(T.next);
    await settle(() => expect(title()).toBe('Second thought'));
    const said = dialog().querySelector('[data-onboarding-said]')!;
    expect(said.getAttribute('aria-live')).toBe('polite');
    expect(said.textContent).toBe(`${T.step(2, 3)}: Second thought`);
    press(T.back);
    await settle(() => expect(title()).toBe('First thought'));
    expect(said.textContent).toBe(`${T.step(1, 3)}: First thought`);
    press(T.next);
    press(T.next);
    await settle(() => expect(title()).toBe('Third thought'));
    expect(within(dialog()).queryByRole('button', { name: T.skip })).toBeNull();
    expect(within(dialog()).getByRole('button', { name: T.done })).toBeTruthy();
  });

  it('keeps focus on the pressed button, or puts it on the new title when that button is gone', async () => {
    show();
    await settle(() => expect(dialog()).toBeTruthy());
    const next = within(dialog()).getByRole('button', { name: T.next });
    next.focus();
    press(T.next);
    await settle(() => expect(current().getAttribute('data-card')).toBe('two'));
    expect(document.activeElement).toBe(next);
    // On the last card «Next» becomes «Done»: the same button stays focused.
    press(T.next);
    await settle(() => expect(current().getAttribute('data-card')).toBe('three'));
    expect(document.activeElement).toBe(within(dialog()).getByRole('button', { name: T.done }));
    // «Back» from the second card is gone on the first: focus goes to the first card's title.
    press(T.back);
    await settle(() => expect(current().getAttribute('data-card')).toBe('two'));
    within(dialog()).getByRole('button', { name: T.back }).focus();
    press(T.back);
    await settle(() => expect(current().getAttribute('data-card')).toBe('one'));
    expect(document.activeElement).toBe(
      within(current() as HTMLElement).getByRole('heading', { name: 'First thought' }),
    );
  });

  it('records «skipped» with the card on Skip, then calls onSkip', async () => {
    const { store, onSkip, onFinish } = show();
    await settle(() => expect(dialog()).toBeTruthy());
    press(T.next);
    press(T.skip);
    await settle(() => expect(onSkip).toHaveBeenCalledOnce());
    expect(onFinish).not.toHaveBeenCalled();
    const records = await store.read();
    expect(records.test).toMatchObject({ outcome: 'skipped', step: 1, card: 'two', version: '0.0.0-test' });
    expect(records.test!.at).toBeGreaterThan(0);
    await settle(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('takes Escape as Skip, and a press outside as nothing', async () => {
    const { store, onSkip } = show();
    await settle(() => expect(dialog()).toBeTruthy());
    fireEvent.pointerDown(document.body);
    expect(dialog()).toBeTruthy();
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    await settle(() => expect(onSkip).toHaveBeenCalledOnce());
    expect((await store.read()).test).toMatchObject({ outcome: 'skipped', step: 0, card: 'one' });
  });

  it('records «finished» from the last card', async () => {
    const { store, onFinish, onSkip } = show({ initialStep: 2, doneLabel: 'Open Projects' });
    await settle(() => expect(title()).toBe('Third thought'));
    press('Open Projects');
    await settle(() => expect(onFinish).toHaveBeenCalledOnce());
    expect(onSkip).not.toHaveBeenCalled();
    expect((await store.read()).test).toMatchObject({ outcome: 'finished', step: 2, card: 'three' });
  });

  it('holds Next while the card is not done', async () => {
    const Held = () => {
      const [done, setDone] = useState(false);
      const cards: OnboardingCard[] = [
        {
          id: 'act',
          title: 'Do it',
          body: 'One real action.',
          action: (
            <button type="button" onClick={() => setDone(true)}>
              Act
            </button>
          ),
          canNext: done,
        },
        { id: 'after', title: 'After', body: 'Done.' },
      ];
      return <OnboardingFrame id="held" cards={cards} />;
    };
    render(
      <OnboardingProvider value={{ store: memoryOnboardingStore() }}>
        <Held />
      </OnboardingProvider>,
    );
    await settle(() => expect(dialog()).toBeTruthy());
    expect(within(dialog()).getByRole<HTMLButtonElement>('button', { name: T.next }).disabled).toBe(true);
    press('Act');
    await settle(() =>
      expect(within(dialog()).getByRole<HTMLButtonElement>('button', { name: T.next }).disabled).toBe(false),
    );
    press(T.next);
    await settle(() => expect(title()).toBe('After'));
  });

  it('follows a step held by its owner', async () => {
    const Owned = () => {
      const [step, setStep] = useState(1);
      return (
        <>
          <OnboardingFrame id="owned" cards={CARDS} step={step} onStepChange={setStep} />
          <output data-testid="step">{step}</output>
        </>
      );
    };
    render(
      <OnboardingProvider value={{ store: memoryOnboardingStore() }}>
        <Owned />
      </OnboardingProvider>,
    );
    await settle(() => expect(title()).toBe('Second thought'));
    press(T.next);
    await settle(() => expect(title()).toBe('Third thought'));
  });

  it('leaves by a path: skipped before the last card, finished on it, and goes there', async () => {
    const onGo = vi.fn();
    const cards: OnboardingCard[] = [
      {
        id: 'a',
        title: 'A',
        body: (
          <OnboardingPath to="#/projects" onGo={onGo}>
            Projects
          </OnboardingPath>
        ),
      },
      {
        id: 'b',
        title: 'B',
        body: (
          <OnboardingPath to="#/terminal" onGo={onGo}>
            Terminal
          </OnboardingPath>
        ),
      },
    ];
    const { store, onSkip } = show({ cards });
    await settle(() => expect(dialog()).toBeTruthy());
    const path = within(current() as HTMLElement).getByRole('link', { name: 'Projects' });
    expect(path.getAttribute('href')).toBe('#/projects');
    fireEvent.click(path);
    await settle(() => expect(onSkip).toHaveBeenCalledOnce());
    expect(onGo).toHaveBeenCalledWith('#/projects');
    expect((await store.read()).test).toMatchObject({ outcome: 'skipped', card: 'a' });

    cleanup();
    const second = show({ cards, initialStep: 1 });
    await settle(() => expect(title()).toBe('B'));
    fireEvent.click(within(current() as HTMLElement).getByRole('link', { name: 'Terminal' }));
    await settle(() => expect(second.onFinish).toHaveBeenCalledOnce());
    expect((await second.store.read()).test).toMatchObject({ outcome: 'finished', card: 'b' });
  });

  it('stacked: one onboarding opens another over it; Escape closes the top one, the focus back on its button', async () => {
    const store = memoryOnboardingStore();
    const Stacked = () => {
      const [companion, setCompanion] = useState(false);
      const setUp = (
        <button type="button" onClick={() => setCompanion(true)}>
          Set up the companion
        </button>
      );
      return (
        <OnboardingProvider value={{ store }}>
          <OnboardingFrame
            id="projects"
            cards={[{ id: 'companion', title: 'Projects', body: 'Needs it.', action: setUp }]}
          />
          {companion && (
            <OnboardingFrame
              id="companion"
              cards={CARDS}
              onSkip={() => setCompanion(false)}
              onFinish={() => setCompanion(false)}
            />
          )}
        </OnboardingProvider>
      );
    };
    render(<Stacked />);
    const setUp = await screen.findByRole('button', { name: 'Set up the companion' });
    setUp.focus();
    fireEvent.click(setUp);
    await settle(() => expect(screen.getByRole('dialog', { name: 'First thought' })).toBeTruthy());
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await settle(() => expect(screen.queryByRole('dialog', { name: 'First thought' })).toBeNull());
    await settle(() => expect(document.activeElement).toBe(setUp));
    expect(screen.getByRole('dialog', { name: 'Projects' })).toBeTruthy();
    expect((await store.read()).companion).toMatchObject({ outcome: 'skipped' });
    expect((await store.read()).projects).toBeUndefined();
  });

  it('copies a command where the environment says, not to the machine', async () => {
    const copied: string[] = [];
    const copy = (text: string) => {
      copied.push(text);
      return Promise.resolve();
    };
    render(
      <OnboardingProvider value={{ store: memoryOnboardingStore(), copy }}>
        <OnboardingFrame
          id="copy"
          cards={[{ id: 'c', title: 'C', body: 'Run it.', action: <OnboardingCommand command="devtab init" /> }]}
        />
      </OnboardingProvider>,
    );
    await settle(() => expect(dialog()).toBeTruthy());
    expect(within(dialog()).getByText('devtab init')).toBeTruthy();
    fireEvent.click(within(dialog()).getByRole('button', { name: /copy/i }));
    await settle(() => expect(copied).toEqual(['devtab init']));
  });
});
