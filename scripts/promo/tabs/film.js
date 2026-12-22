/* global window -- a page's module, drawn by ../studio/render.mjs */
// «Forty tabs»: forty tabs of four tasks crowd one strip; the page «New project» takes the tabs of one task, and on the
// beat where the music comes back they are a project with its tab group; the other three follow; next morning «Reopen»
// brings the project's tabs back, and another project folds the first. The take is ./capture.mjs's; Chrome's tab strip is
// drawn, tab by tab and group by group, from what Chrome said of itself at that moment of the take (`live.strips`).

import * as kit from '/kit.js';

const { $, CURVE, NARROW, W, aim, b, caption, chance, cueOf, inWindow, lerp, live, make, pick, place, span, spring } =
  kit;
const T = {
  full: b(2.4),
  tasks: [b(3.5), b(4), b(4.5), b(5)],
  up: b(6),
  picks: [8, 8.5, 9, 9.5, 10, 10.5, 11].map(b),
  name: b(13),
  colour: b(15),
  create: b(16),
  join: b(18),
  others: [b(23), b(24.5), b(26)],
  empty: b(28.5),
  open: b(31),
  reopen: b(33.5),
  switched: b(38.5),
  close: b(43.6),
  card: b(44.3),
  cta: b(46),
  end: b(53),
};
const at = (kind, n) => cueOf(kind, n).t;
const [TICK, NAP] = [90, 60];
const map = [
  [0, at('pick', 0) - 700],
  [T.picks[0] - 0.25, at('pick', 0) - 320],
  ...T.picks.flatMap((t, i) => [
    [t, at('pick', i)],
    [t + 0.12, at('pick', i) + TICK + NAP],
  ]),
  [b(12.4), at('picked')],
  [T.name, at('name')],
  [b(14.4), at('name-end')],
  [T.colour - 0.01, at('name-end') + 100],
  [T.colour, at('named')],
  [T.create - 0.01, at('named') + 50],
  [T.create, at('ready')],
  [T.join, at('create')],
  [T.join + 0.05, at('made')],
  [T.empty, at('made') + 700],
  [b(29.5) - 0.001, at('made') + 700],
  [b(29.5), at('morning')],
  [T.open, at('open')],
  [T.open + 0.099, at('open') + 10],
  [T.open + 0.1, at('opened')],
  [T.reopen, at('reopen')],
  [T.reopen + 0.3, at('back')],
  [T.end, at('back') + 1500],
];
const wide = [
  { t: 0, ...aim(56, 600, 1.7) },
  { t: b(12.4), len: 0.8, ...aim(56, 400, 2.5) },
  { t: T.create, len: 0, ...aim(56, 640, 1.9) },
  { t: T.join, len: 0, ...aim(56, 312, 2) },
  { t: b(29.5), len: 0, ...aim(50, 390, 2.2) },
  { t: T.open + 0.1, len: 0, ...aim(56, 360, 1.45) },
];
const narrow = [
  { t: 0, ...aim(56, 600, 1.55) },
  { t: b(12.4), len: 0.8, ...aim(56, 400, 2.2) },
  { t: T.create, len: 0, ...aim(56, 640, 1.7) },
  { t: T.join, len: 0, ...aim(56, pick(0, 290, 420), 2) },
  { t: b(29.5), len: 0, ...aim(50, pick(0, 400, 425), 2) },
  { t: T.open + 0.1, len: 0, ...aim(56, pick(0, 330, 485), 1.7) },
  { t: b(32), len: 0.8, ...aim(1440 - W / 1.7, pick(0, 330, 485), 1.7) },
  { t: T.reopen + 0.5, len: 0.9, ...aim(56, pick(0, 330, 485), 1.7) },
];
const cam = NARROW ? narrow : wide;

