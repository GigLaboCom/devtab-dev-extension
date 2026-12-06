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
//   the boxes recorded here (cues.json). The boxes of a step's target and focus are taken with every frame (`track`):
//   a part the action moves is followed by the outline and the pointer. A frame equal to an earlier one is written once
//   (frames are named by hash).
//
// Before a step's action come its lead frames — the pointer's way to the target, the outline appearing; a target out of
// view is first scrolled to, smoothly, as a person would. After the result, a focus or an expected part (partly) out of
// view is scrolled to the same way (`settled`: the camera follows). The part scrolled to keeps the room its outline takes
// from the view's edges whenever it fits there (scrollDelta). On a step's last frame its expectations are asked
// again (`held`): the frame a step ends on must show its result.
/* global document, CSS, getComputedStyle -- locator.evaluate callbacks run in the page */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { harnessNoise, holds, locate, pageSetup, single, until } from '../../e2e-tours.mjs';
import { docsDir, fixtureText } from '../lib.mjs';
import { FILM, OUTLINE_GAP } from './timeline.mjs';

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

/** Room a scroll leaves between the view's edges and what it brings into view, page pixels. */
const SCROLL_MARGIN = 24;
/** The least room it leaves round the part it scrolls to: the part's outline (OUTLINE_GAP) and a little air. */
const PART_ROOM = OUTLINE_GAP + 6;

/**
 * How far to scroll (page pixels, down positive) so that the part `own` — with the boxes `extra` — is in view (`view`):
 * all of them SCROLL_MARGIN from the view's edges; together taller than the view, their top stays in view. The part
 * itself always ends in view with the room its outline takes (PART_ROOM) when it fits there alone, and what does not
 * fit with it gives way: a longer language that makes the page taller never puts the outline of the part out of view
 * or under the caption. Rectangles: `{ top, bottom }`.
 */
export const scrollDelta = (view, own, extra = []) => {
  const rects = [own, ...extra];
  const top = Math.min(...rects.map(r => r.top));
  const bottom = Math.max(...rects.map(r => r.bottom));
  let delta = 0;
  if (bottom > view.bottom - SCROLL_MARGIN)
    delta = Math.min(bottom - view.bottom + SCROLL_MARGIN, top - view.top - SCROLL_MARGIN);
  else if (top < view.top + SCROLL_MARGIN) delta = top - view.top - SCROLL_MARGIN;
  const least = own.bottom + PART_ROOM - view.bottom;
  const most = own.top - PART_ROOM - view.top;
  return least <= most ? Math.min(most, Math.max(least, delta)) : delta;
};

/** What elementBox says of an element no longer in the page. */
const DETACHED = 'detached';
/**
 * An element's box as a person sees the control (runs in the page): a check box, a radio button or a switch with its
 * labels; null when it has no size, DETACHED when it is not in the page. Rounded to 1/100 px.
 */
