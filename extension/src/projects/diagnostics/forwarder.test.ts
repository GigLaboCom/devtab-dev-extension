/**
 * The Projects page's diagnostics for the companion (./forwarder.ts) over a real connection to the scripted companion
 * (scripts/e2e-projects/companion.mjs with `log`: it offers the DRAFT `log.write`): what is kept and sent by the page's
 * setting and the companion's level, batches, the pause after `rate-limited`, a companion without the method, the other
 * parts' records — and the draft's own vectors (../api/drafts/).
 */
import { FLUSH_MS, MAX_BACKOFF_MS, companionDiagnostics } from './forwarder';
import { LOG_WRITE, MAX_BATCH_RECORDS, VISIT, logWriteResult } from './logWrite';
import { memoryDiagnosticsSetting } from '../../shared/diagnostics/setting';
import vectors from '../api/drafts/log.write.json';
import { fakeCompanion } from '../companion/fakeLink';
import { createConnection } from '../connection';
import { CATEGORY, FIELD, MAX_FIELDS, MAX_TEXT, createDebug } from '@extension/logger';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DiagnosticRecord } from '../../shared/diagnostics/ring';
import type { DiagnosticsLevel } from '../../shared/diagnostics/setting';
import type { Timers } from '../companion/client';
import type { KeptRecords } from './forwarder';

const settle = async (): Promise<void> => {
  for (let i = 0; i < 30; i++) await new Promise(resolve => setTimeout(resolve, 0));
};

/** The forwarder's timers, run by the test; the delays asked are kept. */
const manualTimers = () => {
  const pending = new Map<number, { run: () => void; ms: number }>();
  let next = 1;
  const timers: Timers = {
    set: (run, ms) => (pending.set(next, { run, ms }), next++),
    clear: handle => void pending.delete(handle as number),
  };
  return {
    timers,
    delays: () => [...pending.values()].map(t => t.ms),
    async fire(): Promise<number | null> {
      const [id, timer] = [...pending].sort((a, b) => a[1].ms - b[1].ms)[0] ?? [];
      if (!timer) return null;
      pending.delete(id!);
      timer.run();
      await settle();
      return timer.ms;
    },
  };
};

const disposers: (() => void)[] = [];
afterEach(() => {
  for (const d of disposers.splice(0)) d();
});

const setup = async (
  options: {
    log?: false | 'debug' | 'info' | 'warn' | 'error';
    send?: DiagnosticsLevel;
    kept?: KeptRecords;
    clock?: { now: number };
  } = {},
) => {
  const fake = fakeCompanion({ log: options.log === undefined ? 'debug' : options.log });
  const connection = createConnection({
    permission: {
      contains: () => Promise.resolve(true),
      request: () => Promise.resolve(true),
      usable: () => true,
      onAdded: () => () => undefined,
      onRemoved: () => () => undefined,
    },
    openLink: fake.openLink,
    extension: '0.0.1',
    reload: () => undefined,
  });
  const setting = memoryDiagnosticsSetting(options.send ?? 'debug');
  const manual = manualTimers();
  const clock = options.clock ?? { now: 1_000 };
  const diagnostics = companionDiagnostics({
    connection,
    setting,
    timers: manual.timers,
    now: () => clock.now,
    visit: 'visitAAAA1',
    ...(options.kept && { kept: options.kept }),
  });
  disposers.push(
    () => diagnostics.dispose(),
    () => connection.dispose(),
  );
  await connection.start();
  await settle();
  const sent = () => fake.ports.flatMap(p => p.sent).filter(f => (f as { method?: string }).method === LOG_WRITE);
  return { fake, connection, setting, manual, diagnostics, clock, sent, debug: createDebug('projects:test') };
};