// ---- the strip
const HIGH = pick(92, 84, 92);
const TAB = HIGH - 14;
const LOW = pick(250, 250, 420);
const EDGE = pick(16, 10, 10);
const COLOURS = { blue: '#8ab4f8', green: '#81c995', orange: '#fcad70', purple: '#c58af9' };
const TASKS = live.tasks.map(task => ({ ...task, tint: COLOURS[task.colour] }));
const { strips } = live;
const byGroup = new Map();
for (const task of TASKS) {
  const found = [strips.four, strips.back, strips.switched].flatMap(s => s.groups.map(g => [g, s]));
  for (const [g, s] of found.filter(([group]) => group.title === task.name))
    for (const tab of s.tabs.filter(tb => tb.group === g.id && tb.url)) byGroup.set(tab.id, task);
}
const scene = $('sceneL');
const bar = make(scene, 'block', {
  width: `${W}px`,
  height: `${HIGH}px`,
  background: '#20242b',
  boxShadow: '0 18px 50px rgba(0,0,0,.55)',
});
const count = make(scene, 'row', {
  width: `${W}px`,
  height: 'auto',
  textAlign: 'center',
  font: `600 ${pick(300, 280, 340)}px Plex`,
  lineHeight: '1',
  letterSpacing: '-0.03em',
  color: '#fff',
});
const SIZE = pick(30, 24, 26);
const chips = new Map(
  TASKS.map(task => {
    const chip = make(scene, 'row', {
      font: `600 ${SIZE}px Plex`,
      lineHeight: `${SIZE * 1.5}px`,
      height: 'auto',
      letterSpacing: '0',
      padding: `0 ${SIZE * 0.45}px`,
      borderRadius: `${SIZE * 0.4}px`,
      background: task.tint,
      color: '#15181d',
      transformOrigin: '0 50%',
    });
    chip.textContent = task.name;
    const line = make(scene, 'block', { height: '5px', background: task.tint, borderRadius: '3px' });
    return [task.name, { chip, line, width: chip.offsetWidth || 0 }];
  }),
);
for (const c of chips.values()) {
  c.chip.style.display = 'block';
  c.width = Math.ceil(c.chip.getBoundingClientRect().width / (scene.getBoundingClientRect().width / W || 1));
}

/** Where everything of a strip stands: tabs share the width, a folded group is its chip alone. */
const layout = strip => {
  const groups = new Map(strip.groups.map(g => [g.id, g]));
  const open = strip.tabs.filter(tab => !groups.get(tab.group)?.collapsed);
  const names = strip.groups.reduce((sum, g) => sum + chips.get(g.title).width + 14, 0);
  const each = Math.min(pick(250, 230, 230), (W - 2 * EDGE - names) / open.length);
  const tabs = new Map();
  const heads = new Map();
  let x = EDGE;
  let last = -1;
  for (const tab of strip.tabs) {
    const g = groups.get(tab.group);
    if (g && tab.group !== last) {
      heads.set(g.title, { x: x + 6, from: x + 6, to: x });
      x += chips.get(g.title).width + 14;
    }
    last = tab.group;
    const folded = g?.collapsed;
    tabs.set(tab.id, { x, w: folded ? 0 : each });
    if (!folded) x += each;
    if (g) heads.get(g.title).to = folded ? heads.get(g.title).x : x - 4;
  }
  return { tabs, heads };
};
// In the evening the window is closed; in the morning there is one tab.
const STEPS = [
  { t: -9, strip: strips.forty },
  { t: T.join, strip: strips.one },
  { t: T.others[0], strip: strips.two },
  { t: T.others[1], strip: strips.three },
  { t: T.others[2], strip: strips.four },
  { t: T.empty, strip: strips.morning, fall: true },
  { t: T.reopen + 0.05, strip: strips.back },
  { t: T.switched, strip: strips.switched },
].map(step => ({ ...step, ...layout(step.strip) }));
const MOVE = 0.6;

const all = new Map();
for (const { strip } of STEPS)
  for (const tab of strip.tabs) if (!all.has(tab.id) || !all.get(tab.id).url) all.set(tab.id, tab);
