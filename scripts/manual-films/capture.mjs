// The take: a film's steps done once, from the first frame to the last, on the stage (stage.mjs) — frame by frame.
//
// The page's clock is Playwright's fake one and stands; each frame moves it 1/30 s and takes a picture of the real page
// at ×2. So the film is smooth and sharp whatever else the computer does, and nothing is cut: a frame follows the one
// before it. The companion does not live on that clock. It answers over Native Messaging in its own time, and between
// two frames the page is given turns of real time to hear it; before each action the page's date is set to the
// computer's, so what the companion says happened «now» is now on the page too. The page's clock follows real time in
// two places. In a long wait (`waits`) each frame takes as much of it as it cost, and the film says how many times
// faster than life that is. And what the browser does on its own — the extension that restarts itself and brings its
// page back — is filmed as it goes (`live`): the film lasts as long as life did, with as many pictures as there was time
// for, and a page that is gone for a moment is asked again.
//
// The transitions of the page's style (a dialog that opens) run on the browser's own clock: that clock is stopped, and
// each frame moves every running animation by its 1/30 s.
//
// Nothing is put into the product's page: the pointer, the rings, the captions and the windows that are not a page are
// drawn by the composition from what is recorded here (cues.json). The real pointer goes where the drawn one does, so
// what the page shows under it is filmed. Before a picture is kept, the page's text is searched for the person whose
// computer films it (stage.mjs, privateWords): one word, and there is no film.
/* global document, window -- page.evaluate callbacks run in the pages */

import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../promo/studio/stage.mjs';
import { scrollDelta } from '../tool-docs/media/capture.mjs';
import { camerasOf, captionOf, expectationsOf, readingTime, targetOf, targetsOf, wordsOf } from './scenario.mjs';
import { privateIn } from './stage.mjs';
import { DPR, easeInOut, FAST_FROM, FILM, PACE, PAGE, PAGE_AT, travelFrames, union } from './timeline.mjs';
import { openWindows } from './windows.mjs';

/** Real time the page is given between two frames to hear the companion, and how often it is asked meanwhile. */
const TURNS = 8;
const TURN_MS = 25;
/** Only against a hang: an expectation that never comes. */
const HANG_MS = 60_000;
/** A wait this long in real time is said in the film (`waits`); a step that took it and does not say so is reported. */
const LONG_WAIT_MS = 6_000;
const SCROLL_FRAMES = 20;
const TYPING = 13;
/** Pictures of the same moment until two agree (only against a raster that never settles). */
const SHOT_TRIES = 6;
/** While nothing is done and nothing moves, one picture for so many frames; the page's clock still goes by all of them. */
const REST = 6;
/** The draft: every so many frames one picture, at the page's own size. */
const DRAFT_STEP = 5;

const ms = n => Math.round((n * 1000) / FILM.fps);
const ROLES = ['button', 'link', 'tab', 'menuitem', 'option', 'checkbox', 'switch', 'radio', 'textbox', 'combobox'];

/** Runs in every frame: moves its running animations on by `step` ms; how many still run. */
const stepAnimations = step => {
  const kept = (window.__filmAnimations ??= new WeakMap());
  let running = 0;
  for (const animation of document.getAnimations()) {
    const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
    if (animation.playState === 'finished') continue;
    const now = (kept.get(animation) ?? 0) + step;
    kept.set(animation, now);
    if (now >= end) animation.finish();
    else {
      animation.currentTime = now;
      running++;
    }
  }
  return running;
};

/** Runs in every frame: what it says to a person, for the search of private words. */
const textOf = () =>
  [
    document.title,
    document.body?.innerText ?? '',
    ...[...document.querySelectorAll('input, textarea')].map(e => e.value),
  ].join('\n');

/**
 * Films a scenario once, in one language. `stage`: what stage.mjs gives; `kit`: the browser that draws the windows that
 * are not a page. Writes `<out>/frames/<hash>.png` and `<out>/cues.json`; returns the cues.
 */
