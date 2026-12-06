#!/usr/bin/env node
// The tools' tours in the built extension, as a check (decision D74 of the developer documents; the files:
// scripts/tool-docs/lib.mjs): every step of every tour of packages/tools/ui/<id>/docs/tour.yaml finds its target — one
// element, by the words of the run's language or by its `data-doc` marker — does what it says, and reaches what it
// expects; at each `shot` the tool's body is read as a text snapshot (Playwright's ariaSnapshot: roles, names, values —
// no pixels, no fonts, the same on every machine), and its hash is compared with docs/docs.lock.json.
//
// Each tour runs in a browser context of its own (a fresh profile; the page's clock and randomness are the context's):
// English, light, 1280×800, UTC, the page's time held at the tour's `env.clock`, its clipboard replaced (nothing reaches
// the machine's). The run waits for the page by turns, limited only against a hang (AGENTS.md "Tests: Behaviour, Never
// the Machine's Speed"); nothing it checks depends on how fast the machine is.
//
// What fails: a target or a focus not found or found twice, an expectation not reached, an error on the page — the step
// and what was found are named. What does not fail: a snapshot that differs from the lock while the tour passes — the page
// changed, someone looks (the snapshot of this run is written to .state/tours/<id>/<shot>.yml next to the accepted one
// in docs/snapshots/); --accept takes the run's snapshots and writes the lock.
//
// Run by scripts/e2e-check.mjs as its step `tours` (pnpm test:e2e -- --only=tours), or alone:
//   node scripts/e2e-tours.mjs [<dist>] [--only=<id>,…] [--repeat=<n>] [--accept] [--lang=<code>]
//   --repeat  run every tour n times and check that each run gives the same snapshots (2: the determinism check)
//   --accept  write the run's snapshots to docs/snapshots/ and docs.lock.json (refused while scripts/tool-docs.mjs finds
//             something broken)
//   --lang    run in another language of the product (extension/src/i18n/locales/<code>: `ru`, `pt_BR`): the browser's
//             language and `locale` are that language's, as a film in it is shot (the extension's own setting stays
//             `auto`), and every word a step names or expects is that language's — a check that the tours hold before
//             a film is shot in it. The snapshots are taken but not compared or written: the lock is English.

/* global window -- page.evaluate callbacks and init scripts run in the page */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  checkDocs,
  docsDir,
  documentedTools,
  fill,
  fixtureText,
  hash,
  kitCatalogues,
  lockNow,
  readAll,
  readCatalogues,
  readLock,
  readTour,
  ROOT,
  SOURCE,
  toolDir,
  writeLock,
} from './tool-docs/lib.mjs';

const ROLES = [
  'button',
  'checkbox',
  'radio',
  'combobox',
  'option',
  'textbox',
  'tab',
  'switch',
  'link',
  'slider',
  'spinbutton',
];
/** Turns of waiting for the page (each a short pause): only against a hang, never what is checked. */
const HANG_TURNS = 400;
const TURN_MS = 25;
const VIEWPORT = { width: 1280, height: 800 };

const normalize = text =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * A parameter's value in the run's language (scripts/tool-docs/tour.schema.json, `parameter`): a message (`ui:<key>`);
 * a message with parameters of its own (`{ says, with }`); a quantity (`{ quantity, unit }`, as Intl writes it with the
 * unit's long name — `40 minutes`, `40 минут`); a number (`{ number, decimals, grouping }`, Latin digits, as the tools'
 * formatNumber writes it — `8.77`, `8,77`); a weekday (`{ weekday: '2024-01-15' }` — `Monday`, `понедельник`); a month
 * (`{ month: 2 }` — `February`, `февраль`); a list of parameters, one after another (a text the tool puts together:
 * `1 script, 1 image`); or the value as it is.
 */