describe('the page’s records go to a companion that accepts them', () => {
  it('in batches every two seconds, with the page’s visit and where they were written', async () => {
    const { fake, manual, debug, sent } = await setup();
    debug.event('warn', 'projects.autosave', 'save retried', { attempt: 2, code: 'rate-limited' });
    debug.info('opened a project');
    expect(sent()).toEqual([]);
    expect(manual.delays()).toEqual([FLUSH_MS]);
    await manual.fire();
    expect(fake.companion.logs).toEqual([
      {
        visit: 'visitAAAA1',
        records: [
          expect.objectContaining({ level: 'warn', cat: 'projects.autosave', msg: 'save retried', ctx: 'page' }),
          expect.objectContaining({ level: 'info', cat: 'projects.test', msg: 'opened a project', ctx: 'page' }),
        ],
      },
    ]);
  });

  it('at once when a batch is full, at most fifty records each', async () => {
    const { fake, manual, debug } = await setup();
    for (let i = 0; i < 120; i++) debug.event('info', 'projects.test', 'step', { i });
    while ((await manual.fire()) !== null);
    expect(fake.companion.logs.map(b => b.records.length)).toEqual([MAX_BATCH_RECORDS, MAX_BATCH_RECORDS, 20]);
    expect(fake.companion.logs.flatMap(b => b.records).map(r => (r.fields as { i: number }).i)).toEqual(
      Array.from({ length: 120 }, (_, i) => i),
    );
  });

  it('by the page’s setting: Off keeps and sends nothing; Errors only errors', async () => {
    const { fake, manual, debug, setting } = await setup({ send: 'off' });
    debug.error('failed', new Error('x'));
    expect(manual.delays()).toEqual([]);
    await setting.set('error');
    debug.warn('a warning');
    debug.error('an error');
    await manual.fire();
    expect(fake.companion.logs.flatMap(b => b.records).map(r => r.msg)).toEqual(['an error']);
  });

  it('by the companion’s level from its answer, the stricter one winning; `off` stops the page', async () => {
    const { fake, manual, debug } = await setup({ log: 'warn' });
    debug.info('before the first answer');
    await manual.fire();
    debug.info('after the companion said warn');
    debug.warn('a warning');
    await manual.fire();
    expect(fake.companion.logs.map(b => b.records.map(r => r.msg))).toEqual([
      ['before the first answer'],
      ['a warning'],
    ]);
    fake.companion.setLogLevel('off');
    debug.error('one more');
    await manual.fire();
    debug.error('not sent');
    expect(manual.delays()).toEqual([]);
    expect(fake.companion.logs).toHaveLength(3);
  });

  it('waits after `rate-limited` as long as the companion says, doubling, and sends the batch again', async () => {
    const { fake, manual, debug, clock } = await setup();
    fake.companion.failNext(LOG_WRITE, 'rate-limited', { retryAfterMs: 2_000 });
    fake.companion.failNext(LOG_WRITE, 'rate-limited', { retryAfterMs: 2_000 });
    debug.warn('kept for later');
    await manual.fire();
    expect(manual.delays()).toEqual([2_000]);
    clock.now += 2_000;
    await manual.fire();
    expect(manual.delays()).toEqual([4_000]);
    clock.now += 4_000;
    await manual.fire();
    expect(fake.companion.logs.flatMap(b => b.records).map(r => r.msg)).toEqual(['kept for later']);
    expect(MAX_BACKOFF_MS).toBe(60_000);
  });

  it('drops a batch the companion refuses otherwise', async () => {
    const { fake, manual, debug } = await setup();
    fake.companion.failNext(LOG_WRITE, 'invalid-params', { field: 'records' });
    debug.warn('refused');
    await manual.fire();
    debug.warn('taken');
    await manual.fire();
    expect(fake.companion.logs.flatMap(b => b.records).map(r => r.msg)).toEqual(['taken']);
  });

  it('takes the other parts’ records when it connects and when more are kept', async () => {
    const waiting: DiagnosticRecord[] = [
      { t: 5, level: 'warn', cat: 'licence', msg: 'check failed', ctx: 'worker' },
      { t: 6, level: 'debug', cat: 'menu', msg: 'drawn', ctx: 'popup' },
    ];
    let kept: () => void = () => undefined;
    const store: KeptRecords = {
      take: () => Promise.resolve({ records: waiting.splice(0), dropped: 3 }),
      onKept: listener => ((kept = listener), () => undefined),
    };
    const { fake, manual, setting } = await setup({ kept: store, send: 'warn' });
    expect(setting).toBeDefined();
    await manual.fire();
    expect(fake.companion.logs.flatMap(b => b.records).map(r => [r.ctx, r.msg])).toEqual([
      ['page', 'log dropped'],
      ['worker', 'check failed'],
    ]);
    waiting.push({ t: 7, level: 'error', cat: 'viewer', msg: 'module failed', ctx: 'viewer' });
    kept();
    await settle();
    await manual.fire();
    expect(fake.companion.logs.at(-1)!.records.map(r => r.msg)).toEqual(['log dropped', 'module failed']);
  });
});

describe('a companion that does not accept records', () => {
  it('is sent nothing, and the page keeps nothing for it', async () => {
    const { fake, manual, debug, sent } = await setup({ log: false });
    expect(fake.companion.welcome.methods).not.toContain(LOG_WRITE);
    for (let i = 0; i < 10; i++) debug.error('an error');
    expect(manual.delays()).toEqual([]);
    expect(sent()).toEqual([]);
  });

  it('the page let go: its records go nowhere', async () => {
    const { fake, manual, debug, diagnostics } = await setup();
    diagnostics.dispose();
    debug.error('after leaving');
    expect(manual.delays()).toEqual([]);
    expect(fake.companion.logs).toEqual([]);
  });
});

describe('the DRAFT `log.write` (../api/drafts/)', () => {
  it('its vectors are in the shape the page sends and reads', () => {
    const [ok, limited] = vectors as unknown as [
      { request: { params: { visit: string; records: DiagnosticRecord[] } }; response: { result: unknown } },
      { response: { error: { code: string; data: { retryAfterMs: number } } } },
    ];
    expect(ok.request.params.visit).toMatch(VISIT);
    for (const record of ok.request.params.records) {
      expect(record.cat).toMatch(CATEGORY);
      expect(record.msg.length).toBeLessThanOrEqual(MAX_TEXT);
      expect(Object.keys(record.fields ?? {}).length).toBeLessThanOrEqual(MAX_FIELDS);
      for (const key of Object.keys(record.fields ?? {})) expect(key).toMatch(FIELD);
    }
    expect(logWriteResult(ok.response.result)).toEqual({ accepted: 2, dropped: 0, level: 'warn', retryAfterMs: null });
    expect(limited.response.error.code).toBe('rate-limited');
    expect(logWriteResult({ accepted: 1 })).toBeNull();
  });

  it('the scripted companion takes the vector’s batch', async () => {
    const fake = fakeCompanion({ log: 'warn' });
    const out: unknown[] = [];
    const [ok] = vectors as unknown as [{ request: unknown; response: unknown }];
    await fake.companion.handle(ok.request, frame => out.push(frame));
    expect(out).toEqual([ok.response]);
  });
});

vi.setConfig({ testTimeout: 10_000 });