const hostOf = tab => (tab.url ? new URL(tab.url).hostname.replace(/^www\./, '') : '');
const ICON = pick(26, 18, 18);
const elements = [...all.values()].map(tab => {
  const own = !tab.url;
  const task = byGroup.get(tab.id);
  const el = make(scene, 'block', { height: `${TAB}px`, overflow: 'hidden', borderRadius: '12px 12px 0 0' });
  const icon = make(el, 'row', {
    width: `${ICON}px`,
    height: `${ICON}px`,
    borderRadius: '6px',
    font: `600 ${Math.round(ICON * 0.66)}px Plex`,
    lineHeight: `${ICON}px`,
    letterSpacing: '0',
    textAlign: 'center',
    color: '#d7dde5',
    background: '#4a525e',
    top: `${(TAB - ICON) / 2}px`,
  });
  const host = hostOf(tab);
  if (own) {
    icon.innerHTML = window.FILM.icon
      .replace(/id="([^"]+)"/g, `id="own${tab.id}-$1"`)
      .replace(/#([A-Za-z][\w-]*)\)/g, `#own${tab.id}-$1)`)
      .replace(/href="#([^"]+)"/g, `href="#own${tab.id}-$1"`);
    icon.style.background = 'none';
    const svg = icon.querySelector('svg');
    if (svg) Object.assign(svg.style, { width: '100%', height: '100%', display: 'block' });
  } else icon.textContent = (host[0] ?? '?').toUpperCase();
  for (const child of el.children) child.style.display = 'block';
  const title = make(el, 'row', {
    font: `400 ${pick(20, 18, 18)}px Plex`,
    lineHeight: `${TAB}px`,
    height: `${TAB}px`,
    letterSpacing: '0',
    color: '#d7dde5',
    whiteSpace: 'nowrap',
    display: 'block',
    left: `${ICON + 24}px`,
  });
  title.textContent = (tab.title || host).replace(/^PostgreSQL: Documentation: 17: /, '');
  return { id: tab.id, own, task, el, icon, title };
});

// ---- the four projects themselves, large: they stay when the window closes
const CARD = pick(
  { w: 420, h: 250, gap: 32, y: 440 },
  { w: 470, h: 160, gap: 28, y: 420 },
  { w: 470, h: 230, gap: 32, y: 600 },
);
const LEFT = pick('32px', '120px', '32px');
const COLUMNS = NARROW ? 2 : 4;
const cards = TASKS.map((task, i) => {
  const el = make(scene, 'block', {
    width: `${CARD.w}px`,
    height: `${CARD.h}px`,
    borderRadius: '22px',
    background: '#14181e',
    transformOrigin: '50% 50%',
  });
  const text = { font: `600 ${pick(42, 40, 42)}px Plex`, lineHeight: '56px', height: '56px', letterSpacing: '0' };
  const mark = make(el, 'row', {
    ...text,
    display: 'block',
    width: '64px',
    height: '64px',
    lineHeight: '64px',
    left: '32px',
    top: '30px',
    textAlign: 'center',
    borderRadius: '14px',
    background: task.tint,
    color: '#15181d',
  });
  mark.textContent = task.name[0].toUpperCase();
  const name = make(el, 'row', { ...text, display: 'block', left: LEFT, top: `${CARD.h - 122}px`, color: '#fff' });
  name.textContent = task.name;
  const many = make(el, 'row', {
    ...text,
    display: 'block',
    font: '400 28px Plex',
    left: LEFT,
    top: `${CARD.h - 70}px`,
    color: '#9aa5b1',
  });
  many.textContent = `${[...byGroup].filter(([id, one]) => one === task && strips.forty.tabs.some(tb => tb.id === id)).length} tabs`;
  const wideAll = COLUMNS * CARD.w + (COLUMNS - 1) * CARD.gap;
  return {
    el,
    tint: task.tint,
    x: (W - wideAll) / 2 + (i % COLUMNS) * (CARD.w + CARD.gap),
    y: CARD.y + Math.floor(i / COLUMNS) * (CARD.h + CARD.gap),
    t: i ? T.others[i - 1] + 0.1 : b(22.4),
  };
});
const drawCards = t => {
  cards.forEach((card, i) => {
    const second = t > b(36);
    const s = second
      ? spring(t - b(38) - 0.05 * i, { overshoot: 0.06, settle: 0.4 })
      : spring(t - card.t, { overshoot: 0.1, settle: 0.45 });
    const gone = second ? 0 : CURVE.exit(span(t, b(29.3) + 0.03 * i, 0.25));
    // Lit: the one whose group is open.
    const turn = span(t, T.switched + 0.1, 0.3);
    const lit = second
      ? i === 0
        ? 1 - turn
        : i === 1
          ? turn
          : 0
      : 1 - span(t, (cards[i + 1]?.t ?? T.empty) - 0.1, 0.3);
    card.el.style.display = s > 0 && gone < 1 ? 'block' : 'none';
    card.el.style.opacity = Math.min(1, s * 1.4) * (1 - gone) * lerp(second ? 0.5 : 0.8, 1, lit);
    card.el.style.boxShadow = `0 0 0 ${lerp(1.5, 4, lit)}px color-mix(in srgb, ${card.tint} ${Math.round(lerp(35, 100, lit))}%, transparent), 0 0 ${60 * lit}px color-mix(in srgb, ${card.tint} 35%, transparent)`;
    place(card.el, card.x, card.y - 30 * gone, `scale(${lerp(0.8, 1, s)})`);
  });
};
const first = strips.forty.tabs.filter(tab => tab.url).map(tab => tab.id);
/** The moment a tab of the forty comes into the strip: a few are there, the rest come ever faster. */
const comes = new Map(first.map((id, i) => [id, i < 7 ? -1 : T.full * Math.sqrt((i - 6) / 34) - 0.12]));
const pickedAt = new Map(live.picked.map((id, i) => [id, T.picks[i]]));

