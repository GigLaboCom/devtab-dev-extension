// The capture of a film (decision D74 of the developer documents; the research's §4.5): one tour of a tool's
// docs/tour.yaml in the built extension, frame by frame on Playwright's fake clock, in one language.
//
// - A browser context of its own (a fresh profile): Chrome for Testing without a window, the window 1280×800 at ×2
//   (frames 2560×1600), the language's `locale` and `--lang` (the extension's own language setting stays `auto`), light,
//   UTC, the page's clipboard replaced, the randomness seeded when the tour says so (scripts/e2e-tours.mjs's pageSetup).
// - The page's clock is installed at the tour's `env.clock` and stands; each frame moves it 1/30 s and takes a
//   screenshot. Nothing in the page moves on the machine's time, so two runs give the same frames. With
//   `env.clockStands` the page's time (Date) stays at `env.clock` for the whole film, as in the check, and only its
//   timers and animations move by frames: for a tool whose output carries the time it was made (a UUID v7), so the
//   tour's expectations are the check's, exactly.
// - Every step does what the tour says, the same way as the check (scripts/e2e-tours.mjs: the target by the words of the
//   run's language or its `data-doc` marker, exactly one and visible), and the film waits for each expectation by frames:
//   between two frames the page is given turns (the clock standing) to finish what does not need the clock. An
//   expectation not reached fails the capture, naming the step.
// - Nothing is put into the product's page: the pointer, the outline and the captions are drawn by the composition from
//   the boxes recorded here (cues.json). A frame equal to an earlier one is written once (frames are named by hash).
//
// Before a step's action come its lead frames — the pointer's way to the target, the outline appearing; a target out of
// view is first scrolled to, smoothly, as a person would.
/* global document, CSS, getComputedStyle -- locator.evaluate callbacks run in the page */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { harnessNoise, holds, locate, pageSetup, single, until } from '../../e2e-tours.mjs';
import { docsDir, fixtureText } from '../lib.mjs';
import { FILM } from './timeline.mjs';

export const VIEWPORT = { width: 1280, height: 800 };
export const DPR = 2;
/** Frames before an action: the pointer's way and the outline (0.7 s); before `show`, the outline only. */
const LEAD = { pointer: 21, show: 12 };
/** A smooth scroll to a target out of view. */
const SCROLL_FRAMES = 18;
/** Turns the page gets between two frames to finish work that does not need its clock (a worker, WebCrypto). */
const SETTLE_TURNS = 12;
const TURN_MS = 25;
/** Frames an expectation may take (with the page's clock moving): only against a hang. */
const HANG_FRAMES = 300;
/** Screenshots of a new picture until two agree (only against a raster that never settles). */
const SHOT_TRIES = 6;
/** Characters a second of `type`. */
const TYPING = 13;

const bcp47 = code => code.replace(/_/g, '-');
const ms = (n, fps) => Math.round((n * 1000) / fps);

/**
 * Captures one tour. `words`: `{ ui, kit, code }` of the language; `edition`: the words the host's history line must say
 * (the free edition's). Writes `<out>/frames/<hash>.png` and `<out>/cues.json`; returns the cues.
 */
