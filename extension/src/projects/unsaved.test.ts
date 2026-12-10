import { createAutosave } from './autosave';
import { CompanionError } from './types';
import { createUnsavedEdits } from './unsaved';
import { describe, expect, it, vi } from 'vitest';

const place = { key: 'project:p:a', label: '~/p/a', name: 'a', hash: '#/projects/p/a' };
const edit = { text: 'mine', baseHash: 'h1', savedText: 'one', state: { kind: 'offline' } as const, cutText: null };

describe('the page’s unsaved edits', () => {
  it('asks before a reload only while something is kept or being left, and keeps one edit per place', async () => {
    const win = new EventTarget() as unknown as Window;
    const asks = (): boolean => !win.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    const unsaved = createUnsavedEdits(win);
    expect(asks()).toBe(false);
    let done!: () => void;
    unsaved.leaving(place.key, new Promise<void>(resolve => (done = resolve)));
    expect(asks()).toBe(true);
    done();
    await unsaved.ready(place.key);
    expect(asks()).toBe(false);
    unsaved.keep(place, edit);
    unsaved.keep(place, { ...edit, text: 'newer' });
    expect(asks()).toBe(true);
    expect(unsaved.list()).toHaveLength(1);
    expect(unsaved.take(place.key)?.text).toBe('newer');
    expect(unsaved.take(place.key)).toBeNull();
    expect(asks()).toBe(false);
  });
  it('a leave that failed holds nothing up', async () => {
    const unsaved = createUnsavedEdits();
    unsaved.leaving('a', Promise.reject(new Error('no')));
    await unsaved.ready();
  });
});

describe('an autosave that goes on with a kept edit', () => {
  const resumed = (state: Parameters<typeof createAutosave>[0]['resume'] & object) => {
    const save = vi.fn(() => Promise.resolve({ hash: 'h2' }));
    const autosave = createAutosave({
      baseHash: 'h1',
      savedText: 'one',
      resume: state,
      read: () => Promise.resolve('mine'),
      save,
    });
    return { save, autosave };
  };
  it('writes it from its own version where the disk is still that one, and meets a newer one as a conflict', async () => {
    const same = resumed({ state: { kind: 'conflict', currentHash: 'x' }, cutText: null });
    same.autosave.reconcile({ text: 'one', hash: 'h1' }, 'mine');
    await vi.waitFor(() => expect(same.save).toHaveBeenCalledWith('mine', 'h1', 'auto'));
    const newer = resumed({ state: { kind: 'offline' }, cutText: null });
    expect(newer.autosave.reconcile({ text: 'theirs', hash: 'h9' }, 'mine')).toBe('conflict');
    await newer.autosave.flush('explicit');
    expect(newer.save).not.toHaveBeenCalled();
  });
  it('a write cut off stays cut off', async () => {
    const { save, autosave } = resumed({ state: { kind: 'interrupted' }, cutText: 'mine' });
    expect(autosave.reconcile({ text: 'one', hash: 'h1' }, 'mine')).toBe('kept');
    await autosave.flush('auto');
    expect(save).not.toHaveBeenCalled();
    expect(autosave.state.kind).toBe('interrupted');
  });
  it('a refusal stays one', async () => {
    const { save, autosave } = resumed({
      state: { kind: 'refused', error: new CompanionError('not-mine', 'no') },
      cutText: null,
    });
    await autosave.flush('explicit');
    expect(save).not.toHaveBeenCalled();
  });
});