export const parameterOf = (value, words) => {
  const tag = (words.code ?? SOURCE).replace(/_/g, '-');
  if (typeof value === 'string') return wordsOf(value, null, words);
  if (Array.isArray(value)) return value.map(part => String(parameterOf(part, words))).join('');
  if (value && typeof value === 'object') {
    if ('says' in value) return wordsOf(value.says, value.with ?? null, words);
    if ('number' in value)
      return new Intl.NumberFormat(`${tag}-u-nu-latn`, {
        ...(value.decimals !== undefined && {
          minimumFractionDigits: value.decimals,
          maximumFractionDigits: value.decimals,
        }),
        ...(value.grouping === false && { useGrouping: false }),
      }).format(value.number);
    if ('weekday' in value)
      return new Intl.DateTimeFormat(tag, { weekday: 'long', timeZone: 'UTC' }).format(
        new Date(`${value.weekday}T12:00:00Z`),
      );
    if ('month' in value)
      return new Intl.DateTimeFormat(tag, { month: 'long', timeZone: 'UTC' }).format(
        Date.UTC(2023, value.month - 1, 1),
      );
    return new Intl.NumberFormat(tag, { style: 'unit', unit: value.unit, unitDisplay: 'long' }).format(value.quantity);
  }
  return value;
};

/** What an expectation's `says` stands for in the run's language: a message or a literal, or a list of parts in a row. */
export const saysOf = (says, params, words) =>
  Array.isArray(says) ? parameterOf(says, words) : wordsOf(says, params, words);

/**
 * The words a reference stands for in the run's language: a message of a catalogue, filled with its parameters.
 * `words`: `{ ui, kit, code }` — the catalogues of the language `code` (English when it is not given).
 */
export const wordsOf = (ref, params, words) => {
  const m = /^(ui|kit):(.+)$/.exec(ref);
  if (!m) return ref;
  const message = words[m[1]][m[2]];
  if (message === undefined) throw new Error(`no ${ref} in the ${m[1] === 'ui' ? 'tool’s' : 'kit’s'} catalogue`);
  const filled = params
    ? Object.fromEntries(Object.entries(params).map(([k, v]) => [k, parameterOf(v, words)]))
    : undefined;
  return fill(message, filled, words.code ?? SOURCE);
};

/** A target as a Playwright locator inside `scope`. */
export const locate = (scope, target, words) => {
  const t = typeof target === 'string' ? { at: target } : target;
  const root = t.in ? locate(scope, t.in, words) : scope;
  const [, kind, name] = t.at ? /^(ui|kit|doc):(.+)$/.exec(t.at) : [];
  if (kind === 'doc') return root.locator(`[data-doc="${name}"]`);
  // An accessible name put together from parts (`name`), or a message (`at`, with its parameters).
  const text = t.name ? String(parameterOf(t.name, words)) : wordsOf(t.at, t.with, words);
  if (t.role) return root.getByRole(t.role, { name: text, exact: true });
  return ROLES.reduce(
    (l, role) => l.or(root.getByRole(role, { name: text, exact: true })),
    root.getByLabel(text, { exact: true }),
  );
};

const describe = target => (typeof target === 'string' ? target : JSON.stringify(target));

/** Repeats `probe` until it says ok, a turn apart, up to HANG_TURNS turns: `{ ok, got, turns }`. */
export const until = async (page, probe) => {
  let last;
  for (let turn = 0; turn < HANG_TURNS; turn++) {
    last = await probe();
    if (last.ok) return { ...last, turns: turn };
    await page.waitForTimeout(TURN_MS);
  }
  return { ...last, turns: HANG_TURNS };
};

/** Exactly one element, visible: `{ ok, got }`. */
export const single = async locator => {
  const n = await locator.count();
  if (n !== 1) return { ok: false, got: `${n} elements` };
  return (await locator.isVisible()) ? { ok: true } : { ok: false, got: 'one element, not visible' };
};

