/* global document, window -- a page's module, drawn by ../studio/render.mjs */
// «Two right-clicks»: git refuses a push and prints the command to run. The first right-click lifts it off the screen,
// the pointer carries it, the second one drops it on the prompt, on the beat where the music comes back; it runs. Then
// the same with a commit's hash, faster; then the right button elsewhere. The take is ./capture.mjs's.

import * as kit from '/kit.js';

const {
  $,
  CURVE,
  CW,
  NARROW,
  aim,
  b,
  caption,
  cell,
  clamp,
  cueOf,
  lerp,
  live,
  make,
  pick,
  place,
  rowIn,
  span,
  spring,
} = kit;
const T = {
  enter: b(2),
  select: b(5.5),
  selected: b(7.25),
  copy: b(8),
  go: b(9),
  paste: b(12),
  run: b(16),
  answer: b(16.3),
  again: b(20),
  double: b(21),
  copy2: b(22),
  paste2: b(24),
  run2: b(25),
  menu: b(27),
  close: b(30.5),
  card: b(31.2),
  cta: b(33),
  end: b(40),
};
const at = kind => cueOf(kind).t;
const move = n => cueOf('move', n).t;
const map = [
  [0, at('push') - 20],
  [b(1.7), at('push-end')],
  [T.enter, at('push-enter')],
  [b(2.25), at('refused')],
  [b(4.5), move(0)],
  [T.select, at('select')],
  [T.selected, at('selected')],
  [T.copy, at('copy')],
  [T.go, move(2)],
  [b(11.6), move(2) + 650],
  [T.paste, at('paste')],
  [T.paste + 0.05, at('pasted') + 40],
  [T.run - 0.001, at('run') - 20],
  [T.run, at('run')],
  [T.answer, at('pushed') + 60],
  [T.again - 0.001, at('pushed') + 1500],
  [T.again, at('log-enter') + 200],
  [b(20.3), move(3)],
  [T.double, at('double')],
  [T.copy2, at('copy2')],
  [b(22.4), at('show')],
  [b(23.3), move(4)],
  [T.paste2, at('paste2')],
  [T.run2, at('run2')],
  [b(25.2), at('shown') + 60],
  [b(26), move(5)],
  [T.menu, at('menu')],
  [T.end, at('menu') + 2400],
];

const HINT = rowIn('refused', 'git push --set-upstream');
const COMMAND = live.screens.refused[HINT].trim();
const PROMPT = 'dev@devbox ledger % '.length;
const INPUT = live.screens.pasted.findLastIndex(l => l !== '');
const BRANCH = rowIn('pushed', '* [new branch]');
const LOG = rowIn('log', 'f35fffc');
const INPUT2 = live.screens.pasted2.findLastIndex(l => l !== '');
const y = row => cell(0, row).y + 11;
const wide = [
  { t: 0, ...aim(40, y(1.4), 3.3) },
  { t: b(2.1), len: 0.8, ...aim(40, y(3.6), 2.4) },
  { t: b(4.6), len: 0.9, ...aim(cell(4, 0).x - 26, y(HINT + 0.6), 3.1) },
  { t: T.go - 0.35, len: b(2.4), curve: CURVE.turn, ...aim(40, y(INPUT - 0.8), 2.42) },
  { t: T.run + 0.05, len: 0.7, ...aim(40, y(BRANCH - 3), 2.42) },
  { t: T.answer + 0.2, len: 1, ...aim(44, y(BRANCH - 0.6), 2.95) },
  { t: T.again, len: 0, ...aim(40, y(3.6), 2.45) },
  { t: b(22.2), len: 0.8, ...aim(40, y(INPUT2 - 1), 3) },
  { t: T.run2 + 0.05, len: 0.5, ...aim(40, y(12.5), 2.3) },
  { t: b(26), len: 0.7, ...aim(430, y(14.5), 2.2) },
];
const narrow = [
  { t: 0, ...aim(40, y(0.6), 2.5) },
  { t: b(2.1), len: 0.8, ...aim(40, y(4), 1.42) },
  { t: b(4.6), len: 0.9, ...aim(cell(4, 0).x - 14, y(HINT + 0.4), 1.84) },
  { t: T.go - 0.35, len: b(2.2), curve: CURVE.turn, ...aim(40, y(INPUT - 1), 1.41) },
  { t: T.run + 0.05, len: 0.7, ...aim(40, y(BRANCH - 3), 1.41) },
  { t: T.answer + 0.2, len: 1, ...aim(46, y(BRANCH - 0.4), 1.68) },
  { t: T.again, len: 0, ...aim(40, y(3.6), 1.75) },
  { t: b(22.2), len: 0.8, ...aim(40, y(INPUT2 - 1), 2.15) },
  { t: T.run2 + 0.05, len: 0.5, ...aim(40, y(12.5), 1.85) },
  { t: b(26), len: 0.7, ...aim(560, y(14.5), 1.9) },
];