export const captureTour = async ({ chromium, dist, root, id, code, tours, tour, words, edition, out }) => {
  const fps = FILM.fps;
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'frames'), { recursive: true });
  mkdirSync(join(root, '.state/e2e/profiles'), { recursive: true });
  const profile = mkdtempSync(join(root, '.state/e2e/profiles/film-'));
  const locale = bcp47(code);
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      `--lang=${locale}`,
      '--force-color-profile=srgb',
      // one raster thread, whole tiles: fewer ways for a picture to come out differently
      '--num-raster-threads=1',
      '--disable-partial-raster',
    ],
    viewport: VIEWPORT,
    deviceScaleFactor: DPR,
    locale,
    timezoneId: 'UTC',
    colorScheme: 'light',
  });
  const errors = [];
  const env = tours.data.env ?? {};
  try {
    await ctx.addInitScript(pageSetup, env.seed ?? null);
    const sw =
      ctx.serviceWorkers().find(w => w.url().endsWith('/service-worker-loader.js')) ??
      (await ctx.waitForEvent('serviceworker', { timeout: 20_000 }));
    const extension = new URL(sw.url()).host;
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => m.type() === 'error' && !harnessNoise(m) && errors.push(`console: ${m.text()}`));
    // The clock runs while the page loads and stops at the tour's time: the film starts there.
    const start = new Date(env.clock ?? '2026-01-15T10:00:00Z');
    await page.clock.install({ time: new Date(start.getTime() - 10_000) });
    await page.goto(`chrome-extension://${extension}/src/app/index.html#/tools/${id}`);
    await page.locator('[data-doc="page"]').waitFor({ timeout: 20_000 });
    await page.clock.pauseAt(start);
    // The time of day stands, the timers still run: Playwright's fixed time moves only the clock's ticks.
    if (env.clockStands) await page.clock.setFixedTime(start);

    // The edition in the picture: the host's history line says what the free edition says.
    const free = await until(page, async () => {
      const n = await page.getByText(edition, { exact: true }).count();
      return { ok: n === 1, got: `${n} lines «${edition}»` };
    });
    if (!free.ok) throw new Error(`the build is not the free edition: ${free.got}`);

    const frames = [];
    const written = new Set();
    let retaken = 0;
    let f = 0;
    // A screenshot of a new picture is taken again until two in a row agree: now and then the raster gives a few pixels
    // of an icon differently for one screenshot (seen on this machine), and the film would differ between runs. The
    // page's clock does not move between the two, so a real change is the same picture both times.
    let previous = null;
    const picture = async () => {
      let png = await page.screenshot({ animations: 'disabled', caret: 'hide' });
      let name = `${createHash('sha256').update(png).digest('hex').slice(0, 20)}.png`;
      for (let tries = 0; name !== previous && tries < SHOT_TRIES; tries++) {
        const again = await page.screenshot({ animations: 'disabled', caret: 'hide' });
        const second = `${createHash('sha256').update(again).digest('hex').slice(0, 20)}.png`;
        if (second === name) break;
        [png, name] = [again, second];
        retaken++;
      }
      return { png, name };
    };
    const frame = async () => {
      await page.clock.runFor(ms(f + 1, fps) - ms(f, fps));
      const { png, name } = await picture();
      if (!written.has(name)) {
        writeFileSync(join(out, 'frames', name), png);
        written.add(name);
      }
      frames.push(name);
      previous = name;
      f++;
    };
    const framesFor = async n => {
      for (let i = 0; i < n; i++) await frame();
    };
    /** A part's box; a check box or a radio button with its label (what a person sees as the control). */
    const boxOf = locator =>
      locator.evaluate(el => {
        const toggle = /^(checkbox|radio|switch)$/.test(el.getAttribute('role') ?? el.type ?? '');
        const labels = toggle
          ? [...(el.labels ?? []), ...(el.id ? document.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`) : [])]
          : [];
        const parts = [el, ...new Set(labels)];
        const rects = parts.map(p => p.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
        if (rects.length === 0) return null;
        const x = Math.min(...rects.map(r => r.left));
        const y = Math.min(...rects.map(r => r.top));
        return {
          x,
          y,
          width: Math.max(...rects.map(r => r.right)) - x,
          height: Math.max(...rects.map(r => r.bottom)) - y,
        };
      });
    const layout = () =>
      page.evaluate(() => {
        const rect = el => {
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height };
        };
        const pageEl = document.querySelector('[data-doc="page"]');
        const main = pageEl.closest('main') ?? pageEl.parentElement;
        const windowEl = main.parentElement;
        return { page: rect(pageEl), view: rect(main), window: rect(windowEl) };
      });

    /** Scrolls the target's scroll parent so the target is in view, over SCROLL_FRAMES frames (no jump). */
    const scrollTo = async locator => {
      const plan = await locator.evaluate(el => {
        let scroller = el.parentElement;
        while (
          scroller &&
          !(
            scroller.scrollHeight > scroller.clientHeight + 1 &&
            /(auto|scroll)/.test(getComputedStyle(scroller).overflowY)
          )
        )
          scroller = scroller.parentElement;
        if (!scroller) return null;
        const view = scroller.getBoundingClientRect();
        const box = el.getBoundingClientRect();
        const margin = 24;
        let delta = 0;
        if (box.bottom > view.bottom - margin)
          delta = Math.min(box.bottom - view.bottom + margin, box.top - view.top - margin);
        else if (box.top < view.top + margin) delta = box.top - view.top - margin;
        const from = scroller.scrollTop;
        const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, from + delta));
        if (Math.abs(to - from) < 1) return null;
        scroller.dataset.filmScroll = '';
        return { from, to };
      });
      if (!plan) return;
      const scroller = page.locator('[data-film-scroll]');
      for (let i = 1; i <= SCROLL_FRAMES; i++) {
        const t = i / SCROLL_FRAMES;
        const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        await scroller.evaluate(
          (el, top) => {
            el.scrollTop = top;
          },
          Math.round(plan.from + (plan.to - plan.from) * eased),
        );
        await frame();
      }
      await scroller.evaluate(el => delete el.dataset.filmScroll);
    };

    /** Waits for an expectation by frames: turns first (the clock standing), then a frame, until it holds. */
    const reach = async expectation => {
      for (let n = 0; n <= HANG_FRAMES; n++) {
        let last;
        for (let turn = 0; turn < SETTLE_TURNS; turn++) {
          last = await holds(page, expectation, words);
          if (last.ok) return null;
          await page.waitForTimeout(TURN_MS);
        }
        if (n === HANG_FRAMES) return last.got;
        await frame();
      }
      return 'not reached';
    };

    const steps = [];
    for (const step of tour.steps) {
      const record = {
        id: step.id,
        do: step.do,
        silent: !!step.silent,
        zoom: step.zoom ?? null,
        shot: step.shot ?? null,
      };
      record.lead = f;
      let target = null;
      if (step.at) {
        target = locate(page, step.at, words);
        const found = await until(page, () => single(target));
        if (!found.ok) throw new Error(`step ${step.id}: target ${JSON.stringify(step.at)}: ${found.got}`);
        await scrollTo(target);
        record.target = await boxOf(target);
      }
      const clicks = [];
      const pointAt = (box, kind) =>
        kind === 'field'
          ? { x: box.x + Math.min(64, box.width / 4), y: box.y + Math.min(26, box.height / 3) }
          : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const lead =
        step.do === 'hold'
          ? 0
          : step.do === 'show' || step.do === 'press' || step.do === 'scroll'
            ? LEAD.show
            : LEAD.pointer;
      await framesFor(Math.max(0, lead - (f - record.lead)));
      record.act = f;
      const text = step.fixture ? fixtureText(tours.fixtures[step.fixture]) : step.text;
      if (step.do === 'paste' || step.do === 'type' || step.do === 'clear') {
        const point = pointAt(record.target, 'field');
        await page.mouse.click(point.x, point.y);
        clicks.push({ f, ...point });
        if (step.do === 'paste') await target.fill(text);
        else if (step.do === 'clear') await target.fill('');
        else {
          let typed = 0;
          for (const ch of text) {
            await page.keyboard.type(ch);
            typed++;
            while (f - record.act < Math.round((typed * fps) / TYPING)) await frame();
          }
        }
      } else if (step.do === 'click' || step.do === 'hover') {
        const point = pointAt(record.target, 'button');
        if (step.do === 'click') await page.mouse.click(point.x, point.y);
        else await page.mouse.move(point.x, point.y);
        clicks.push({ f, ...point, ...(step.do === 'hover' ? { hover: true } : {}) });
      } else if (step.do === 'choose') {
        const point = pointAt(record.target, 'button');
        await page.mouse.click(point.x, point.y);
        clicks.push({ f, ...point });
        const option = locate(page, step.option, words);
        const found = await until(page, () => single(option));
        if (!found.ok) throw new Error(`step ${step.id}: option ${JSON.stringify(step.option)}: ${found.got}`);
        await framesFor(LEAD.pointer - 6);
        const box = await boxOf(option);
        const second = pointAt(box, 'button');
        await page.mouse.click(second.x, second.y);
        clicks.push({ f, ...second });
      } else if (step.do === 'press') {
        await (target ? target.press(step.keys) : page.keyboard.press(step.keys));
      } else if (step.do === 'file') {
        const point = pointAt(record.target, 'button');
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(point.x, point.y)]);
        clicks.push({ f, ...point });
        await chooser.setFiles(join(docsDir(root, id), 'fixtures', step.fixture));
      }
      if (step.do !== 'hold') await frame();
      for (const expectation of step.expect ?? []) {
        const failed = await reach(expectation);
        if (failed !== null) throw new Error(`step ${step.id}: expected ${JSON.stringify(expectation)}: ${failed}`);
      }
      record.result = f;
      if (step.focus) {
        const focus = locate(page, step.focus, words);
        const found = await until(page, () => single(focus));
        if (!found.ok) throw new Error(`step ${step.id}: focus ${JSON.stringify(step.focus)}: ${found.got}`);
        record.focus = await boxOf(focus);
      }
      record.boxes = [];
      for (const e of step.expect ?? [])
        if (e.at && e.state !== 'hidden') record.boxes.push(await boxOf(locate(page, e.at, words)));
      if (step.do === 'show' && target) record.target = await boxOf(target);
      Object.assign(record, await layout());
      record.clicks = clicks;
      await framesFor(Math.round(((step.hold ?? 0) * fps) / 1000));
      record.end = f;
      if (step.shot) record.shotFrame = record.end - 1;
      steps.push(record);
    }
    const last = await layout();
    const cues = {
      tool: id,
      tour: tour.id,
      code,
      fps,
      viewport: VIEWPORT,
      dpr: DPR,
      start: start.toISOString(),
      window: last.window,
      view: last.view,
      steps,
      frames,
      retaken,
      errors,
    };
    writeFileSync(join(out, 'cues.json'), `${JSON.stringify(cues, null, 1)}\n`);
    if (errors.length) throw new Error(`errors on the page: ${errors.join(' | ').slice(0, 400)}`);
    return cues;
  } finally {
    await ctx.close();
    rmSync(profile, { recursive: true, force: true });
  }
};

/** The free edition's history line in a language (extension/src/i18n/locales/<code>/pro.json). */
export const freeHistoryLine = (root, code) => {
  const file = join(root, 'extension/src/i18n/locales', code, 'pro.json');
  if (!existsSync(file)) throw new Error(`no ${file}`);
  return JSON.parse(readFileSync(file, 'utf8')).historyLine;
};
