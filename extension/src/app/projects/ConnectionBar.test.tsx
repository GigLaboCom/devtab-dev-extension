/**
 * The connection bar while the companion restarts into a new version (`companion.restarting`): «Updating the companion
 * to X…» instead of the reconnecting and stopped texts, and once it answers again whether it was updated — from the
 * version that answers. Another restart's event, or none, leaves the bar as it was.
 */
import { ConnectionBar } from './ConnectionBar';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { CompanionEvent } from '@src/projects/types';

const stub = () => {
  const listeners = new Set<(event: CompanionEvent) => void>();
  const backend = {
    subscribe: (_project: string | null, onEvent: (event: CompanionEvent) => void) => {
      listeners.add(onEvent);
      return () => listeners.delete(onEvent);
    },
    capabilities: () => ({ demo: false, methods: [] }),
    retry: vi.fn(),
    requestPermission: () => Promise.resolve(true),
  } as unknown as ProjectBackend;
  const emit = (name: string, data: unknown) =>
    act(() => listeners.forEach(l => l({ name, project: null, data } as CompanionEvent)));
  return { backend, emit };
};

const ready = (companion: string): ConnectionStatus => ({ state: 'ready', connecting: false, companion });
const RECONNECTING: ConnectionStatus = { state: 'reconnecting', connecting: false, companion: '0.1.1' };
const NOT_RUNNING: ConnectionStatus = { state: 'not-running', connecting: false, held: true };
const bar = () => screen.getByRole('group', { name: 'Companion' });

afterEach(() => cleanup());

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

  it('another version answering: the companion was not updated, and which one runs', () => {
    const { backend, emit } = stub();
    const view = render(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    emit('companion.restarting', { reason: 'update', to: '0.2.0' });
    view.rerender(<ConnectionBar backend={backend} status={RECONNECTING} />);
    view.rerender(<ConnectionBar backend={backend} status={ready('0.1.1')} />);
    expect(bar().querySelector('[data-update-ended]')?.textContent).toBe(
      'The companion was not updated to 0.2.0: 0.1.1 runs again.',
    );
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