/** A text in hand: lifted off its place by the first click, carried with the pointer, dropped where it is pasted. */
const world = $('worldL');
const carry = (text, from, to, { lift, go, len, land }) => {
  const halo = make(world, 'halo', {
    width: `${text.length * CW + 160}px`,
    height: '120px',
    borderRadius: '50%',
    background: 'radial-gradient(closest-side, rgba(42,245,152,.3), transparent)',
  });
  const row = make(world, 'row');
  const word = document.createElement('span');
  word.className = 'grad';
  word.textContent = text;
  row.append(word);
  const flare = make(world, 'block', { height: '2px' });
  flare.style.background = 'linear-gradient(90deg, transparent, #00e5ff 25%, #eafff5 50%, #b4ff39 75%, transparent)';
  return t => {
    const inHand = t >= lift && t < land + 0.02;
    row.style.display = halo.style.display = inHand ? 'block' : 'none';
    const up = spring(t - lift, { overshoot: 0.14, settle: 0.45 }) * (1 - CURVE.exit(span(t, land - 0.12, 0.12)));
    const u = CURVE.turn(span(t, go, len));
    const x = lerp(from.x, to.x, u);
    // Held a little above its line, breathing.
    const yy = lerp(from.y, to.y, u) - up * (17 + 1.6 * Math.sin((t - lift) * 5));
    place(row, x, yy, `scale(${1 + 0.07 * up})`);
    place(halo, x - 80, yy - 49);
    halo.style.opacity = clamp(up);
    const f = span(t, land, 0.6);
    const w = 1300 * CURVE.enter(f);
    Object.assign(flare.style, {
      display: f > 0 && f < 1 ? 'block' : 'none',
      left: `${to.x + (text.length * CW) / 2 - w / 2}px`,
      width: `${w}px`,
      top: `${to.y + 25}px`,
      opacity: (1 - f) ** 1.5,
      boxShadow: '0 0 26px 5px rgba(42,245,152,.55)',
    });
    return inHand || (f > 0 && f < 1);
  };
};
const first = carry(COMMAND, cell(4, HINT), cell(PROMPT, INPUT), {
  lift: T.copy,
  go: T.go,
  len: b(2.6),
  land: T.paste,
});
const second = carry('f35fffc', cell(0, LOG), cell(PROMPT + 'git show --stat '.length, INPUT2), {
  lift: T.copy2,
  go: b(23.3),
  len: b(0.55),
  land: T.paste2,
});
const red = make(world, 'mark', {
  left: `${cell(0, 1).x}px`,
  top: `${cell(0, 2).y - 1}px`,
  width: `${live.screens.refused[1].length * CW}px`,
});