/** Does an expectation hold now? `{ ok, got }` — `got` says what the page shows instead. */
export const holds = async (page, expectation, words) => {
  const { at, says, value, state, copied } = expectation;
  if (copied !== undefined) {
    const all = await page.evaluate(() => window.__tourCopied ?? []);
    return { ok: all.at(-1) === copied, got: `copied ${JSON.stringify(all.at(-1) ?? null)}` };
  }
  const target = locate(page, at, words);
  if (state === 'hidden') {
    const n = await target.count();
    return { ok: n === 0 || !(await target.first().isVisible()), got: `${n} visible` };
  }
  const one = await single(target);
  if (!one.ok) return one;
  if (says !== undefined) {
    const want = normalize(saysOf(says, expectation.with, words));
    const found = await target.evaluate((el, w) => {
      const norm = s =>
        String(s ?? '')
          .replace(/\s+/g, ' ')
          .trim();
      const own = norm(el.innerText ?? el.textContent);
      if (own === w) return { ok: true };
      const inner = [...el.querySelectorAll('*')].some(d => norm(d.innerText ?? d.textContent) === w);
      return { ok: inner, got: own };
    }, want);
    if (!found.ok) return { ok: false, got: `says ${JSON.stringify(found.got)}, expected ${JSON.stringify(want)}` };
  }
  if (value !== undefined) {
    const got = await target.inputValue();
    if (got !== value) return { ok: false, got: `value ${JSON.stringify(got)}` };
  }
  if (state === 'checked' || state === 'unchecked') {
    const checked = await target.isChecked();
    if (checked !== (state === 'checked')) return { ok: false, got: checked ? 'checked' : 'unchecked' };
  }
  if (state === 'enabled' || state === 'disabled') {
    const enabled = await target.isEnabled();
    if (enabled !== (state === 'enabled')) return { ok: false, got: enabled ? 'enabled' : 'disabled' };
  }
  return { ok: true };
};

/** The tool's body as text: every part of the frame but its head and the host's history line, ariaSnapshot. */
const snapshotOf = async (page, volatile, words) => {
  const parts = page.locator('[data-doc="page"] > :not(header):not(aside)');
  const texts = [];
  for (let i = 0; i < (await parts.count()); i++) texts.push(await parts.nth(i).ariaSnapshot());
  let text = texts.join('\n');
  for (const target of volatile) {
    const found = locate(page, target, words);
    for (let i = 0; i < (await found.count()); i++) {
      const el = found.nth(i);
      const content = (await el.evaluate(e => ('value' in e ? e.value : e.textContent))) ?? '';
      if (content.trim()) text = text.split(content.trim()).join('<volatile>');
    }
  }
  return `${text}\n`;
};

/** A snapshot the page holds for two turns in a row (no work left in flight). */
const stableSnapshot = async (page, volatile, words) => {
  let last = await snapshotOf(page, volatile, words);
  const result = await until(page, async () => {
    const next = await snapshotOf(page, volatile, words);
    const ok = next === last;
    last = next;
    return { ok, got: 'still changing' };
  });
  return result.ok ? last : null;
};

/** The init script of a tour's page: the clipboard recorded, the randomness seeded when the tour says so. */
/**
 * A console error that is the harness's own, not the page's: Playwright's fake clock (`page.clock`) puts a script into
 * every frame, and a frame sandboxed without `allow-scripts` (FramedDocument, packages/ui: HTML and Markdown Preview)
 * refuses it — «Blocked script execution in 'about:srcdoc'…». Nothing in such a frame may run anyway, so the line says
 * nothing about the tool. Every other console error still fails the run.
 */
export const harnessNoise = message =>
  message.type() === 'error' && message.text().startsWith("Blocked script execution in 'about:srcdoc'");

