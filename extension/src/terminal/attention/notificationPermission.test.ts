/**
 * Seam `NotificationPermission`'s default (./notificationPermission.ts) over stand-ins of `navigator.permissions`,
 * `Notification` and `chrome.tabs.create`: the question only while Chrome would ask, asked before anything is
 * awaited; the state followed without a reload; the address of Chrome's site settings of the extension and whether
 * it opens. No real notification is asked for or shown.
 */
import { notificationPermissionOf } from './notificationPermission';
import { idle, settle } from '../../test/settle';
import { describe, expect, it, vi } from 'vitest';
import type { NotificationGlobal, NotifyPermission } from './notificationPermission';

/** A PermissionStatus whose state the test moves; each move fires `change`, as Chrome's does. */
const statusOf = (initial: PermissionState) => {
  const target = new EventTarget();
  const status = Object.assign(target, {
    state: initial,
    name: 'notifications',
    onchange: null,
  }) as PermissionStatus & {
    state: PermissionState;
  };
  return {
    status,
    move(state: PermissionState) {
      (status as { state: PermissionState }).state = state;
      status.dispatchEvent(new Event('change'));
    },
  };
};

/** `Notification` whose answer to the question the test gives; every call recorded. */
const notificationOf = (initial: 'default' | 'granted' | 'denied', answer: 'granted' | 'denied' = 'granted') => {
  const order: string[] = [];
  const global = {
    permission: initial as 'default' | 'granted' | 'denied',
    requestPermission: vi.fn(() => {
      order.push('requestPermission');
      return Promise.resolve(answer);
    }),
  } satisfies NotificationGlobal;
  return { global, order };
};

const ORIGIN = 'chrome-extension://abcdefghijklmnop';
const ADDRESS = 'chrome://settings/content/siteDetails?site=chrome-extension%3A%2F%2Fabcdefghijklmnop';

const make = (options: {
  status?: ReturnType<typeof statusOf>;
  notification?: ReturnType<typeof notificationOf>;
  query?: () => Promise<PermissionStatus>;
  openTab?: (url: string) => Promise<unknown>;
}) => {
  const query = vi.fn(options.query ?? (() => Promise.resolve(options.status!.status)));
  const permission = notificationPermissionOf({
    permissions: () => ({ query }),
    notification: () => options.notification?.global,
    origin: () => ORIGIN,
    ...(options.openTab && { openTab: options.openTab }),
  });
  return { permission, query };
};

describe('seam NotificationPermission — the default', () => {
  it('state: the permission’s own state; where the query fails, what Notification says', async () => {
    const status = statusOf('prompt');
    expect(await make({ status }).permission.state()).toBe('prompt');
    status.move('granted');
    expect(await make({ status }).permission.state()).toBe('granted');
    const failing = make({
      query: () => Promise.reject(new Error('not here')),
      notification: notificationOf('denied'),
    });
    expect(await failing.permission.state()).toBe('denied');
    const nothing = make({ query: () => Promise.reject(new Error('not here')) });
    expect(await nothing.permission.state()).toBe('unknown');
  });

  it('ask: requestPermission at once, before anything is awaited, only while Chrome would ask; the state after', async () => {
    const status = statusOf('prompt');
    const notification = notificationOf('default');
    const { permission, query } = make({ status, notification });
    const answer = permission.ask();
    // Synchronously, inside the gesture: the question is asked before the permission's state was even read.
    expect(notification.global.requestPermission).toHaveBeenCalledTimes(1);
    expect(query).not.toHaveBeenCalled();
    status.move('granted');
    expect(await answer).toBe('granted');
  });

  it('ask: a decided state is never asked again; a refusal is the state `denied`', async () => {
    for (const decided of ['granted', 'denied'] as const) {
      const notification = notificationOf(decided);
      const { permission } = make({ status: statusOf(decided), notification });
      expect(await permission.ask()).toBe(decided);
      expect(notification.global.requestPermission).not.toHaveBeenCalled();
    }
    const status = statusOf('prompt');
    const refused = notificationOf('default', 'denied');
    refused.global.requestPermission.mockImplementation(() => {
      status.move('denied');
      return Promise.resolve('denied');
    });
    expect(await make({ status, notification: refused }).permission.ask()).toBe('denied');
  });

  it('ask: a page without Notification asks nothing and says the state', async () => {
    expect(await make({ status: statusOf('prompt') }).permission.ask()).toBe('prompt');
  });

  it('watch: now and on every change, without a reload; the unsubscribe stops it', async () => {
    const status = statusOf('prompt');
    const { permission } = make({ status });
    const seen: NotifyPermission[] = [];
    const stop = permission.watch(state => seen.push(state));
    await settle(() => expect(seen).toEqual(['prompt']));
    status.move('denied');
    expect(seen).toEqual(['prompt', 'denied']);
    stop();
    status.move('granted');
    await idle();
    expect(seen).toEqual(['prompt', 'denied']);
  });

  it('settings: the address of Chrome’s site settings of the extension; opened where Chrome allows, else false', async () => {
    const opened: string[] = [];
    const { permission } = make({
      status: statusOf('denied'),
      openTab: url => {
        opened.push(url);
        return Promise.resolve();
      },
    });
    expect(permission.settingsAddress()).toBe(ADDRESS);
    expect(await permission.openSettings()).toBe(true);
    expect(opened).toEqual([ADDRESS]);
    const refused = make({ status: statusOf('denied'), openTab: () => Promise.reject(new Error('not allowed')) });
    expect(await refused.permission.openSettings()).toBe(false);
    expect(await make({ status: statusOf('denied') }).permission.openSettings()).toBe(false);
  });
});
