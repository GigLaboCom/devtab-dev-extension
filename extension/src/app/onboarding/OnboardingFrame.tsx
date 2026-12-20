/**
 * The one frame of every onboarding (the companion's, the projects', the terminal's): a modal dialog of the kit
 * (@workspace/ui/dialog — Radix: `role="dialog"`, `aria-modal`, the focus held inside, the page behind inert, focus back
 * where it was on close) in which only the card changes. Cards are data:
 *
 *   { id, title, body, art?, action?, canNext? }     `action` — a real action on the card (a button, a state checked,
 *                                                     a path); `canNext: false` holds «Next» until it is done
 *
 *   ┌──────────────────────────────────────┐
 *   │ [art]                                 │  every card is laid out in the same cell of a grid, the others hidden
 *   │ Title                                 │  and inert: the frame is as high as its highest card in the page's
 *   │ Body                                  │  language and width, so nothing jumps from step to step
 *   │ [action]                              │
 *   ├──────────────────────────────────────┤
 *   │             ● ○ ○ ○                   │  the dots: «Step 1 of 4» each, the current one `aria-current="step"`
 *   │ Skip                    Back   Next   │  Skip on every card but the last; Back from the second; the last
 *   └──────────────────────────────────────┘  card's button finishes (`doneLabel`, «Done» by default)
 *
 * Escape is Skip (on the last card, where there is no Skip, it finishes); a press outside does nothing. A change of card
 * is said by a polite live region («Step 2 of 4: Install it»); focus stays on the button pressed, or goes to the new
 * card's title when that button is gone or inactive. With `prefers-reduced-motion` nothing moves (sections.css).
 *
 * The frame writes how it ended (./store.ts): «finished» from the last card, «skipped» from Skip, Escape, or a path
 * (`OnboardingPath`) on an earlier card — with the card and the version — then calls `onFinish` / `onSkip`; the section's
 * `useOnboarding` sees the record and stops drawing it. The step is the frame's own unless the owner holds it (`step` and
 * `onStepChange`: the companion's onboarding follows the connection's state).
 */
import { useOnboardingEnvironment } from './context';
import { ONBOARDING_TEXT } from './text';
import { go } from '../route';
import { Button } from '@workspace/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@workspace/ui/dialog';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { OnboardingOutcome, OnboardingRecord } from './store';
import type { ReactElement, ReactNode } from 'react';

export interface OnboardingCard {
  /** Stable among the onboarding's cards: the record and the checks name the card by it. */
  id: string;
  title: string;
  body: ReactNode;
  /** A picture made of markup (no image file, no emoji), above the title; hidden from assistive technology. */
  art?: ReactNode;
  /** The card's real action: a button, a command with Copy, a state checked, a path to a place. */
  action?: ReactNode;
  /** False holds «Next» (or the last card's button) until the card is done; true by default. */
  canNext?: boolean;
}

export interface OnboardingFrameProps {
  /** The onboarding's id: the key of its record. */
  id: string;
  cards: readonly OnboardingCard[];
  /** After «finished» is written: the last card's button, or a path on it. */
  onFinish?: (record: OnboardingRecord) => void;
  /** After «skipped» is written: Skip, Escape, or a path on an earlier card. */
  onSkip?: (record: OnboardingRecord) => void;
  /** The card it opens on (0-based); the first by default. */
  initialStep?: number;
  /** The card shown, held by the owner (with `onStepChange`); absent: the frame's own. */
  step?: number;
  onStepChange?: (step: number) => void;
  /** The last card's button; «Done» by default. */
  doneLabel?: string;
  /** More marks on the dialog for its owner (the companion's purpose, `data-companion-purpose`). */
  marks?: Readonly<Record<`data-${string}`, string>>;
}

/** What a card's content can do with the frame: leave it the way a path does, or move. */
export interface OnboardingControls {
  step: number;
  total: number;
  /** Ends the onboarding: «finished» on the last card, «skipped» before it. */
  leave(): void;
  next(): void;
  back(): void;
}

const Controls = createContext<OnboardingControls | null>(null);

/** The frame around the card that calls it; null outside a frame. */
export const useOnboardingControls = (): OnboardingControls | null => useContext(Controls);

const clamp = (step: number, total: number): number => Math.min(Math.max(0, Math.trunc(step) || 0), total - 1);