export const pageSetup = seed => {
  const copied = [];
  Object.defineProperty(window, '__tourCopied', { value: copied });
  if (navigator.clipboard)
    Object.defineProperty(navigator.clipboard, 'writeText', {
      configurable: true,
      value: text => {
        copied.push(String(text));
        return Promise.resolve();
      },
    });
  if (seed !== null) {
    let s = seed >>> 0 || 0x2545f491;
    const next = () => ((s ^= s << 13), (s ^= s >>> 17), (s ^= s << 5), s >>> 0);
    Object.defineProperty(crypto, 'getRandomValues', {
      configurable: true,
      value: array => {
        const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
        for (let i = 0; i < bytes.length; i++) bytes[i] = next() & 255;
        return array;
      },
    });
  }
};

/**
 * Runs one tour in a context of its own. `{ ok, steps: [{ id, ok, detail }], snapshots: { <shot>: text }, errors }`;
 * the first step that fails ends the tour.
 */
export const runTour = async ({ chromium, dist, root = ROOT, id, tours, tour, words, failures }) => {
  mkdirSync(join(root, '.state/e2e/profiles'), { recursive: true });
  const profile = mkdtempSync(join(root, '.state/e2e/profiles/tour-'));
  const locale = !words.code || words.code === SOURCE ? 'en-US' : words.code.replace(/_/g, '-');
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, `--lang=${locale}`],
    viewport: VIEWPORT,
    locale,
    timezoneId: 'UTC',
    colorScheme: 'light',
  });
  const out = { ok: true, steps: [], snapshots: {}, errors: [] };
  const env = tours.data.env ?? {};
  try {
    await ctx.addInitScript(pageSetup, env.seed ?? null);
    const sw =
      ctx.serviceWorkers().find(w => w.url().endsWith('/service-worker-loader.js')) ??
      (await ctx.waitForEvent('serviceworker', { timeout: 20_000 }));
    const extension = new URL(sw.url()).host;
    const page = await ctx.newPage();
    page.on('pageerror', e => out.errors.push(String(e)));
    page.on('console', m => m.type() === 'error' && !harnessNoise(m) && out.errors.push(`console: ${m.text()}`));
    if (env.clock) await page.clock.setFixedTime(new Date(env.clock));
    await page.goto(`chrome-extension://${extension}/src/app/index.html#/tools/${id}`);
    await page.locator('[data-doc="page"]').waitFor({ timeout: 20_000 });
    /** One step: null when it passed, or what went wrong (the first thing). */
    const runStep = async step => {
      let target = null;
      if (step.at) {
        target = locate(page, step.at, words);
        const found = await until(page, () => single(target));
        if (!found.ok) {
          return `target ${describe(step.at)}: ${found.got}`;
        }
      }
      const text = step.fixture ? fixtureText(tours.fixtures[step.fixture]) : step.text;
      if (step.do === 'paste') await target.fill(text);
      else if (step.do === 'type') await target.pressSequentially(text);
      else if (step.do === 'clear') await target.fill('');
      else if (step.do === 'click') await target.click();
      else if (step.do === 'hover') await target.hover();
      else if (step.do === 'show' || step.do === 'scroll') await target.scrollIntoViewIfNeeded();
      else if (step.do === 'press') await (target ? target.press(step.keys) : page.keyboard.press(step.keys));
      else if (step.do === 'choose') {
        await target.click();
        const option = locate(page, step.option, words);
        const found = await until(page, () => single(option));
        if (!found.ok) {
          return `option ${describe(step.option)}: ${found.got}`;
        }
        await option.click();
      } else if (step.do === 'file') {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), target.click()]);
        await chooser.setFiles(join(docsDir(root, id), 'fixtures', step.fixture));
      }
      for (const expectation of step.expect ?? []) {
        const reached = await until(page, () => holds(page, expectation, words));
        if (!reached.ok) return `expected ${JSON.stringify(expectation)}: ${reached.got}`;
      }
      // The focus, as the film asks for it: exactly one part, visible (a name two parts share in a language fails here).
      if (step.focus) {
        const found = await until(page, () => single(locate(page, step.focus, words)));
        if (!found.ok) return `focus ${describe(step.focus)}: ${found.got}`;
      }
      if (step.shot) {
        const snapshot = await stableSnapshot(page, env.volatile ?? [], words);
        if (snapshot === null) {
          return `shot ${step.shot}: the page kept changing`;
        }
        out.snapshots[step.shot] = snapshot;
      }
      return null;
    };
    for (const step of tour.steps) {
      const failed = await runStep(step).catch(error => `${error?.message ?? error}`);
      out.steps.push({ id: step.id, ok: failed === null, detail: failed ?? (step.shot ? `shot ${step.shot}` : '') });
      if (failed !== null) {
        out.ok = false;
        break;
      }
    }
    if (!out.ok && failures) {
      mkdirSync(failures, { recursive: true });
      await page.screenshot({ path: join(failures, `${tour.id}.failed.png`) }).catch(() => undefined);
    }
  } finally {
    await ctx.close();
    rmSync(profile, { recursive: true, force: true });
  }
  return out;
};

