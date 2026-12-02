/**
 * The contract of a provider of sync (./provider.ts, D59): one suite every implementation passes (./providers.test.ts runs
 * it on the fake one, Chrome sync and the companion's disk). It names no implementation: what the harness gives is a
 * provider that can be reached (`ready` — the companion connected).
 */
import { describe, expect, it } from 'vitest';
import type { ProviderAnswer, ScratchSyncProvider } from './provider';

export interface ProviderHarness {
  provider: ScratchSyncProvider;
  /** Waits until it can be reached. */
  ready?(): Promise<void>;
}

const value = <T>(answer: ProviderAnswer<T>): T => {
  if (!answer.ok) throw new Error(`not done: ${JSON.stringify(answer)}`);
  return answer.value;
};

export const providerContract = (name: string, make: () => ProviderHarness): void => {
  describe(`ScratchSyncProvider contract: ${name}`, () => {
    const reached = async (): Promise<ScratchSyncProvider> => {
      const { provider, ready } = make();
      await ready?.();
      expect(provider.unavailable()).toBeNull();
      return provider;
    };

    it('starts empty; a scratch made is listed with a version and read back whole', async () => {
      const provider = await reached();
      expect(await provider.list()).toEqual([]);
      const made = value(await provider.create({ name: 'probe', language: 'python', text: 'print(1)\n' }));
      expect(made.version).toBeTruthy();
      const listed = await provider.list();
      expect(listed.map(r => [r.id, r.name, r.language, r.version])).toEqual([
        [made.id, 'probe', 'python', made.version],
      ]);
      expect(await provider.read(made.id)).toMatchObject({
        id: made.id,
        name: 'probe',
        language: 'python',
        text: 'print(1)\n',
        version: made.version,
      });
      expect(await provider.read('s_aaaaaaaaaa')).toBeNull();
    });

    it('writes a text from the version it was read at; the version moves', async () => {
      const provider = await reached();
      const made = value(await provider.create({ name: 'a', language: 'text', text: 'one' }));
      const written = value(await provider.write(made.id, made.version, { text: 'two' }));
      expect(written.version).not.toBe(made.version);
      expect((await provider.read(made.id))?.text).toBe('two');
    });

    it('a text from an older version is a conflict with the version there now; nothing is written', async () => {
      const provider = await reached();
      const made = value(await provider.create({ name: 'a', language: 'text', text: 'one' }));
      const written = value(await provider.write(made.id, made.version, { text: 'two' }));
      expect(await provider.write(made.id, made.version, { text: 'three' })).toEqual({
        ok: false,
        conflict: written.version,
      });
      expect((await provider.read(made.id))?.text).toBe('two');
    });

    it('a new name or language alone is taken; the text stays', async () => {
      const provider = await reached();
      const made = value(await provider.create({ name: 'notes', language: 'text', text: '# hi\n' }));
      const renamed = value(await provider.write(made.id, made.version, { name: 'readme', language: 'markdown' }));
      expect([renamed.name, renamed.language]).toEqual(['readme', 'markdown']);
      expect(await provider.read(made.id)).toMatchObject({ name: 'readme', language: 'markdown', text: '# hi\n' });
    });

    it('deletes a scratch; one not there any more is no refusal', async () => {
      const provider = await reached();
      const a = value(await provider.create({ name: 'a', language: 'text', text: '' }));
      const b = value(await provider.create({ name: 'b', language: 'text', text: '' }));
      expect(await provider.remove(a.id)).toEqual({ ok: true, value: null });
      expect((await provider.list()).map(r => r.id)).toEqual([b.id]);
      expect(await provider.read(a.id)).toBeNull();
      expect(await provider.remove(a.id)).toEqual({ ok: true, value: null });
    });

    it('a write to a scratch not there is refused as missing', async () => {
      const provider = await reached();
      const a = value(await provider.create({ name: 'a', language: 'text', text: '' }));
      await provider.remove(a.id);
      expect(await provider.write(a.id, a.version, { text: 'x' })).toEqual({
        ok: false,
        refused: { kind: 'missing' },
      });
    });
  });
};