kit.start({
  T,
  map,
  cam: NARROW ? narrow : wide,
  poster: b(10.4),
  captions: [
    caption('git', b(2.5), b(7.1)),
    caption('copied', T.copy, b(11.6)),
    caption('pasted', T.paste, T.run),
    caption('none', T.answer + 0.05, T.again - 0.05),
    caption('same', T.again + 0.05, T.run2 + 0.2),
    caption('menu', b(26.1), T.close),
  ],
  events: [
    ...[0.12, 0.3, 0.5, 0.68, 0.85].map(t => ({ t, kind: 'tap' })),
    { t: T.enter, kind: 'key' },
    { t: b(2.25), kind: 'wrong' },
    { t: T.copy, kind: 'click' },
    { t: T.copy, kind: 'lift' },
    { t: T.go + 0.3, kind: 'whoosh' },
    { t: T.paste - 0.42, kind: 'rise' },
    { t: T.paste, kind: 'join' },
    { t: T.run, kind: 'key' },
    { t: T.answer, kind: 'right' },
    { t: T.answer + 0.05, kind: 'fire', len: T.again - T.answer },
    { t: T.again - 0.1, kind: 'whoosh' },
    { t: T.double, kind: 'click' },
    { t: T.double + 0.12, kind: 'click' },
    { t: T.copy2, kind: 'click' },
    ...[22.5, 22.7, 22.9, 23.1].map(n => ({ t: b(n), kind: 'tap' })),
    { t: T.paste2, kind: 'click' },
    { t: T.paste2, kind: 'pop' },
    { t: T.run2, kind: 'key' },
    { t: b(25.2), kind: 'right' },
    { t: T.menu, kind: 'click' },
  ],
  fast: [
    [b(2.1), b(3)],
    [T.copy - 0.02, T.copy + 0.3],
    [T.go + 0.2, T.go + 1.4],
    [T.paste - 0.14, T.paste + 0.3],
    [T.run + 0.05, T.run + 0.5],
    [T.copy2 - 0.02, T.copy2 + 0.2],
    [b(23.3), T.paste2 + 0.2],
    [T.run2 + 0.05, T.run2 + 0.4],
    [b(26), b(26.7)],
  ],
  keys: [
    { t: T.enter, text: '↵', hold: 0.8 },
    { t: T.copy, text: 'right-click', mouse: true, hold: 1.5 },
    { t: T.paste, text: 'right-click', mouse: true, hold: 1.5 },
    { t: T.run, text: '↵' },
    { t: T.copy2, text: 'right-click', mouse: true, hold: 0.9 },
    { t: T.paste2, text: 'right-click', mouse: true, hold: 0.55 },
    { t: T.run2, text: '↵', hold: 0.8 },
    { t: T.menu, text: 'right-click', mouse: true, hold: 1.5 },
  ],
  clicks: [T.copy, T.double, T.copy2, T.paste, T.paste2, T.menu],
  pointer: t => span(t, b(4.2), 0.2) * (1 - span(t, T.run, 0.2)) + (t >= T.again ? 1 : 0),
  shade: t =>
    Math.max(
      0.62 * CURVE.turn(span(t, T.copy, 0.3)) * (1 - span(t, T.paste - 0.05, 0.12)),
      t < T.again ? 0.8 * CURVE.turn(span(t, T.answer + 0.05, 0.45)) : 0,
      0.5 * CURVE.turn(span(t, T.copy2, 0.2)) * (1 - span(t, T.paste2 - 0.05, 0.1)),
    ),
  burn: {
    text: live.screens.pushed[BRANCH].trim(),
    font: '400 18px Mono',
    spacing: '0.2px',
    advance: CW,
    line: 22.5,
    baseline: 17.6,
    from: T.answer + 0.05,
    to: T.again,
    at: cell(1, BRANCH),
  },
  red: t => 0.7 * span(t, b(2.25), 0.2) * (1 - CURVE.move(span(t, b(5), 0.8))),
  green: t => span(t, T.paste, 0.05) * (1 - CURVE.move(span(t, T.paste + 0.1, 1.2))) * pick(0.9, 0.9, 0.9),
  flashes: [[T.paste, 0.1]],
  draw: t => {
    const u = CURVE.enter(span(t, b(2.5), 0.4)) * (1 - span(t, b(4.6), 0.3));
    red.style.display = u > 0 ? 'block' : 'none';
    red.style.transform = `scaleX(${u})`;
    const a = first(t);
    const c = second(t);
    return a || c || u > 0;
  },
  check: () => (window.FILM.live.screens.pasted[INPUT].endsWith(COMMAND) ? [] : ['the take pasted something else']),
});
