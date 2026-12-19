/**
 * The Terminal section with its introduction (../onboarding/terminal/): shown on the first visit while the section is
 * shown and never ended, not when hidden or already ended; asked for again by the terminal page's help or Settings →
 * About; the companion's onboarding asked for by the terminal page; and when it ends, the keyboard back to the terminal
 * — with a new terminal first from «Open the terminal».
 */
import { TerminalPage } from './TerminalPage';
import { closeCompanionOnboarding, companionOnboarding } from '../onboarding/companion/open';
import { OnboardingProvider } from '../onboarding/context';
import { requestOnboarding, takeOnboardingRequest } from '../onboarding/requests';
import { memoryOnboardingStore } from '../onboarding/store';
import { entry } from '../onboarding/terminal/entry';
import { parseRoute } from '../route';
import { useTerminalFrame } from '../terminal/useTerminalFrame';
import { settle } from '@src/test/settle';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OnboardingRecords, OnboardingStore } from '../onboarding/store';
import type { OnboardingAutoShow } from '@src/onboarding/autoShow';
import type { FromTerminal, ToTerminal } from '@src/shared/terminalProtocol';
import type { ReactNode } from 'react';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  closeCompanionOnboarding();
  takeOnboardingRequest('terminal');
  window.history.replaceState(null, '', '/src/app/index.html');
});

const ALWAYS: OnboardingAutoShow = { id: 'always', firstVisit: () => Promise.resolve(true) };
const FINISHED: OnboardingRecords = { terminal: { outcome: 'finished', step: 3, card: 'start', version: '1', at: 1 } };

const setup = ({
  records = {},
  shown = true,
  autoShow = ALWAYS,
}: { records?: OnboardingRecords; shown?: boolean; autoShow?: OnboardingAutoShow } = {}) => {
  window.history.replaceState(null, '', '/src/app/index.html#/terminal');
  const store: OnboardingStore = memoryOnboardingStore(records);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <OnboardingProvider value={{ store, autoShow }}>{children}</OnboardingProvider>
  );
  const view = render(<TerminalPage route={parseRoute('#/terminal')} shown={shown} />, { wrapper });
  const iframe = view.container.querySelector('iframe')!;
  const frame = iframe.contentWindow!;
  const sent: ToTerminal[] = [];
  vi.spyOn(frame, 'postMessage').mockImplementation(((message: ToTerminal) => sent.push(message)) as never);
  const say = (data: FromTerminal) =>
    act(() => window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame })));
  const show = (next: boolean) => view.rerender(<TerminalPage route={parseRoute('#/terminal')} shown={next} />);
  return { iframe, sent, say, store, show };
};

const dialog = () => screen.queryByRole('dialog');
const press = (kind: string) => fireEvent.click(dialog()!.querySelector(`[data-onboarding-button="${kind}"]`)!);
/** Lets the store's reads and the seam's answer arrive. */
const pass = () => act(() => new Promise(resolve => setTimeout(resolve, 20)));

describe('the Terminal section’s introduction', () => {
  it('shows on the first visit, over the section: the terminal’s frame is out of reach behind it', async () => {
    const { iframe } = setup();
    await settle(() => expect(dialog()?.getAttribute('data-onboarding')).toBe('terminal'));
    expect(dialog()!.getAttribute('data-card')).toBe('shell');
    expect(iframe.closest('[inert]')).not.toBeNull();
  });

  it('does not show once it ended, nor where the build’s seam says a first visit shows nothing', async () => {
    setup({ records: FINISHED });
    await pass();
    expect(dialog()).toBeNull();
    cleanup();
    setup({ autoShow: { id: 'never', firstVisit: () => Promise.resolve(false) } });
    await pass();
    expect(dialog()).toBeNull();
  });

  it('waits while the section is kept hidden under another, and shows when it is shown', async () => {
    const { show } = setup({ shown: false });
    await pass();
    expect(dialog()).toBeNull();
    show(true);
    await settle(() => expect(dialog()).not.toBeNull());
  });

  it('shows again when the terminal page’s help asks, whatever the record says', async () => {
    const { say } = setup({ records: FINISHED });
    await pass();
    expect(dialog()).toBeNull();
    say({ type: 'terminal/onboarding', open: 'terminal' });
    await settle(() => expect(dialog()?.getAttribute('data-onboarding')).toBe('terminal'));
  });

  it('shows again from Settings → About: its entry asks for it, then opens the section', async () => {
    expect(entry.id).toBe('terminal');
    expect(entry.order).toBe(3);
    expect(entry.title()).toBe('Terminal');
    entry.replay();
    expect(window.location.hash).toBe('#/terminal');
    setup({ records: FINISHED });
    await settle(() => expect(dialog()?.getAttribute('data-onboarding')).toBe('terminal'));
  });

  it('opens the companion’s onboarding, for the terminal, when the terminal page asks', async () => {
    const { say } = setup({ records: FINISHED });
    say({ type: 'terminal/onboarding', open: 'companion' });
    expect(companionOnboarding()).toMatchObject({ purpose: 'terminal' });
    expect(dialog()).toBeNull();
  });

  it('gives the terminal the keyboard when it ends', async () => {
    const { iframe, sent, store } = setup();
    fireEvent.load(iframe);
    await settle(() => expect(dialog()).not.toBeNull());
    sent.length = 0;
    press('skip');
    await settle(() => expect(sent).toContainEqual({ type: 'terminal/focus' }));
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(iframe);
    expect((await store.read())['terminal']).toMatchObject({ outcome: 'skipped', step: 0 });
  });

  it('«Open the terminal» when ready: a new terminal first if the workspace is empty, and the keyboard', async () => {
    const { iframe, sent, say } = setup();
    fireEvent.load(iframe);
    say({ type: 'terminal/seen', position: 'allow', offer: 'full' });
    await settle(() => expect(dialog()).not.toBeNull());
    for (let i = 0; i < 3; i++) press('next');
    const done = dialog()!.querySelector('[data-onboarding-button="done"]')!;
    expect(done.textContent).toBe('Open the terminal');
    sent.length = 0;
    fireEvent.click(done);
    await settle(() => expect(sent).toContainEqual({ type: 'terminal/focus', open: true }));
    expect(document.activeElement).toBe(iframe);
  });

  it('a request before the section was there shows it on arrival', async () => {
    requestOnboarding('terminal');
    setup({ records: FINISHED });
    await settle(() => expect(dialog()).not.toBeNull());
  });
});

describe('another host of the terminal page (a project’s panel)', () => {
  const Panel = () => {
    const { frame } = useTerminalFrame({ tab: null, go: () => undefined, replace: () => undefined, hashOf: () => '' });
    return <iframe ref={frame} title="panel" />;
  };

  it('opens the companion’s onboarding by default, and drops the terminal’s introduction', () => {
    const view = render(<Panel />);
    const frame = view.container.querySelector('iframe')!.contentWindow!;
    const say = (data: FromTerminal) =>
      act(() => window.dispatchEvent(new MessageEvent('message', { data, origin: location.origin, source: frame })));
    say({ type: 'terminal/onboarding', open: 'terminal' });
    expect(companionOnboarding()).toBeNull();
    expect(dialog()).toBeNull();
    say({ type: 'terminal/onboarding', open: 'companion' });
    expect(companionOnboarding()).toMatchObject({ purpose: 'terminal' });
  });
});