const elementBox = el => {
  if (!el.isConnected) return 'detached';
  const toggle = /^(checkbox|radio|switch)$/.test(el.getAttribute('role') ?? el.type ?? '');
  const labels = toggle
    ? [...(el.labels ?? []), ...(el.id ? document.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`) : [])]
    : [];
  const parts = [el, ...new Set(labels)];
  const rects = parts.map(p => p.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
  if (rects.length === 0) return null;
  const x = Math.min(...rects.map(r => r.left));
  const y = Math.min(...rects.map(r => r.top));
  const round = v => Math.round(v * 100) / 100;
  return {
    x: round(x),
    y: round(y),
    width: round(Math.max(...rects.map(r => r.right)) - x),
    height: round(Math.max(...rects.map(r => r.bottom)) - y),
  };
};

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
    // The parts the composition draws round (the step's target and focus): their boxes are taken with every frame, so
    // the outline goes where the part is in that very picture — a part the action moves (a row of options appearing
    // above a field, a preview pushing a button up) is followed, a part gone is let go. A box is taken before and after
    // the picture: when they differ (the page moved between), the picture and the box are taken again.
    let watched = [];
    const measure = async () => {
      const boxes = [];
      for (const w of watched) boxes.push(await boxNow(w));
      return boxes;
    };
    const unwatch = async () => {
      await Promise.all(watched.map(w => w.handle?.dispose()));
      watched = [];
    };
    const frame = async () => {
      await page.clock.runFor(ms(f + 1, fps) - ms(f, fps));
      let boxes = await measure();
      let { png, name } = await picture();
      for (let tries = 0; watched.length && tries < SHOT_TRIES; tries++) {
        const again = await measure();
        if (JSON.stringify(again) === JSON.stringify(boxes)) break;
        boxes = again;
        ({ png, name } = await picture());
        retaken++;
      }
      watched.forEach((w, i) => {
        const last = w.track.at(-1);
        if (!last || JSON.stringify(last.box) !== JSON.stringify(boxes[i])) w.track.push({ f, box: boxes[i] });
      });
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
    /**
     * A part's box; a check box or a radio button with its label (what a person sees as the control). Does not wait:
     * null unless exactly one element matches and it has a size. Rounded to 1/100 px (the record stays small).
     */
    const boxOf = async locator => {
      const handles = await locator.elementHandles();
      const box = handles.length === 1 ? await handles[0].evaluate(elementBox) : null;
      await Promise.all(handles.map(h => h.dispose()));
      return box === DETACHED ? null : box;
    };
    /**
     * A watched part's box now: the element it was found as, while that element is in the page — a button whose name
     * changes («Copy» → «Copied») is still the same part; when it is gone from the page, the element its words find now
     * (the page drew it anew), or null.
     */
    const boxNow = async w => {
      if (w.handle) {
        const box = await w.handle.evaluate(elementBox);
        if (box !== DETACHED) return box;
        await w.handle.dispose();
        w.handle = null;
      }
      const handles = await w.locator.elementHandles();
      if (handles.length !== 1) {
        await Promise.all(handles.map(h => h.dispose()));
        return null;
      }
      w.handle = handles[0];
      const box = await w.handle.evaluate(elementBox);
      return box === DETACHED ? null : box;
    };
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

    /**
     * Scrolls the part's scroll parent so the part — with the boxes `also` (page pixels, the same scroll parent) — is in
     * view, over SCROLL_FRAMES frames (no jump), as scrollDelta says. Returns the frames it took (0 when nothing had to
     * move).
     */
    const scrollTo = async (locator, also = []) => {
      const where = await locator.evaluate((el, extra) => {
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
        const own = el.getBoundingClientRect();
        scroller.dataset.filmScroll = '';
        return {
          view: { top: view.top, bottom: view.bottom },
          own: { top: own.top, bottom: own.bottom },
          extra: extra.map(b => ({ top: b.y, bottom: b.y + b.height })),
          from: scroller.scrollTop,
          max: scroller.scrollHeight - scroller.clientHeight,
        };
      }, also.filter(Boolean));
      if (!where) return 0;
      const scroller = page.locator('[data-film-scroll]');
      // the part as its outline is drawn: a check box with its labels
      const drawn = await boxOf(locator);
      const own = drawn
        ? { top: Math.min(where.own.top, drawn.y), bottom: Math.max(where.own.bottom, drawn.y + drawn.height) }
        : where.own;
      const to = Math.max(0, Math.min(where.max, where.from + scrollDelta(where.view, own, where.extra)));
      const plan = Math.abs(to - where.from) < 1 ? null : { from: where.from, to };
      if (!plan) {
        await scroller.evaluate(el => delete el.dataset.filmScroll);
        return 0;
      }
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
      return SCROLL_FRAMES;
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
      record.track = {};
      await unwatch();
      const watch = (kind, locator) => {
        record.track[kind] = [];
        watched.push({ locator, track: record.track[kind] });
      };
      if (step.focus) watch('focus', locate(page, step.focus, words));
      if (step.at) {
        target = locate(page, step.at, words);
        const found = await until(page, () => single(target));
        if (!found.ok) throw new Error(`step ${step.id}: target ${JSON.stringify(step.at)}: ${found.got}`);
        watch('target', target);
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
      // The action goes where the target is now: it may have moved during the lead.
      if (target) record.target = (await boxOf(target)) ?? record.target;
      const text = step.fixture ? fixtureText(tours.fixtures[step.fixture]) : step.text;
      if (step.do === 'paste' || step.do === 'type' || step.do === 'clear') {
        const point = pointAt(record.target, 'field');
        await page.mouse.click(point.x, point.y);
        clicks.push({ f, ...point, follows: true });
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
        clicks.push({ f, ...point, follows: true, ...(step.do === 'hover' ? { hover: true } : {}) });
      } else if (step.do === 'choose') {
        const point = pointAt(record.target, 'button');
        await page.mouse.click(point.x, point.y);
        clicks.push({ f, ...point, follows: true });
        const option = locate(page, step.option, words);
        const found = await until(page, () => single(option));
        if (!found.ok) throw new Error(`step ${step.id}: option ${JSON.stringify(step.option)}: ${found.got}`);
        await framesFor(LEAD.pointer - 6);
        const box = await boxOf(option);
        if (!box) throw new Error(`step ${step.id}: option ${JSON.stringify(step.option)}: gone before its click`);
        const second = pointAt(box, 'button');
        await page.mouse.click(second.x, second.y);
        clicks.push({ f, ...second });
      } else if (step.do === 'press') {
        await (target ? target.press(step.keys) : page.keyboard.press(step.keys));
      } else if (step.do === 'file') {
        const point = pointAt(record.target, 'button');
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(point.x, point.y)]);
        clicks.push({ f, ...point, follows: true });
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
      const shown = [];
      for (const e of step.expect ?? [])
        if (e.at && e.state !== 'hidden') {
          const part = locate(page, e.at, words);
          shown.push(part);
          record.boxes.push(await boxOf(part));
        }
      if (step.do === 'show' && target) record.target = await boxOf(target);
      Object.assign(record, await layout());
      record.clicks = clicks;
      // The result in view: the focus and what was expected, scrolled to as a person would when the action put them
      // (partly) out of view; the camera then goes there too (`settled`).
      let scrolled = 0;
      const first = step.focus ? locate(page, step.focus, words) : shown[0];
      if (first && (await single(first)).ok) {
        const from = f;
        scrolled = await scrollTo(first, [record.focus, ...record.boxes]);
        if (scrolled) {
          const settled = { from, to: f, boxes: [] };
          if (step.focus) settled.focus = await boxOf(first);
          for (const part of shown) settled.boxes.push(await boxOf(part));
          if (target) settled.target = await boxOf(target);
          Object.assign(settled, await layout());
          record.settled = settled;
        }
      }
      await framesFor(Math.max(0, Math.round(((step.hold ?? 0) * fps) / 1000) - scrolled));
      // What the step's last frame shows: each expectation must still hold there (the check before encoding reads it).
      record.held = [];
      for (const expectation of step.expect ?? []) {
        const now = await holds(page, expectation, words);
        if (!now.ok) record.held.push({ expectation, got: now.got });
      }
      await unwatch();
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