const stripY = t => {
  const up = CURVE.turn(span(t, T.up, 0.6)) - CURVE.turn(span(t, b(22), 0.6)) + CURVE.turn(span(t, b(29.3), 0.5));
  const down = CURVE.turn(span(t, b(37.8), 0.5));
  return lerp(LOW, 0, up - down);
};
const drawStrip = t => {
  if (t >= T.close + 0.4) return false;
  // The window shuts, and all that is drawn over it with it.
  scene.style.transform = `scaleY(${Math.max(0.002, 1 - CURVE.exit(span(t, T.close, 0.36)))})`;
  drawCards(t);
  const y = stripY(t);
  place(bar, 0, y);
  bar.style.display = 'block';
  const n = STEPS.findLastIndex(s => t >= s.t);
  const [now, before] = [STEPS[n], STEPS[n - 1]];
  const u = CURVE.turn(span(t, now.t, MOVE));
  const crowd = first.filter(id => comes.get(id) <= t).length;
  const early = Math.min(pick(250, 230, 230), (W - 2 * EDGE) / (crowd + 1));
  let place0 = 0;
  for (const tab of elements) {
    let to = now.tabs.get(tab.id);
    let from = before?.tabs.get(tab.id);
    let [alpha, lift, turn] = [1, 0, 0];
    if (n === 0 && to) {
      // The crowd: each new tab makes the others narrower.
      const born = tab.own ? -1 : comes.get(tab.id);
      const s = CURVE.enter(span(t, born, 0.22));
      const room = CURVE.move(span(t, T.full, 0.25));
      const own = { x: EDGE + place0 * early, w: early };
      if (t >= born) place0 += 1;
      to = { x: lerp(own.x, to.x, room), w: lerp(own.w, to.w, room) };
      from = to;
      alpha = born <= t ? s : 0;
      lift = -(1 - s) * 90;
    }
    if (!to && !from) {
      tab.el.style.display = 'none';
      continue;
    }
    if (now.fall && from && !to) {
      const d = 0.25 * chance(tab.id);
      const f = span(t, now.t + d, 0.5);
      alpha = 1 - f;
      lift = 500 * f * f;
      turn = (chance(tab.id + 7) - 0.5) * 70 * f;
      to = from;
    } else if (!from && to) {
      // A new tab comes from the button «Reopen», one after another.
      const i = [...now.tabs.keys()].indexOf(tab.id) % 8;
      const s = CURVE.enter(span(t, now.t + 0.05 * i, 0.4));
      from = { x: to.x + 60, w: to.w };
      alpha = s;
      lift = (1 - s) * 240;
    } else if (!to) to = { x: from.x, w: 0 };
    const x = lerp(from.x, to.x, u);
    const w = lerp(from.w, to.w, u);
    const gather =
      tab.task === TASKS[n - 1] && n >= 1 && n <= 4 ? Math.sin(Math.PI * u) * (24 + 70 * chance(tab.id)) : 0;
    const ticked = pickedAt.get(tab.id);
    const hop = n === 0 && ticked && t >= ticked ? 26 * Math.sin(Math.PI * span(t, ticked, 0.3)) : 0;
    tab.el.style.display = alpha > 0 && w > 1 ? 'block' : 'none';
    Object.assign(tab.el.style, {
      width: `${Math.max(0, w - 3)}px`,
      opacity: alpha,
      zIndex: gather > 1 ? 2 : 1,
    });
    place(tab.el, x, y + HIGH - TAB + lift + gather * (y > 100 ? -1 : 1) - hop, `rotate(${turn}deg)`);
    // Its colour: flashed when the four tasks are told apart, kept once its box is ticked or its group made.
    const k = tab.task ? TASKS.indexOf(tab.task) : -1;
    const shown = k < 0 ? 0 : span(t, T.tasks[k], 0.12) * (1 - span(t, T.up + 0.2, 0.5));
    const kept = ticked && t >= ticked && n === 0 ? 1 : 0;
    const grouped = n >= 1 && k >= 0 && now.heads.has(tab.task.name) ? 1 : 0;
    const lit = Math.max(shown, kept, grouped);
    tab.icon.style.left = `${w > 110 ? 14 : (w - 3 - ICON) / 2}px`;
    if (!tab.own) {
      tab.icon.style.background = lit > 0.5 ? tab.task.tint : '#4a525e';
      tab.icon.style.color = lit > 0.5 ? '#15181d' : '#d7dde5';
    }
    if (tab.own) {
      const said = now.strip.tabs.find(one => one.id === tab.id)?.title;
      const title = now.fall && t >= T.open + 0.1 ? TASKS[0].name : said;
      if (title && tab.title.textContent !== title) tab.title.textContent = title;
    }
    tab.title.style.display = w > 110 ? 'block' : 'none';
    tab.el.style.background = tab.own
      ? '#3a414c'
      : lit > 0.5
        ? `color-mix(in srgb, ${tab.task.tint} ${Math.round(16 + 22 * (shown || kept))}%, #262b33)`
        : '#2a2f38';
  }
  for (const [name, { chip, line }] of chips) {
    const to = now.heads.get(name);
    const from = before?.heads.get(name);
    if (!to) {
      const gone = from ? span(t, now.t, 0.25) : 1;
      chip.style.display = line.style.display = gone < 1 ? 'block' : 'none';
      chip.style.opacity = line.style.opacity = 1 - gone;
      continue;
    }
    const s = from ? 1 : spring(t - now.t - 0.2, { overshoot: 0.12, settle: 0.45 });
    const start = from ?? to;
    const x = lerp(start.x, to.x, u);
    const end = lerp(from ? from.to : to.x, to.to, u);
    chip.style.display = s > 0 ? 'block' : 'none';
    chip.style.opacity = Math.min(1, s * 1.5);
    chip.style.zIndex = 3;
    place(chip, x, y + (HIGH - SIZE * 1.5) / 2, `scale(${s})`);
    line.style.display = end - x > 2 && s > 0 ? 'block' : 'none';
    line.style.opacity = 1;
    line.style.zIndex = 3;
    line.style.width = `${end - x}px`;
    place(line, x, y + HIGH - 5);
  }
  // How many there are.
  const out = CURVE.exit(span(t, T.up, 0.25));
  count.style.display = t < T.up + 0.25 ? 'block' : 'none';
  if (t < T.up + 0.25) {
    count.textContent = String(crowd);
    count.style.opacity = 1 - out;
    const hit = 1 - CURVE.enter(span(t, T.full - 0.12, 0.4));
    place(count, 0, y + HIGH + pick(80, 100, 130), `scale(${1 + (t > T.full - 0.12 ? 0.14 * hit : 0)})`);
  }
  return true;
};