/**
 * The tours of the documented tools (or `only`), each run `repeat` times. Reports through `check`; `report.tours`
 * holds each tour's snapshot hashes and how they compare with the lock. With `accept`, writes the snapshots and the
 * locks. `lang`: the run's language (English when absent); in another, the snapshots are neither compared nor written.
 */
export const runTourChecks = async ({
  chromium,
  dist,
  check,
  report,
  root = ROOT,
  only,
  repeat = 1,
  accept = false,
  lang = SOURCE,
}) => {
  const english = lang === SOURCE;
  if (!english && accept)
    throw new Error(`--accept takes the English run only (the lock is English), not --lang=${lang}`);
  const ids = documentedTools(root).filter(
    id => (!only || only.includes(id)) && existsSync(join(docsDir(root, id), 'tour.yaml')),
  );
  const kit = kitCatalogues(root);
  report.tours ??= {};
  for (const id of ids) {
    const tours = readTour(root, id);
    const ui = readCatalogues(join(toolDir(root, id), 'locales'));
    if (!ui[lang] || !kit[lang]) throw new Error(`no catalogue of ${lang} for ${id} or the kit`);
    const words = { ui: ui[lang], kit: kit[lang], code: lang };
    const lock = readLock(root, id);
    const state = join(root, '.state/tours', english ? id : `${id}.${lang}`);
    rmSync(state, { recursive: true, force: true });
    mkdirSync(state, { recursive: true });
    const checkpoints = {};
    let passed = true;
    for (const tour of tours.data.tours) {
      const runs = [];
      for (let n = 0; n < repeat; n++)
        runs.push(await runTour({ chromium, dist, root, id, tours, tour, words, failures: state }));
      const [first] = runs;
      for (const step of first.steps) check(`tours ${id}/${tour.id}: step ${step.id}`, step.ok, step.detail);
      const errors = runs.flatMap(r => r.errors);
      check(`tours ${id}/${tour.id}: no page or console errors`, errors.length === 0, errors.join(' | ').slice(0, 400));
      if (!runs.every(r => r.ok) || errors.length) {
        passed = false;
        continue;
      }
      if (repeat > 1) {
        const same = runs.every(r => JSON.stringify(r.snapshots) === JSON.stringify(first.snapshots));
        check(
          `tours ${id}/${tour.id}: ${repeat} runs give the same text snapshots`,
          same,
          Object.entries(first.snapshots)
            .map(([shot, text]) => `${shot} ${hash(text)}`)
            .join(', '),
        );
        if (!same) passed = false;
      }
      if (!english) {
        console.log(`  · ${id}/${tour.id}: in ${lang} — the snapshots are not compared (the lock is English)`);
        continue;
      }
      checkpoints[tour.id] = {};
      for (const [shot, text] of Object.entries(first.snapshots)) {
        checkpoints[tour.id][shot] = hash(text);
        writeFileSync(join(state, `${shot}.yml`), text);
      }
      const locked = lock?.tours?.[tour.id]?.checkpoints ?? {};
      const differ = Object.entries(checkpoints[tour.id]).filter(([shot, h]) => locked[shot] !== h);
      const line =
        differ.length === 0
          ? 'the snapshots agree with docs.lock.json'
          : `differs from docs.lock.json — look: ${differ.map(([shot]) => `docs/snapshots/${shot}.yml ↔ .state/tours/${id}/${shot}.yml`).join(', ')}`;
      console.log(`  ${differ.length === 0 ? '=' : '•'} ${id}/${tour.id}: ${line}`);
      report.tours[`${id}/${tour.id}`] = { snapshots: checkpoints[tour.id], agrees: differ.length === 0 };
    }
    if (!accept) continue;
    if (!passed) {
      check(`tours ${id}: accepted`, false, 'a tour failed: nothing written');
      continue;
    }
    const read = await readAll(root, [id]);
    const ctx = {
      facts: read.tools[id].facts,
      ui: read.tools[id].ui,
      kit: read.kit,
      titles: read.titles,
      tools: read.all,
    };
    const checked = await checkDocs(root, id, ctx);
    if (checked.problems.length) {
      check(
        `tours ${id}: accepted`,
        false,
        `scripts/tool-docs.mjs finds ${checked.problems.length} problem(s): nothing written`,
      );
      continue;
    }
    const snapshots = join(docsDir(root, id), 'snapshots');
    rmSync(snapshots, { recursive: true, force: true });
    mkdirSync(snapshots, { recursive: true });
    for (const name of readdirSync(state).filter(f => f.endsWith('.yml')))
      writeFileSync(join(snapshots, name), readFileSync(join(state, name)));
    writeLock(root, id, lockNow(id, { ...checked, facts: ctx.facts, ctx }, lock, checkpoints));
    check(`tours ${id}: accepted`, true, `docs/snapshots/ and docs/docs.lock.json written`);
  }
  return ids;
};