export const OnboardingFrame = ({
  id,
  cards,
  onFinish,
  onSkip,
  initialStep = 0,
  step: held,
  onStepChange,
  doneLabel,
  marks,
}: OnboardingFrameProps): ReactElement | null => {
  const T = ONBOARDING_TEXT.frame;
  const { store } = useOnboardingEnvironment();
  const total = cards.length;
  const [own, setOwn] = useState(() => clamp(initialStep, Math.max(total, 1)));
  const step = clamp(held ?? own, Math.max(total, 1));
  const setStep = useCallback(
    (next: number) => {
      setOwn(next);
      onStepChange?.(next);
    },
    [onStepChange],
  );
  const [open, setOpen] = useState(true);
  const [said, setSaid] = useState('');
  const content = useRef<HTMLDivElement>(null);
  const card = cards[step];
  const last = step === total - 1;

  const end = useCallback(
    (outcome: OnboardingOutcome) => {
      if (!open) return;
      const record: OnboardingRecord = {
        outcome,
        step,
        ...(card && { card: card.id }),
        version: store.version(),
        at: Date.now(),
      };
      setOpen(false);
      void store.write(id, record).then(() => (outcome === 'finished' ? onFinish : onSkip)?.(record));
    },
    [open, step, card, store, id, onFinish, onSkip],
  );
  const leave = useCallback(() => end(last ? 'finished' : 'skipped'), [end, last]);
  const next = useCallback(() => {
    if (card?.canNext === false) return;
    if (last) end('finished');
    else setStep(step + 1);
  }, [card, last, end, setStep, step]);
  const back = useCallback(() => {
    if (step > 0) setStep(step - 1);
  }, [setStep, step]);

  // A change of card: said, and focus kept where it can stay — on the new card's title where it cannot.
  const shownStep = useRef(step);
  useLayoutEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    if (card) setSaid(`${T.step(step + 1, total)}: ${card.title}`);
    const root = content.current;
    const focused = root?.ownerDocument.activeElement as HTMLElement | null | undefined;
    const keeps =
      focused &&
      root?.contains(focused) &&
      focused !== root &&
      !focused.closest('[inert]') &&
      !(focused as HTMLButtonElement).disabled;
    if (!keeps) root?.querySelector<HTMLElement>('[data-current] [data-onboarding-title]')?.focus();
  }, [step, card, total, T]);

  // A list of cards that shrank under the step held: the last card.
  useEffect(() => {
    if (held === undefined && own > total - 1 && total > 0) setOwn(total - 1);
  }, [held, own, total]);

  if (!card) return null;
  return (
    <Dialog open={open} onOpenChange={value => !value && leave()}>
      <DialogContent
        ref={content}
        className="kit-onboarding"
        aria-modal="true"
        showCloseButton={false}
        {...marks}
        data-onboarding={id}
        data-step={step}
        data-card={card.id}
        onOpenAutoFocus={event => {
          event.preventDefault();
          content.current?.querySelector<HTMLElement>('[data-current] [data-onboarding-title]')?.focus();
        }}
        onEscapeKeyDown={event => {
          event.preventDefault();
          leave();
        }}
        onPointerDownOutside={event => event.preventDefault()}
        onInteractOutside={event => event.preventDefault()}>
        <Controls.Provider value={{ step, total, leave, next, back }}>
          <div className="kit-onboarding-cards">
            {cards.map((c, i) => {
              const current = i === step;
              const title = (
                <h2 className="kit-onboarding-title" tabIndex={-1} data-onboarding-title="">
                  {c.title}
                </h2>
              );
              const body = <div className="kit-onboarding-body">{c.body}</div>;
              return (
                <section
                  key={c.id}
                  className="kit-onboarding-card"
                  data-card={c.id}
                  data-current={current ? '' : undefined}
                  aria-hidden={current ? undefined : true}
                  inert={!current}>
                  {c.art && (
                    <div className="kit-onboarding-art" aria-hidden="true">
                      {c.art}
                    </div>
                  )}
                  {current ? <DialogTitle asChild>{title}</DialogTitle> : title}
                  {current ? <DialogDescription asChild>{body}</DialogDescription> : body}
                  {c.action && <div className="kit-onboarding-action">{c.action}</div>}
                </section>
              );
            })}
          </div>
          <div className="kit-onboarding-foot">
            <ol className="kit-onboarding-dots" aria-label={T.progress}>
              {cards.map((c, i) => (
                <li
                  key={c.id}
                  className="kit-onboarding-dot"
                  aria-current={i === step ? 'step' : undefined}
                  data-done={i < step ? '' : undefined}>
                  <span className="sr-only">{T.step(i + 1, total)}</span>
                </li>
              ))}
            </ol>
            <div className="kit-onboarding-buttons">
              {!last && (
                <Button variant="ghost" size="sm" data-onboarding-button="skip" onClick={() => end('skipped')}>
                  {T.skip}
                </Button>
              )}
              {step > 0 && (
                <Button variant="outline" size="sm" data-onboarding-button="back" onClick={back}>
                  {T.back}
                </Button>
              )}
              <Button
                size="sm"
                data-onboarding-button={last ? 'done' : 'next'}
                disabled={card.canNext === false}
                onClick={next}>
                {last ? (doneLabel ?? T.done) : T.next}
              </Button>
            </div>
          </div>
          <div className="sr-only" role="status" aria-live="polite" data-onboarding-said="">
            {said}
          </div>
        </Controls.Provider>
      </DialogContent>
    </Dialog>
  );
};

/**
 * A path on a card: a place of the product (`to`, an address of the page — `#/projects`), named with the words the
 * sidebar or the menu names it with. Pressing it leaves the onboarding (finished on the last card, skipped before) and
 * goes there.
 */
export const OnboardingPath = ({
  to,
  children,
  onGo = go,
}: {
  to: string;
  children: ReactNode;
  /** Where the address goes (tests give their own); the page's router by default. */
  onGo?: (hash: string) => void;
}): ReactElement => {
  const controls = useOnboardingControls();
  return (
    <a
      className="kit-onboarding-path"
      href={to}
      data-onboarding-path={to}
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        controls?.leave();
        onGo(to);
      }}>
      {children}
    </a>
  );
};