const { title } = live.rects;
kit.start({
  T,
  map,
  cam,
  poster: b(21),
  captions: [
    caption('forty', b(2.3), b(5.9)),
    caption('pick', b(6.3), b(12.3)),
    caption('name', b(12.6), b(17.6)),
    caption('group', T.join, b(22.2)),
    caption('four', T.others[0], b(28.3)),
    caption('morning', b(29.3), b(32.2)),
    caption('back', T.reopen, b(38.2)),
    caption('switch', T.switched, T.close),
  ],
  events: [
    ...first
      .map(id => comes.get(id))
      .filter((t, i) => t > 0 && i % 2 === 0)
      .map(t => ({ t: t + 0.1, kind: 'tap' })),
    ...T.tasks.map(t => ({ t, kind: 'pop' })),
    { t: T.up, kind: 'whoosh' },
    ...T.picks.map(t => ({ t, kind: 'click' })),
    ...[0, 0.12, 0.2, 0.31, 0.42, 0.53, 0.62, 0.74].map(d => ({ t: T.name + d, kind: 'tap' })),
    { t: T.colour, kind: 'click' },
    { t: T.join - 0.6, kind: 'lift' },
    { t: T.join - 0.42, kind: 'rise' },
    { t: T.join, kind: 'join' },
    { t: T.join + 0.05, kind: 'fire', len: b(3.4) },
    ...T.others.map(t => ({ t: t + 0.25, kind: 'pop' })),
    { t: T.empty, kind: 'whoosh' },
    { t: T.open, kind: 'click' },
    { t: T.reopen, kind: 'click' },
    ...[0.1, 0.18, 0.26, 0.34, 0.42].map(d => ({ t: T.reopen + d, kind: 'pop' })),
    { t: T.switched + 0.2, kind: 'pop' },
  ],
  fast: [
    [0, T.full + 0.2],
    [T.up, T.up + 0.65],
    [b(12.4), b(13.4)],
    [T.join, T.join + 0.65],
    [b(22), b(23)],
    ...T.others.map(t => [t, t + 0.65]),
    [T.empty, b(30.2)],
    [b(32), b(33)],
    [T.reopen, T.reopen + 1.4],
    [b(37.8), T.switched + 0.65],
  ],
  keys: [],
  clicks: [...T.picks, T.join, T.open, T.reopen],
  pointer: t => (t < T.up + 0.5 || (t > T.join + 0.5 && t < b(29.8)) || t > T.reopen + 0.6 ? 0 : 1),
  shade: t =>
    Math.max(
      1 - CURVE.turn(span(t, T.up, 0.5)),
      0.55 * CURVE.turn(span(t, T.join + 0.1, 0.4)) * (1 - span(t, b(22), 0.3)),
      0.985 * CURVE.turn(span(t, b(22), 0.4)) * (1 - CURVE.turn(span(t, b(29.4), 0.5))),
      0.985 * CURVE.turn(span(t, b(37.8), 0.4)),
    ),
  burn: {
    text: TASKS[0].name,
    font: '600 18px Plex',
    line: 24,
    baseline: 18.6,
    scale: parseFloat(title.fontSize) / 18,
    top: 0,
    from: T.join + 0.05,
    to: b(21.9),
    at: { ...inWindow({ x: title.x, y: title.y + title.height / 2 - (12 * parseFloat(title.fontSize)) / 18 }) },
  },
  red: t => 0.7 * CURVE.turn(span(t, 0, T.full)) * (1 - CURVE.move(span(t, T.up, 0.8))),
  green: t => span(t, T.join, 0.05) * (1 - CURVE.move(span(t, T.join + 0.1, 1.4))),
  flashes: [[T.join, 0.1]],
  draw: drawStrip,
  check: () => [
    ...(first.length === 40 ? [] : [`the take has ${first.length} tabs, not 40`]),
    ...(TASKS.every(task => strips.four.groups.some(g => g.title === task.name)) ? [] : ['a task has no group']),
  ],
});
