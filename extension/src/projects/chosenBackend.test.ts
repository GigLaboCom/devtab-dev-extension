import { chosenBackend } from './behaviors';
import { fakeCompanion } from './companion/fakeLink';
import { createConnection } from './connection';
import { demoBackend } from './demo/backend';
import { settle } from '@src/test/settle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from './backend';
import type { CompanionEvent } from './types';

/** Chrome's permission, given when it is asked for. */
const gate = () => {
  let granted = false;
  return {
    contains: () => Promise.resolve(granted),
    request: () => Promise.resolve((granted = true)),
    usable: () => true,
    onAdded: () => () => undefined,
    onRemoved: () => () => undefined,
  };
};

/** The page's backend over a companion not connected yet and a demo, whose own events the test says. */
const page = () => {
  const fake = fakeCompanion({ methods: 'all' });
  const told = new Set<(event: CompanionEvent) => void>();
  const demo: ProjectBackend = {
    ...demoBackend({ wait: () => Promise.resolve() }),
    subscribe(_project, onEvent) {
      told.add(onEvent);
      return () => told.delete(onEvent);
    },
  };
  const backend = chosenBackend(
    createConnection({ permission: gate(), openLink: fake.openLink, extension: '1', reload: vi.fn() }),
    demo,
  );
  const changed = { name: 'projects.changed', project: null, data: {} } as CompanionEvent;
  return { fake, backend, told, demoTells: () => [...told].forEach(tell => tell(changed)) };
};

let backend: ProjectBackend | null = null;
afterEach(() => {
  backend?.dispose();
  backend = null;
});

describe('the one backend a page has', () => {
  it('who subscribed while the demo stood in hears the companion once it answers, and the demo no more', async () => {
    const made = page();
    ({ backend } = made);
    const heard: string[] = [];
    const undo = backend.subscribe(null, event => heard.push(event.name));
    void backend.connect();
    await settle(() => expect(made.backend.status().state).toBe('no-permission'));
    made.demoTells();
    expect(heard).toEqual(['projects.changed']);

    await backend.requestPermission();
    await settle(() => expect(made.backend.status().state).toBe('ready'));
    heard.length = 0;
    made.demoTells();
    expect(heard).toEqual([]);
    const data = { id: 's_aaaaaaaaaa', version: 'v2', name: 'a', language: 'rust', deleted: false };
    made.fake.emit('scratch.changed', null, data);
    await settle(() => expect(heard).toEqual(['scratch.changed']));

    undo();
    made.fake.emit('scratch.changed', null, data);
    made.demoTells();
    expect(made.told.size).toBe(0);
    expect(heard).toEqual(['scratch.changed']);
  });
});