export const loadPlaywright = () => {
  for (const dir of [process.env.PLAYWRIGHT_DIR, join(ROOT, '.state/e2e/node')].filter(Boolean)) {
    try {
      return createRequire(join(resolve(dir), 'package.json'))('playwright');
    } catch {
      // the next place
    }
  }
  console.error('Playwright not found. Run `pnpm e2e:setup` (or set PLAYWRIGHT_DIR).');
  process.exit(2);
};

const main = async () => {
  const argv = process.argv.slice(2).filter(a => a !== '--');
  const flag = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const dist = resolve(argv.find(a => !a.startsWith('--')) ?? join(ROOT, 'dist'));
  if (!existsSync(join(dist, 'manifest.json'))) {
    console.error(`No built extension in ${dist} (run pnpm build, or pass the dist path).`);
    process.exit(2);
  }
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(ROOT, '.state/extension-e2e/browsers');
  const { chromium } = loadPlaywright();
  const report = { checks: [] };
  const check = (name, ok, detail = '') => {
    report.checks.push({ name, ok, detail });
    console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
    return ok;
  };
  const repeat = Number(flag('repeat') ?? 1);
  if (!(Number.isInteger(repeat) && repeat >= 1)) {
    console.error(`--repeat takes a whole number from 1 (got ${flag('repeat')}).`);
    process.exit(2);
  }
  await runTourChecks({
    chromium,
    dist,
    check,
    report,
    only: flag('only')?.split(',').filter(Boolean),
    repeat,
    accept: argv.includes('--accept'),
    lang: flag('lang') ?? SOURCE,
  });
  const failed = report.checks.filter(c => !c.ok).length;
  console.log(failed === 0 ? `\nTOURS PASSED (${report.checks.length} checks)` : `\nTOURS FAILED — ${failed} check(s)`);
  process.exit(failed === 0 ? 0 : 1);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
