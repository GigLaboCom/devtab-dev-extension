/**
 * The connection bar while the companion restarts into a new version (`companion.restarting`): «Updating the companion
 * to X…» instead of the reconnecting and stopped texts, and at the end whether it was updated — by the new version
 * answering, or by what the companion took back; the old one answering for a moment ends nothing. Another restart's
 * event, or none, leaves the bar as it was.
 */
import { ConnectionBar } from './ConnectionBar';
import { TEXT } from './text';
import { CONTRACT_METHODS } from '@src/projects/api/types.gen';
import { RESTART_LIMIT_MS, UPDATE_METHODS } from '@src/projects/companionUpdate';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { CompanionEvent } from '@src/projects/types';

const stub = (methods: readonly string[] = CONTRACT_METHODS) => {
  const listeners = new Set<(event: CompanionEvent) => void>();
  const update = {
    running: '0.1.1',
    mode: 'auto',
    takenBack: [] as { version: string; reason: string; atMs: number }[],
  };
  const call = vi.fn(() => Promise.resolve(update));
  const backend = {
    call,
    subscribe: (_project: string | null, onEvent: (event: CompanionEvent) => void) => {
      listeners.add(onEvent);
      return () => listeners.delete(onEvent);
    },
    capabilities: () => ({ demo: false, methods }),
    retry: vi.fn(),
    requestPermission: () => Promise.resolve(true),
  } as unknown as ProjectBackend;
  const emit = (name: string, data: unknown) =>
    act(() => listeners.forEach(l => l({ name, project: null, data } as CompanionEvent)));
  return { backend, emit, update, call };
};

const ready = (companion: string): ConnectionStatus => ({ state: 'ready', connecting: false, companion });
const RECONNECTING: ConnectionStatus = { state: 'reconnecting', connecting: false, companion: '0.1.1' };
const NOT_RUNNING: ConnectionStatus = { state: 'not-running', connecting: false, held: true };
const bar = () => screen.getByRole('group', { name: 'Companion' });

/** The answers of the companion asked meanwhile have arrived. */
const settled = () => act(() => Promise.resolve());

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the connection bar while the companion updates', () => {
  it('says «Updating the companion to X…» while it is away, then «Companion updated to X»', () => {
    const { backend, emit } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    // Still the companion that told of it: nothing to say yet.
    expect(bar().querySelector('[data-updating]')).toBeNull();
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    expect(bar().textContent).toBe('Updating the companion to 0.2.0…');
    view.rerender(<ConnectionBar backend={backend} status={NOT_RUNNING} />);
    expect(bar().textContent).toBe('Updating the companion to 0.2.0…');
    view.rerender(<ConnectionBar backend={backend} status={ready('0.2.0')} />);
    expect(bar().querySelector('[data-update-ended]')?.textContent).toBe('Companion updated to 0.2.0.');
  });

  const NOT_UPDATED = 'The companion was not updated to 0.2.0: 0.1.1 runs again.';
  const ended = () => bar().querySelector('[data-update-ended]')?.textContent;

  it('the new version taken back: the companion was not updated, and which one runs', async () => {
    const { backend, emit, update } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    update.takenBack = [{ version: '0.2.0', reason: 'not-healthy', atMs: Date.now() }];
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    await settled();
    expect(ended()).toBe(NOT_UPDATED);
  });

  it('the old version answering for a moment in an update that succeeds: still updating, then updated', async () => {
    const { backend, emit, update, call } = stub();
    // Taken back in an earlier try: not this one's end.
    update.takenBack = [{ version: '0.2.0', reason: 'not-healthy', atMs: Date.now() - 60_000 }];
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    await settled();
    expect(call).toHaveBeenCalledWith('update.status', {});
    expect(ended()).toBeUndefined();
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    expect(bar().textContent).toBe('Updating the companion to 0.2.0…');
    view.rerender(<ConnectionBar backend={backend} status={ready('0.2.0')} />);
    expect(ended()).toBe('Companion updated to 0.2.0.');
  });

  it('taken back after the old version answered: `update.changed` says so', async () => {
    const { backend, emit, update } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    await settled();
    expect(ended()).toBeUndefined();
    emit('update.changed', { ...update, takenBack: [{ version: '0.2.0', reason: 'swap-failed', atMs: Date.now() }] });
    expect(ended()).toBe(NOT_UPDATED);
  });

  it('no word of how it ended: at the limit the old version answering is the end; the new one later is said too', async () => {
    vi.useFakeTimers();
    const { backend, emit } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    await settled();
    act(() => void vi.advanceTimersByTime(RESTART_LIMIT_MS - 1));
    expect(ended()).toBeUndefined();
    act(() => void vi.advanceTimersByTime(1));
    expect(ended()).toBe(NOT_UPDATED);
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    view.rerender(<ConnectionBar backend={backend} status={ready('0.2.0')} />);
    expect(ended()).toBe('Companion updated to 0.2.0.');
  });

  it('nobody answering at the limit: the bar says what it always says, and how it ended once somebody answers', () => {
    vi.useFakeTimers();
    const { backend, emit } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={NOT_RUNNING} />);
    expect(bar().textContent).toBe('Updating the companion to 0.2.0…');
    act(() => void vi.advanceTimersByTime(RESTART_LIMIT_MS));
    expect(bar().querySelector('[data-updating]')).toBeNull();
    expect(bar().textContent).not.toContain('0.2.0');
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    expect(ended()).toBe(NOT_UPDATED);
  });

  it('without the event, or with another reason, the bar says what it always says', () => {
    const { backend, emit } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'other', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    expect(bar().querySelector('[data-updating]')).toBeNull();
    expect(bar().textContent).not.toContain('0.2.0');
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    expect(bar().querySelector('[data-update-ended]')).toBeNull();
  });
});

