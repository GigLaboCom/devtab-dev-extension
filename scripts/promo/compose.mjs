// The promotion images from the captures of ./capture.mjs (docs: store/promo-assets.md in the docs repository): store
// screenshots 1280×800, the small tile 440×280, the marquee 1400×560, the site's hero 1600×1000. Each is a page drawn by
// Chromium without a window at its exact size (×1), from local files only (the captures, the mark, the DNA fonts),
// then saved as 24-bit PNG without alpha (ffmpeg), as the store asks. Words are English (the store's tiles are not
// translated; screenshots per language come later from ./words/<lang>.json).
// Usage: PLAYWRIGHT_DIR=<dir> node scripts/promo/compose.mjs <captures dir> <out dir>

/* global document, innerWidth, innerHeight -- page.evaluate callbacks run in the page */

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(join(process.env.PLAYWRIGHT_DIR ?? join(ROOT, '.state/e2e/node'), 'package.json'))(
  'playwright',
);
const [caps, out, lang = 'en'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const W = JSON.parse(readFileSync(join(ROOT, `scripts/promo/words/${lang}.json`), 'utf8'));
const url = p => pathToFileURL(p).href;
const font = f => url(join(ROOT, 'packages/dna/fonts', f));
const icon = readFileSync(join(ROOT, 'extension/icons-src/icon-128.svg'), 'utf8');
const cap = name => url(join(caps, `${name}.png`));

const css = `
@font-face{font-family:Plex;src:url(${font('IBMPlexSans-Regular.woff2')});font-weight:400}
@font-face{font-family:Plex;src:url(${font('IBMPlexSans-Medium.woff2')});font-weight:500}
@font-face{font-family:Plex;src:url(${font('IBMPlexSans-SemiBold.woff2')});font-weight:600}
@font-face{font-family:PlexMono;src:url(${font('IBMPlexMono-Regular.woff2')})}
*{box-sizing:border-box;margin:0}
html,body{width:100%;height:100%;overflow:hidden}
body{font-family:Plex,sans-serif;color:#E8EEF5;background:#0B0F15;position:relative}
.bg{position:absolute;inset:0;background:
 radial-gradient(60% 70% at 85% 0%,rgba(0,229,255,.16),transparent 70%),
 radial-gradient(50% 60% at 10% 100%,rgba(180,255,57,.10),transparent 70%),
 linear-gradient(160deg,#18202B,#0B0F15 60%)}
.grad{background:linear-gradient(90deg,#00E5FF,#2AF598 52%,#B4FF39);-webkit-background-clip:text;color:transparent}
.win{position:absolute;border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.10),0 30px 80px rgba(0,0,0,.6),0 0 60px rgba(0,229,255,.10)}
.win img{display:block;width:100%}
.brand{display:flex;align-items:center;gap:12px;font-weight:600}
.brand svg{display:block}
.pill{display:inline-block;padding:4px 12px;border-radius:999px;border:1px solid rgba(42,245,152,.45);color:#9FF5CF;font-size:15px;font-weight:500}
`;

const shot = s => `
<div class="bg"></div>
<div style="position:absolute;left:64px;top:44px;right:64px">
  <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px">
    <span class="pill">${s.tag}</span>
  </div>
  <h1 style="font-size:40px;line-height:1.1;font-weight:600;letter-spacing:-.01em">${s.head}</h1>
  <p style="margin-top:10px;font-size:20px;line-height:1.35;color:#AFC0D0;max-width:1100px">${s.sub}</p>
</div>
<div class="win" style="left:64px;top:214px;width:1152px">
  <img src="${cap(s.capture)}" style="${s.crop ?? ''}">
</div>`;

const tile = () => `
<div class="bg"></div>
<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 36px">
  <div class="brand" style="font-size:34px">${icon.replace('width="128" height="128"', 'width="72" height="72"')}<span>DevTab.Dev</span></div>
  <p style="margin-top:18px;font-size:21px;line-height:1.3;font-weight:500">${W.tile.line}</p>
  <p style="margin-top:10px;font-size:15px;color:#9FB2C4">${W.tile.chips}</p>
</div>`;

const marquee = () => `
<div class="bg"></div>
<div style="position:absolute;left:70px;top:0;bottom:0;width:520px;display:flex;flex-direction:column;justify-content:center">
  <div class="brand" style="font-size:40px">${icon.replace('width="128" height="128"', 'width="84" height="84"')}<span>DevTab.Dev</span></div>
  <h1 style="margin-top:26px;font-size:40px;line-height:1.12;font-weight:600">${W.marquee.head}</h1>
  <p style="margin-top:16px;font-size:20px;color:#AFC0D0;line-height:1.4">${W.marquee.sub}</p>
</div>
<div class="win" style="left:640px;top:70px;width:900px;transform:perspective(1800px) rotateY(-8deg);transform-origin:left center">
  <img src="${cap('terminal')}">
</div>
<div class="win" style="left:760px;top:250px;width:640px;transform:perspective(1800px) rotateY(-8deg);transform-origin:left center">
  <img src="${cap('projects-review')}">
</div>`;

const hero = () => `
<div class="bg"></div>
<div class="win" style="left:80px;top:80px;width:1100px"><img src="${cap('projects-review')}"></div>
<div class="win" style="left:560px;top:420px;width:960px"><img src="${cap('terminal')}"></div>`;

const assets = [
  ...W.shots.map((s, i) => ({
    file: `store/${String(i + 1).padStart(2, '0')}-${s.capture}-1280x800.png`,
    w: 1280,
    h: 800,
    html: shot(s),
  })),
  { file: 'store/promo-tile-440x280.png', w: 440, h: 280, html: tile() },
  { file: 'store/marquee-1400x560.png', w: 1400, h: 560, html: marquee() },
  { file: 'site/hero-1600x1000.png', w: 1600, h: 1000, html: hero() },
];

const browser = await chromium.launch({ channel: 'chromium', headless: true });
for (const a of assets) {
  const page = await browser.newPage({ viewport: { width: a.w, height: a.h }, deviceScaleFactor: 1 });
  const file = join(out, a.file);
  mkdirSync(dirname(file), { recursive: true });
  const html = join(out, '.page.html');
  writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>${css}</style><body>${a.html}</body>`);
  await page.goto(url(html));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  // Nothing of the words cut off or out of the image.
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('h1,p,.brand span')]
      .filter(el => {
        const r = el.getBoundingClientRect();
        return el.scrollWidth > el.clientWidth + 1 || r.right > innerWidth || r.bottom > innerHeight;
      })
      .map(el => el.textContent),
  );
  if (bad.length) console.log(`✗ ${a.file}: does not fit — ${bad.join(' | ')}`);
  await page.screenshot({ path: `${file}.rgba.png` });
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', `${file}.rgba.png`, '-pix_fmt', 'rgb24', file]);
  spawnSync('rm', [`${file}.rgba.png`]);
  console.log(`✓ ${a.file}`);
  await page.close();
}
spawnSync('rm', [join(out, '.page.html')]);
await browser.close();
