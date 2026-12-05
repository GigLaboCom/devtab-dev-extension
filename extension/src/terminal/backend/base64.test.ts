// @vitest-environment node
/**
 * The terminal's base64 (./base64.ts): the RFC's vectors, Node's own encoding of random bytes, the round trip, what is
 * not base64, and linear work — counted, never timed (`growth`).
 *
 * `growth` counts V8's block counters, which a function gets when it is compiled after counting started; this package's
 * tests do not preload the counter for every file, so it is imported first here, before the module it counts.
 */
import '@workspace/tools-shared/count-steps';
import { fromBase64, toBase64 } from './base64';
import { GROWTH_BOUND, growth } from '@workspace/tools-shared/growth';
import { describe, expect, it } from 'vitest';

/** Bytes from a fixed seed (mulberry32): the same on every run. */
const randomBytes = (length: number, seed = 0x5eed): Uint8Array => {
  let state = seed;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    bytes[i] = (t ^ (t >>> 14)) & 255;
  }
  return bytes;
};

describe('base64', () => {
  it('the RFC 4648 vectors', () => {
    const vectors: [string, string][] = [
      ['', ''],
      ['f', 'Zg=='],
      ['fo', 'Zm8='],
      ['foo', 'Zm9v'],
      ['foob', 'Zm9vYg=='],
      ['fooba', 'Zm9vYmE='],
      ['foobar', 'Zm9vYmFy'],
    ];
    for (const [text, base64] of vectors) {
      expect(toBase64(new TextEncoder().encode(text))).toBe(base64);
      expect(new TextDecoder().decode(fromBase64(base64))).toBe(text);
    }
  });

  it('base64_round_trip: 0, 1, 2, 3 and 65 536 random bytes, as Node encodes them', () => {
    for (const length of [0, 1, 2, 3, 65_536]) {
      const bytes = randomBytes(length, length + 1);
      const text = toBase64(bytes);
      expect(text).toBe(Buffer.from(bytes).toString('base64'));
      expect(fromBase64(text)).toEqual(bytes);
    }
  });

  it('text that is not base64 is a RangeError', () => {
    for (const bad of ['abc', 'Zg=', 'Z===', 'Zm=v', '@@@@', 'Zm9v\n', 'Zm9vé===', '=Zm9'])
      expect(() => fromBase64(bad), bad).toThrow(RangeError);
  });

  it('base64_is_linear: 1 MiB is sixteen times the work of 64 KiB', () => {
    // A block at least for each three bytes encoded; four sextets read for each three bytes decoded.
    expect(growth(toBase64, randomBytes, 65_536, { factor: 16, units: n => n / 4 })).toBeLessThan(GROWTH_BOUND);
    expect(growth(fromBase64, n => toBase64(randomBytes(n)), 65_536, { factor: 16, units: n => n / 4 })).toBeLessThan(
      GROWTH_BOUND,
    );
  });
});