describe('the connection bar allowed while the service worker ran (companion-grant-connect)', () => {
  it('says that DevTab.Dev restarts to connect, nothing to press; when that did not help, to restart Chrome', () => {
    const { backend } = stub();
    const view = render(
      <ConnectionBar
        backend={backend}
        status={{ state: 'no-permission', connecting: true, restart: 'extension' }}
        setUp={<button type="button">Set up the companion</button>}
      />,
    );
    expect(bar().textContent).toBe('Allowed. DevTab.Dev restarts to connect, then opens this page again.');
    expect(screen.queryByRole('button')).toBeNull();
    view.rerender(
      <ConnectionBar backend={backend} status={{ state: 'no-permission', connecting: false, restart: 'browser' }} />,
    );
    expect(bar().textContent).toBe(
      'Not connected: Chrome allowed it, but DevTab.Dev can use it only after Chrome restarts. Quit Chrome and open it again.',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('the connection bar while the system may be asking about the companion', () => {
  it('says to allow it instead of «Connecting…», and after a refusal what may have happened, with the way on', () => {
    const { backend } = stub();
    const at = (status: Partial<ConnectionStatus>) => (
      <ConnectionBar backend={backend} status={{ state: 'not-running', connecting: false, ...status }} />
    );
    const view = render(at({ connecting: true }));
    expect(bar().textContent).toContain(TEXT.connecting);
    view.rerender(at({ connecting: true, system: 'asking' }));
    expect(screen.getByRole('status').textContent).toBe(TEXT.systemAsks);
    expect(bar().textContent).not.toContain(TEXT.connecting);
    view.rerender(at({ system: 'refused' }));
    expect(bar().textContent).toContain(TEXT.systemRefused);
    expect(bar().textContent).not.toContain(TEXT.notRunning);
    expect(bar().textContent).toContain(TEXT.notRunningCommand);
    fireEvent.click(screen.getByRole('button', { name: TEXT.checkAgain }));
    expect(backend.retry).toHaveBeenCalledTimes(1);
  });
});

describe('the connection bar of a companion older than this extension', () => {
  const shown = (methods: readonly string[]) => {
    render(<ConnectionBar backend={stub(methods).backend} status={ready('0.1.2')} />);
    return bar();
  };

  it('says its version, that some features are off, and the command that updates it', () => {
    const older = shown(CONTRACT_METHODS.filter(m => !m.startsWith('profile')));
    expect(older.querySelector('[data-companion-older]')?.textContent).toBe(TEXT.olderCompanion('0.1.2'));
    expect(older.querySelector('code')?.textContent).toBe('devtab update');
  });

  it('never tells one that does not know its update to run it', () => {
    const older = shown(CONTRACT_METHODS.filter(m => !(UPDATE_METHODS as readonly string[]).includes(m)));
    expect(older.querySelector('[data-companion-older]')).not.toBeNull();
    expect(older.textContent).not.toContain('devtab update');
  });

  it('is not said of one that only does not keep which browser a profile is in (0.3.0): nothing is off', () => {
    const current = shown(CONTRACT_METHODS.filter(m => m !== 'profile.setBrowser'));
    expect(current.textContent).toBe(TEXT.connected('0.1.2'));
  });

  it('is not said of one that leaves out what it may at any age', () => {
    const current = shown(CONTRACT_METHODS.filter(m => !['file.delete', 'log.write', 'page.bringForward'].includes(m)));
    expect(current.textContent).toBe(TEXT.connected('0.1.2'));
  });
});
