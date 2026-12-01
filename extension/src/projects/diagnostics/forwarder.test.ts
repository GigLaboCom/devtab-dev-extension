/**
 * The Projects page's diagnostics for the companion (./forwarder.ts) over a real connection to the scripted companion
 * (scripts/e2e-projects/companion.mjs with `log`: it offers `log.write`): what is kept and sent by the page's setting
 * and the companion's level, batches, the pauses after `rate-limited`, a partial batch and `disk-low`, a companion
 * without the method, the other parts' records — and the contract's own vectors and schema
 * (../api/companion-api-v1/vectors/log.write.json, methods/log.write.schema.json).
 */
import { FLUSH_MS, MAX_BACKOFF_MS, companionDiagnostics } from './forwarder';
import {
  LOG_WRITE,
  MAX_BATCH_BYTES,
  MAX_BATCH_RECORDS,
  VISIT,
  logWriteResult,
  recordsBudget,
  refusalOf,
} from './logWrite';
import { memoryDiagnosticsSetting } from '../../shared/diagnostics/setting';
import schema from '../api/companion-api-v1/methods/log.write.schema.json';
import vectors from '../api/companion-api-v1/vectors/log.write.json';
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
    logRate?: number;
    send?: DiagnosticsLevel;
    kept?: KeptRecords;
    clock?: { now: number };
  } = {},
) => {
  const clock = options.clock ?? { now: 1_000 };
  const fake = fakeCompanion({
    log: options.log === undefined ? 'debug' : options.log,
    now: () => clock.now,
    ...(options.logRate && { logRate: options.logRate }),
  });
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
    const { fake, manual, debug, sent } = await setup({ log: 'warn' });
    const msgs = () =>
      (sent() as { params: { records: { msg: string }[] } }[]).map(c => c.params.records.map(r => r.msg));
    debug.info('before the first answer');
    await manual.fire();
    debug.info('after the companion said warn');
    debug.warn('a warning');
    await manual.fire();
    // The first went before the page knew the level: the companion dropped it.
    expect(msgs()).toEqual([['before the first answer'], ['a warning']]);
    expect(fake.companion.logs.map(b => b.records.map(r => r.msg))).toEqual([['a warning']]);
    fake.companion.setLogLevel('off');
    debug.error('one more');
    await manual.fire();
    debug.error('not sent');
    expect(manual.delays()).toEqual([]);
    expect(msgs()).toHaveLength(3);
    expect(fake.companion.logs).toHaveLength(1);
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

  it('waits as long as an answer says when the companion took only part of a batch (over its rate)', async () => {
    const { fake, manual, debug, clock } = await setup({ logRate: 1 });
    debug.warn('first');
    debug.warn('over the rate');
    await manual.fire();
    expect(fake.companion.logs.flatMap(b => b.records).map(r => r.msg)).toEqual(['first']);
    debug.warn('later');
    expect(manual.delays()).toEqual([60_000]);
    clock.now += 60_000;
    await manual.fire();
    expect(fake.companion.logs.flatMap(b => b.records).map(r => r.msg)).toEqual(['first', 'later']);
  });

  it('drops a batch below the disk floor (`disk-low`) and sends nothing for a minute', async () => {
    const { fake, manual, debug, clock, sent } = await setup();
    fake.companion.failNext(LOG_WRITE, 'disk-low', { freeBytes: 1, floorBytes: 2 });
    debug.warn('lost to the disk');
    await manual.fire();
    debug.warn('after the pause');
    expect(manual.delays()).toEqual([MAX_BACKOFF_MS]);
    clock.now += MAX_BACKOFF_MS;
    await manual.fire();
    expect(sent()).toHaveLength(2);
    expect(fake.companion.logs.flatMap(b => b.records).map(r => r.msg)).toEqual(['after the pause']);
  });

  it('stops when the person turns it off while the page is open (`unknown-method`)', async () => {
    const { fake, manual, debug, sent } = await setup();
    fake.companion.failNext(LOG_WRITE, 'unknown-method', { method: LOG_WRITE });
    debug.warn('refused');
    await manual.fire();
    debug.warn('kept for nobody');
    expect(manual.delays()).toEqual([]);
    expect(sent()).toHaveLength(1);
  });

  it('keeps a batch to the 32 KiB of the whole request', async () => {
    const { fake, manual, debug, sent } = await setup();
    const long = 'é'.repeat(200);
    for (let i = 0; i < MAX_BATCH_RECORDS; i++)
      debug.event('warn', 'projects.test', long, { a: long, b: long, c: long, d: long, e: long, f: long });
    while ((await manual.fire()) !== null);
    const batches = sent() as { params: unknown }[];
    expect(batches.length).toBeGreaterThan(1);
    for (const batch of batches)
      expect(new TextEncoder().encode(JSON.stringify(batch.params)).length).toBeLessThanOrEqual(MAX_BATCH_BYTES);
    expect(fake.companion.logs.flatMap(b => b.records)).toHaveLength(MAX_BATCH_RECORDS);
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

describe('`log.write` of the contract (../api/companion-api-v1/)', () => {
  type Vector = {
    request: { params: { visit: string; records: Record<string, unknown>[] } };
    response: { result?: unknown; error?: { code: string; data?: Record<string, unknown> } };
  };
  const list = vectors as unknown as Vector[];
  const params = schema.params as unknown as {
    properties: { records: { maxItems: number }; visit: { pattern: string } };
    $defs: { BrowserLogRecord: { properties: Record<string, { maxLength?: number; pattern?: string }> } };
  };

  it('the page keeps to the schema’s limits and patterns', () => {
    const record = params.$defs.BrowserLogRecord.properties;
    expect(MAX_BATCH_RECORDS).toBe(params.properties.records.maxItems);
    expect(VISIT.source).toBe(params.properties.visit.pattern);
    expect(CATEGORY.source).toBe(record.cat!.pattern);
    expect(MAX_TEXT).toBe(record.msg!.maxLength);
    expect(schema.params.description).toContain('32 KiB');
    expect(MAX_BATCH_BYTES).toBe(32 * 1024);
    expect(MAX_FIELDS).toBe(12);
    expect(FIELD.source).toBe('^[a-z][a-zA-Z0-9]{0,31}$');
    expect(recordsBudget('v8Kq2Lr0')).toBeLessThan(MAX_BATCH_BYTES);
  });

  it('every answer of the vectors is read, and every refusal has its course', () => {
    for (const v of list) {
      if (v.response.result !== undefined)
        expect(logWriteResult(v.response.result)).toEqual({ retryAfterMs: null, ...(v.response.result as object) });
      else expect(v.response.error!.code).toMatch(/^(unknown-method|rate-limited)$/);
    }
    const partial = list.find(v => (v.response.result as { retryAfterMs?: number } | undefined)?.retryAfterMs);
    expect(logWriteResult(partial!.response.result)?.retryAfterMs).toBe(60_000);
    expect(logWriteResult({ accepted: 1 })).toBeNull();
    expect(refusalOf('rate-limited')).toBe('again');
    expect(refusalOf('disk-low')).toBe('pause');
    expect(refusalOf('unknown-method')).toBe('stop');
    expect(refusalOf('not-running')).toBe('later');
    expect(refusalOf('invalid-params')).toBe('drop');
  });

  it('the scripted companion answers the vectors as the companion did', async () => {
    const [off, two, mixed, partial, limited] = list as [Vector, Vector, Vector, Vector, Vector];
    const answers = async (companion: ReturnType<typeof fakeCompanion>['companion'], v: Vector) => {
      const out: unknown[] = [];
      await companion.handle(v.request, frame => out.push(frame));
      return out;
    };
    expect(await answers(fakeCompanion({ log: false }).companion, off)).toEqual([off.response]);
    const warn = fakeCompanion({ log: 'warn' }).companion;
    expect(await answers(warn, two)).toEqual([two.response]);
    expect(await answers(warn, mixed)).toEqual([mixed.response]);
    // The long record is written cut, the one naming its own connection and the one below the level are not.
    expect(warn.logs.at(-1)!.records).toEqual([expect.objectContaining({ level: 'error', cut: true })]);
    const slow = fakeCompanion({ log: 'warn', logRate: 1, now: () => 0 }).companion;
    expect(await answers(slow, partial)).toEqual([partial.response]);
    expect(await answers(slow, limited)).toEqual([limited.response]);
  });
});

vi.setConfig({ testTimeout: 10_000 });