export const captureFilm = async ({ stage, scenario, words, kit, out, draft = false, note = () => {} }) => {
  const { context, hidden } = stage;
  /** The page in front, and the browser's tabs. */
  let { page } = stage;
  const tabs = [page];
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'frames'), { recursive: true });
  const errors = [];

  let f = 0;
  const pointer = [];
  const clicks = [];
  const rings = [];
  const fast = [];
  const steps = [];
  const layers = [];
  let at = { x: 1120, y: 660 };

  // ---- the page's two clocks -----------------------------------------------------------------------------------------
  /** While the film goes with life: the moment its last frame stands for. */
  let live = null;
  /** Asks something of the page, which while the film goes with life may be gone for a moment: `otherwise` then. */
  const ask = async (question, otherwise = null) => {
    try {
      return await question();
    } catch (e) {
      if (live === null || page.isClosed()) throw e;
      return otherwise;
    }
  };
  let cdp = null;
  /** The page's address changed: the browser has begun its animations anew. */
  let anew = false;
  const hold = async () => {
    anew = false;
    await cdp.send('Animation.enable');
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
  };
  /** Makes a page the filmed one: its clocks stop, its errors are the film's. */
  const follow = async next => {
    page = next;
    if (!tabs.includes(page)) tabs.push(page);
    cdp = await context.newCDPSession(page);
    page.on('pageerror', e => next.url().startsWith('chrome-extension:') && errors.push(String(e)));
    page.on('framenavigated', frame => frame === next.mainFrame() && (anew = true));
    await hold();
  };
  const everywhere = (fn, arg) =>
    Promise.all(page.frames().map(frame => frame.evaluate(fn, arg).catch(() => null))).then(all =>
      all.filter(v => v !== null),
    );
  let animated = 0;
  const pass = async time => {
    if (anew) await ask(hold);
    await ask(() => page.clock.runFor(time));
    animated = (await everywhere(stepAnimations, time)).reduce((a, b) => a + b, 0);
  };

  // ---- the pictures --------------------------------------------------------------------------------------------------
  const kept = new Set();
  const keep = png => {
    const file = `${createHash('sha256').update(png).digest('hex').slice(0, 20)}.png`;
    if (!kept.has(file)) writeFileSync(join(out, 'frames', file), png);
    const fresh = !kept.has(file);
    kept.add(file);
    return { file, fresh };
  };
  const shoot = target => target.screenshot({ animations: 'allow', caret: 'hide', scale: draft ? 'css' : 'device' });
  const picture = (layer, file, frame = f) => {
    if (layer.pictures.at(-1)?.file !== file) layer.pictures.push({ f: frame, file });
  };
  /** A window's place in the pile: the higher is nearer; those that are part of the screen are under all. */
  let top = 1;
  const heightOf = layer => layer.z.at(-1).z;
  const product = {
    id: 'page',
    page,
    rect: { ...PAGE_AT, ...PAGE },
    from: 0,
    to: null,
    pictures: [],
    z: [{ f: 0, z: top }],
  };
  layers.push(product);
  /** The window the keyboard goes to. */
  let front = product;
  /** The page as it is now, kept as frame f's picture. */
  const film = async () => {
    let png = await ask(() => shoot(page));
    if (!png) return false;
    let last = product.pictures.at(-1)?.file;
    let { file, fresh } = keep(png);
    // A new picture is taken again until two agree: now and then the raster gives an icon a little differently once.
    for (let tries = 0; !draft && live === null && fresh && tries < SHOT_TRIES; tries++) {
      const again = keep(await shoot(page));
      if (again.file === file) break;
      ({ file } = again);
      last = null;
    }
    if (fresh) {
      const found = privateIn((await everywhere(textOf)).join('\n'), hidden);
      if (found.length) throw new Error(`the page shows a word of the computer it is filmed on, at frame ${f}`);
    }
    picture(product, file);
    return file !== last;
  };

  // ---- the windows that are not a page -------------------------------------------------------------------------------
  const asked = [];
  stage.windows.asked = (ask, answer) => asked.push({ ask, answer });
  const windows = await openWindows({ kit, code: words.code, stage, draft });
  const layerOf = id => layers.find(l => l.id === id && l.to === null);
  /** A drawn window changes only when something is done in it: it is pictured again then. */
  const redraw = async layer => {
    const { file, fresh } = keep(await shoot(layer.page));
    if (fresh && privateIn(await layer.page.evaluate(textOf), hidden).length)
      throw new Error(`${layer.id} shows a word of the computer it is filmed on, at frame ${f}`);
    picture(layer, file);
  };
  const given = () => ({ open: layers.filter(l => l.to === null).map(l => l.id) });
  /** What the parts of the screen say of the windows: which are open. */
  const settleScreen = async () => {
    for (const layer of layers.filter(l => l.to === null && l !== product && windows.isStill(l.id)))
      if (await windows.show(layer, given())) await redraw(layer);
  };
  const raise = layer => {
    front = layer;
    if (heightOf(layer) === top || (layer !== product && layer !== bars && windows.isStill(layer.id))) return;
    top++;
    for (const l of layer === product || layer === bars ? [product, bars] : [layer]) l.z.push({ f, z: top });
  };
  const appear = async (id, data, { answered = null, box = null } = {}) => {
    const opened = await windows.open(id, { ...given(), ...data }, box);
    const still = windows.isStill(id);
    const z = still ? 0 : id === 'browser' ? heightOf(product) : ++top;
    const layer = { id, from: f, to: null, pictures: [], z: [{ f, z }], ...opened, answered };
    layers.push(layer);
    await redraw(layer);
    if (!still && id !== 'browser') {
      front = layer;
      await settleScreen();
    }
    return layer;
  };
  const shut = async layer => {
    layer.to = f;
    if (front === layer) front = product;
    await windows.close(layer);
    await settleScreen();
  };
  const copied = () => page.evaluate(() => window.__filmClipboard ?? '').catch(() => '');
  /** What was done in a drawn window, done for real. */
  const act = async (layer, event) => {
    if (event.answers) {
      await shut(layer);
      layer.answered?.(windows.answerOf(layer, event.answers));
    } else if (event.opens === 'browser') raise(product);
    else if (event.opens) {
      const there = layerOf(event.opens);
      if (there && windows.isStill(layer.id) && event.opens === 'companion-menu') await shut(there);
      else if (there) raise(there);
      else await appear(event.opens, { clipboard: await copied() }, { box: clicks.at(-1)?.box });
    } else if (event.runs !== undefined) {
      windows.run(layer, event.runs);
      await redraw(layer);
    } else if (event.chooses) {
      await shut(layer);
      await windows.choose(event.chooses);
    }
  };
  /** What was done in the drawn windows and what the companion asks of the system, taken up between two frames. */
  const attend = async () => {
    // A link or ⌘T opened a tab: it is in front, and filmed once it is there.
    while (opened.length) {
      const next = opened.shift();
      await next.waitForLoadState('load');
      await follow(next);
      product.page = page;
      await address();
      await hand(at);
    }
    while (asked.length && f >= (clicks.at(-1)?.f ?? -Infinity) + PACE.opens) {
      const { ask, answer } = asked.shift();
      await appear(ask.window, ask, { answered: answer });
    }
    for (const layer of layers.filter(l => l.touched && l !== product && l.to === null)) {
      layer.touched = false;
      for (const event of await windows.events(layer)) await act(layer, event);
    }
    for (const layer of layers.filter(l => l.said?.length && l.to === null))
      if (await windows.print(layer)) await redraw(layer);
    await settleScreen();
  };
  const opened = [];
  context.on('page', next => opened.push(next));
  /** What the browser's bars say. */
  const ofTabs = async () => ({
    tabs: await Promise.all(
      tabs.map(async tab => ({
        title: await tab.title(),
        url: tab.url(),
        front: tab === page,
        isNew: stage.isNewTab(tab),
      })),
    ),
    pinned: scenario.world.extension !== 'none',
  });
  const address = async () => {
    const said = await ask(ofTabs);
    if (said && (await windows.show(bars, said))) await redraw(bars);
  };
  let bars = null;

  // ---- finding a part ------------------------------------------------------------------------------------------------
  /** The part a target names, as a locator: by its words the way a person finds it — a control, a field, then a text. */
  const find = async target => {
    const t = targetOf(target);
    if (t.window) {
      const layer = layerOf(t.window);
      return layer ? windows.find(layer, t) : null;
    }
    let scope = page;
    if (t.in) {
      scope = await find(t.in);
      if (!scope) return null;
    }
    // The terminal is a page of its own inside the page.
    if (t.frame) scope = scope.frameLocator(`iframe[src*="/src/${t.frame}/"]`);
    const seen = locator => locator.filter({ visible: true });
    if (t.css) {
      const text = t.key ? wordsOf(t.key, t.with, words) : t.text;
      return seen(text === undefined ? scope.locator(t.css) : scope.locator(t.css).filter({ hasText: text }));
    }
    if (t.text !== undefined) return seen(scope.getByText(t.text, { exact: true }));
    const name = wordsOf(t.key, t.with, words);
    if (t.role) return seen(scope.getByRole(t.role, { name, exact: true }));
    for (const locator of [
      ...ROLES.map(role => scope.getByRole(role, { name, exact: true })),
      scope.getByLabel(name, { exact: true }),
      scope.getByText(name, { exact: true }),
    ])
      if (await seen(locator).count()) return seen(locator);
    return null;
  };
  const offsetOf = target => {
    const id = targetOf(target).window;
    return id ? (layerOf(id)?.rect ?? { x: 0, y: 0 }) : product.rect;
  };
  /** The box of a target on the desk, or null: of the one part it names, of all with `all`; of a drawn window, its own. */
  const boxOf = async target => {
    const t = targetOf(target);
    if (t.window && !t.item && !t.button) return layerOf(t.window)?.rect ?? null;
    const locator = await find(t);
    if (!locator) return null;
    const boxes = [];
    for (const one of await locator.all()) {
      const box = await one.boundingBox({ timeout: 1000 }).catch(() => null);
      if (box) boxes.push(box);
    }
    if (!boxes.length || (boxes.length > 1 && !t.all)) return null;
    const box = union(boxes);
    const offset = offsetOf(t);
    const round = v => Math.round(v * 100) / 100;
    return {
      x: round(box.x + offset.x),
      y: round(box.y + offset.y),
      width: round(box.width),
      height: round(box.height),
    };
  };
  /** What the camera shows of a target: its box; of a part of a drawn window, the window whole. */
  const sightOf = async target => {
    const id = targetOf(target).window;
    return id && !windows.isStill(id) ? (layerOf(id)?.rect ?? null) : boxOf(target);
  };
  /** Does an expectation hold now? What is there instead, or null when it does. */
  const wrong = async expectation => {
    const { state = 'visible', ...target } = expectation;
    if (target.window && !target.item && !target.button) {
      const open = !!layerOf(target.window);
      return open === (state !== 'hidden') ? null : open ? 'the window is open' : 'no such window';
    }
    const locator = await find(target);
    const n = locator ? await locator.count() : 0;
    if (state === 'hidden') return n === 0 ? null : `${n} visible`;
    if (n !== 1) return `${n} visible`;
    if (state === 'selected') return (await locator.getAttribute('aria-selected')) === 'true' ? null : 'not selected';
    if (state === 'enabled' || state === 'disabled')
      return (await locator.isEnabled()) === (state === 'enabled') ? null : `not ${state}`;
    return null;
  };
  const wrongs = async expectations => {
    for (const e of expectations) {
      const got = await ask(() => wrong(e), 'the page is not there');
      if (got !== null) return `${JSON.stringify(e)}: ${got}`;
    }
    return null;
  };

  // ---- a frame -------------------------------------------------------------------------------------------------------
  /** The rings shown now: their parts' boxes are taken with every picture, so a ring stays on what moves. */
  let watched = [];
  const measure = async () => {
    for (const { ring, target } of watched) {
      const box = await ask(() => boxOf(target));
      const last = ring.track.at(-1);
      if (!last || JSON.stringify(last.box) !== JSON.stringify(box)) ring.track.push({ f, box });
    }
  };
  /**
   * One frame: the clocks move on by its time (`time`, as a rule 1/30 s), and it is pictured. While the film goes with
   * life, it is the frame of this moment: those since the last one show what that showed.
   */
  const frame = async (time = ms(f + 1) - ms(f)) => {
    if (live !== null) {
      const n = Math.max(1, Math.round(((Date.now() - live) * FILM.fps) / 1000));
      live += (n * 1000) / FILM.fps;
      time = ms(f + n) - ms(f);
      f += n - 1;
    }
    await pass(time);
    await attend();
    const changed = await film();
    if (changed) await address();
    await measure();
    f++;
    if (draft && live === null) f += DRAFT_STEP - 1;
    return changed;
  };
  /** `n` frames in which nothing is done. Once the page is still, one picture stands for a few of them. */
  const rest = async n => {
    const end = f + n;
    let still = 0;
    while (f < end) {
      const quiet = still >= 3 && animated === 0 && !draft && live === null;
      const ahead = quiet ? Math.min(REST, end - f) - 1 : 0;
      const time = ms(f + ahead + 1) - ms(f);
      f += ahead;
      still = (await frame(time)) ? 0 : still + 1;
    }
    if (draft && live === null) f = end;
  };

  // ---- the hand ------------------------------------------------------------------------------------------------------
  const under = point =>
    layers
      .filter(
        l =>
          l.to === null &&
          point.x >= l.rect.x &&
          point.y >= l.rect.y &&
          point.x < l.rect.x + l.rect.width &&
          point.y < l.rect.y + l.rect.height,
      )
      .sort((a, b) => heightOf(a) - heightOf(b))
      .at(-1) ?? null;
  let over = null;
  /** The real pointer where the drawn one is: in the window under it. */
  const hand = async point => {
    at = point;
    pointer.push({ f, x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 });
    const layer = under(point);
    // Leaving a window: its last part under the pointer lets go.
    if (over && over !== layer && over.to === null) {
      await over.page.mouse.move(over.rect.width - 1, over.rect.height - 1);
      if (over !== product) await redraw(over);
    }
    over = layer;
    if (!layer) return;
    await ask(() => layer.page.mouse.move(point.x - layer.rect.x, point.y - layer.rect.y));
    if (layer !== product) await redraw(layer);
  };
  const travel = async to => {
    const from = at;
    const n = travelFrames(Math.hypot(to.x - from.x, to.y - from.y));
    for (let i = 1; i <= n; i += draft ? DRAFT_STEP : 1) {
      const u = easeInOut(Math.min(1, i / n));
      await hand({ x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u });
      await frame();
    }
    await hand(to);
  };
  /** Where the hand takes hold of a part: at its lower edge, so the arrow leaves its words to be read; of a field, at its
   *  start, unless it is as large as a terminal. */
  const aim = (box, field) =>
    field && box.height < 200
      ? { x: box.x + Math.min(48, box.width / 4), y: box.y + Math.min(20, box.height / 2) }
      : { x: box.x + box.width * 0.62, y: box.y + box.height * (box.height < 60 ? 0.8 : 0.6) };
  const ring = (step, target) => {
    const one = { step, from: f, to: null, track: [] };
    rings.push(one);
    watched.push({ ring: one, target });
    return one;
  };
  const unring = () => {
    for (const { ring: one } of watched) one.to = f;
    watched = [];
  };
  /** A menu or a note is gone as soon as something else is pressed; the menu's own icon closes it itself. */
  const pressedElsewhere = async layer => {
    for (const passing of layers.filter(l => l.to === null && l !== product && windows.isPassing(l.id)))
      if (layer !== passing && !(passing.id === 'companion-menu' && layer?.id === 'menu-bar')) await shut(passing);
  };
  const press = async (box, options) => {
    const layer = under(at);
    if (!layer) throw new Error('nothing under the pointer');
    clicks.push({ f, x: at.x, y: at.y, box });
    // What is pressed comes forward.
    await pressedElsewhere(layer);
    raise(layer);
    await layer.page.mouse.click(at.x - layer.rect.x, at.y - layer.rect.y, options);
    if (layer !== product) await redraw(layer);
    layer.touched = true;
  };
  /** Keys go to the window in front, as a person's do. */
  const strike = async (what, keys) => {
    if (what === 'press' && keys === 'Meta+T') {
      await pressedElsewhere(null);
      raise(product);
      return stage.openTab();
    }
    if (front !== product && front !== bars && what === 'press' && /^Meta\+V$/i.test(keys))
      await windows.show(front, { ...given(), clipboard: await copied() });
    await front.page.keyboard[what](
      what === 'press' ? keys.replace(/^Meta\+([A-Z])$/, (_, k) => `Meta+${k.toLowerCase()}`) : keys,
    );
    if (front !== product) await redraw(front);
    front.touched = true;
  };

  /** Brings a part of the page into view as a person would, over some frames. */
  const reveal = async target => {
    if (targetOf(target).window) return;
    const locator = await find(target);
    if (!locator) return;
    const plan = await locator.first().evaluate(el => {
      let scroller = el.parentElement;
      while (
        scroller &&
        !(
          scroller.scrollHeight > scroller.clientHeight + 1 &&
          /(auto|scroll)/.test(window.getComputedStyle(scroller).overflowY)
        )
      )
        scroller = scroller.parentElement;
      if (!scroller) return null;
      const [view, own] = [scroller, el].map(e => e.getBoundingClientRect());
      window.__filmScroller = scroller;
      return {
        view: { top: view.top, bottom: view.bottom },
        own: { top: own.top, bottom: own.bottom },
        from: scroller.scrollTop,
        most: scroller.scrollHeight - scroller.clientHeight,
      };
    });
    if (!plan) return;
    const to = Math.max(0, Math.min(plan.most, plan.from + scrollDelta(plan.view, plan.own)));
    if (Math.abs(to - plan.from) < 1) return;
    for (let i = 1; i <= SCROLL_FRAMES; i += draft ? DRAFT_STEP : 1) {
      await page.evaluate(
        top => {
          window.__filmScroller.scrollTop = top;
        },
        Math.round(plan.from + (to - plan.from) * easeInOut(i / SCROLL_FRAMES)),
      );
      await frame();
    }
  };

  /** Frames until everything expected is there. Between two of them the page hears the companion in real time. */
  const reach = async (step, expectations) => {
    const began = Date.now();
    const first = f;
    let real = began;
    let got = null;
    for (;;) {
      for (let turn = 0; turn < (live === null ? TURNS : 1); turn++) {
        await attend();
        got = await wrongs(expectations);
        if (got === null) break;
        await sleep(TURN_MS);
      }
      if (got === null) break;
      if (Date.now() - began > HANG_MS) throw new Error(`step ${step.id}: expected ${got}`);
      // A long wait: a second as it is, then each frame takes the real time that has gone by.
      const quick = step.waits && live === null && f - first >= FAST_FROM;
      const now = Date.now();
      await frame(quick ? Math.max(ms(1), now - real) : undefined);
      if (quick) {
        const last = fast.at(-1);
        if (last?.to === f - 1) Object.assign(last, { to: f, real: last.real + now - real });
        else fast.push({ from: f - 1, to: f, real: now - real });
      }
      real = now;
    }
    const took = Date.now() - began;
    if (!step.waits && took > LONG_WAIT_MS)
      note(
        `step ${step.id} took ${(took / 1000).toFixed(1)} s of real time and the film does not say so (waits: true)`,
      );
  };

  // ---- the film ------------------------------------------------------------------------------------------------------
  const expectedNow = async (step, expectations) => {
    const boxes = [];
    for (const e of expectations) if (e.state !== 'hidden') boxes.push(await ask(() => sightOf(e)));
    if (step.focus) boxes.push(await sightOf(step.focus));
    return union(boxes);
  };
  try {
    for (const { at: target, expect } of scenario.world.clicks ?? []) {
      const there = async part => {
        const until = Date.now() + HANG_MS;
        for (let got; (got = await wrongs([targetOf(part)])) !== null; await sleep(TURN_MS))
          if (Date.now() > until) throw new Error(`before the film: ${got}`);
      };
      await there(target);
      await (await find(target)).click();
      await there(expect);
    }
    await page.clock.pauseAt(Date.now() + 1000);
    await follow(page);
    await appear('menu-bar', {});
    if (scenario.world.dock) await appear('dock', {});
    bars = await appear('browser', await ofTabs());
    await settleScreen();
    await hand(at);
    for (const step of scenario.steps) {
      const caption = captionOf(step, words);
      const targets = targetsOf(step);
      const expectations = expectationsOf(step);
      const record = { id: step.id, do: step.do, from: f, whole: step.camera === 'all', keys: [] };
      const shown = camerasOf(step);
      const shownNow = async () => {
        const boxes = [];
        for (const target of shown) boxes.push(await sightOf(target));
        return union(boxes);
      };
      const reading = Math.ceil((Math.max(readingTime(caption), step.hold ?? 0) * FILM.fps) / 1000);
      /** The pause before the press: long enough to read the caption when what follows does not wait. */
      const before = step.readFirst ? Math.max(PACE.before, reading) : PACE.before;
      /** From the press on the film goes with life, when the step says so. */
      const goLive = () => (live = step.live ? Date.now() : null);
      live = null;
      unring();
      // The page's date is the computer's again: the companion's «now» is not the page's future.
      await page.clock.setSystemTime(Date.now());

      const boxAtFirst = async target => {
        for (let waited = 0; ; waited++) {
          const box = await boxOf(target);
          if (box) return box;
          if (waited > (HANG_MS / TURN_MS) >> 2)
            throw new Error(`step ${step.id}: no ${JSON.stringify(target)} on the page`);
          await sleep(TURN_MS);
          if (waited % 4 === 3) await frame();
        }
      };

      if (targets[0]) {
        const box = await boxAtFirst(targets[0]);
        await reveal(targets[0]);
        record.before = (await sightOf(targets[0])) ?? box;
      }
      if (shown.length) record.before = await shownNow();

      if (step.do === 'look') {
        record.said = f;
        record.act = f;
        goLive();
      } else if (step.do === 'press') {
        record.said = f;
        if (targets[0]) ring(step.id, targets[0]);
        for (const [i, keys] of [step.keys].flat().entries()) {
          await rest(i === 0 ? before : PACE.between);
          record.act = f;
          record.keys.push({ f, keys });
          goLive();
          await strike('press', keys);
          await frame();
        }
      } else {
        // The hand goes there; the ring and the caption say what it is; then it does it.
        for (const [i, target] of targets.entries()) {
          const field = step.do === 'type';
          await travel(aim(await boxAtFirst(target), field));
          unring();
          ring(step.id, target);
          record.said ??= f;
          await rest(i === 0 ? before : PACE.before >> 1);
          const box = await boxAtFirst(target);
          if (step.do === 'show' || step.do === 'hover') continue;
          await hand(aim(box, field));
          goLive();
          await press(box, {
            ...(step.do === 'right-click' && { button: 'right' }),
            ...(step.do === 'double-click' && { clickCount: 2 }),
          });
          if (field)
            for (const character of step.text) {
              await strike('type', character);
              await rest(Math.max(1, Math.round(FILM.fps / TYPING)));
            }
          await frame();
          // The ring goes with the press: what it led to may stand where the button stood.
          unring();
        }
        record.act = clicks.at(-1)?.f > record.from ? clicks.at(-1).f : f;
      }
      await reach(step, expectations);
      record.result = f;
      if (step.focus) {
        await boxAtFirst(step.focus);
        await reveal(step.focus);
        unring();
        ring(step.id, step.focus);
        // The hand goes to what it led to: it would stand where the button was, over something else.
        await travel(aim(await boxAtFirst(step.focus)));
      }
      record.after = step.do === 'look' || step.do === 'show' ? null : await expectedNow(step, expectations);
      // It was not there as the step began: the page was away.
      if (shown.length) record.after = record.before ? null : await shownNow();
      const main = await page
        .locator('main')
        .first()
        .boundingBox({ timeout: 1000 })
        .catch(() => null);
      record.main = main && PAGE_AT.x + main.x;
      await rest(Math.max(PACE.after, record.said + reading - f));
      // What the step led to still stands on its last frame.
      const gone = await wrongs(expectations.filter(e => !e.passes));
      if (gone) throw new Error(`step ${step.id}: at its end ${gone}`);
      record.end = f;
      steps.push(record);
    }
    unring();
    await rest(PACE.tail);
    if (errors.length) throw new Error(`errors on the page: ${errors.join(' | ').slice(0, 400)}`);
  } catch (e) {
    // What the page showed when it stopped.
    await page.screenshot({ path: join(out, 'stopped.png') }).catch(() => {});
    throw e;
  } finally {
    await windows.end();
  }
  const cues = {
    id: scenario.id,
    code: words.code,
    frames: f,
    dpr: draft ? 1 : DPR,
    still: draft,
    layers: layers.map(({ id, rect, from, to, pictures, z }) => ({ id, rect, from, to, pictures, z })),
    pointer,
    clicks,
    rings: rings.map(r => ({ ...r, to: r.to ?? f })),
    fast: fast.map(({ from, to, real }) => ({ from, to, speed: Math.max(1, Math.round(real / ms(to - from))) })),
    steps,
  };
  writeFileSync(join(out, 'cues.json'), `${JSON.stringify(cues, null, 1)}\n`);
  return cues;
};
