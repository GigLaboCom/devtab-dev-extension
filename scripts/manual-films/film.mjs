#!/usr/bin/env node
// Films of the user's guide, one job each, made from a scenario (films/<id>.yaml) and one command. README.md beside this
// file says how a scenario is written and what the machine needs.
//
//   node scripts/manual-films/film.mjs <id>… [--langs=en,ru] [--draft] [--reuse] [--out=<dir>]
//        [--extension=<unpacked build>] [--companion=<folder of its programs>] [--release=<folder of its installer>]
//   node scripts/manual-films/film.mjs --check [<id>…]
//
//   --check   every scenario without filming: its shape, its keys, its languages, the time to read each caption
//   --draft   small, a sixth of the frames, the camera still: does the scenario go through, in under a minute
//   --reuse   draw the last take again (the edit or a caption's look changed, not what is done)
//   --langs   en by default; every language the scenario is written in with --langs=all

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, loadavg } from 'node:os';
import { join, resolve } from 'node:path';
import { sleep } from '../promo/studio/stage.mjs';
import { loadPlaywright } from '../e2e-tours.mjs';
import { ROOT } from '../tool-docs/lib.mjs';
import { captureFilm } from './capture.mjs';
import { compose, writeFilm } from './render.mjs';
import {
  buttonOf,
  captionOf,
  catalogues,
  checkScenario,
  checkTogether,
  filmIds,
  languagesOf,
  readScenario,
} from './scenario.mjs';
import { onStage } from './stage.mjs';

/** Above this load the machine waits before it films: it is somebody's working computer. */
const BUSY = 25;

const argv = process.argv.slice(2).filter(a => a !== '--');
const flag = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = name => argv.includes(`--${name}`);
const asked = argv.filter(a => !a.startsWith('--'));
const state = join(ROOT, '.state/manual-films');
const extension = resolve(flag('extension') ?? process.env.MANUAL_FILMS_EXTENSION ?? join(state, 'extension'));
const companion = resolve(
  flag('companion') ??
    process.env.MANUAL_FILMS_COMPANION ??
    join(homedir(), 'Library/Application Support/DevTab.Dev/bin'),
);
const release = resolve(flag('release') ?? process.env.MANUAL_FILMS_RELEASE ?? join(state, 'release'));
const draft = has('draft');
const out = resolve(flag('out') ?? join(state, 'out'));

const versionOf = dist =>
  existsSync(join(dist, 'manifest.json'))
    ? JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8')).version
    : null;
const fail = (message, code = 1) => {
  console.error(message);
  process.exit(code);
};

const version = versionOf(extension);
const ids = asked.length ? asked : has('check') ? filmIds() : [];
if (!ids.length) fail(`which film? (${filmIds().join(', ')})`, 2);

let bad = 0;
const scenarios = [];
for (const id of ids) {
  const scenario = readScenario(id);
  const { problems, notes } = await checkScenario(scenario, { version });
  for (const problem of problems) console.error(`✗ ${id}: ${problem}`);
  for (const note of notes) console.log(`  ${id}: ${note}`);
  if (problems.length) bad++;
  else console.log(`✓ ${id}: ${scenario.steps.length} steps, ${languagesOf(scenario).join(' ')}`);
  scenarios.push(scenario);
}
for (const problem of checkTogether(filmIds().map(readScenario))) {
  bad++;
  console.error(`✗ ${problem}`);
}
if (bad) fail(`${bad} problem(s) in the scenarios`);
if (has('check')) process.exit(0);

if (!version) fail(`No built extension in ${extension}: unpack a release there, or name one with --extension.`, 2);
if (!existsSync(join(companion, 'devtabd')))
  fail(`No companion in ${companion}: name its programs with --companion.`, 2);
if (scenarios.some(s => s.world.companion === 'none') && !existsSync(join(release, 'install.sh')))
  fail(`No installer in ${release}: README.md, «What it needs», or name its folder with --release.`, 2);
const git = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
let commit;
try {
  commit = git('rev-parse', `v${version}^{commit}`);
} catch {
  commit = git('rev-parse', 'HEAD');
}
const build = {
  extension: version,
  companion: execFileSync(join(companion, 'devtab'), ['--version'], { encoding: 'utf8' }).trim().split(' ').at(-1),
  commit,
};

process.env.PLAYWRIGHT_BROWSERS_PATH ??= join(ROOT, '.state/extension-e2e/browsers');
const { chromium } = loadPlaywright();
const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: ['--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text'],
});
const failed = [];
try {
  for (const scenario of scenarios) {
    const written = languagesOf(scenario);
    const codes = flag('langs') === 'all' ? written : (flag('langs') ?? 'en').split(',');
    for (const code of codes) {
      const name = `${scenario.id}.${code}`;
      const work = join(state, draft ? `${name}.draft` : name);
      try {
        if (!written.includes(code)) throw new Error(`it is not written in ${code}`);
        const words = { catalogue: catalogues(code, version), code };
        while (!draft && loadavg()[0] > BUSY) {
          console.log(`  the computer is busy (${loadavg()[0].toFixed(0)}): waiting`);
          await sleep(30_000);
        }
        const began = Date.now();
        let cues;
        if (has('reuse')) cues = JSON.parse(readFileSync(join(work, 'cues.json'), 'utf8'));
        else
          await onStage({ world: scenario.world, code, extension, companion, release }, async stage => {
            console.log(`  ${name}: the stage is up in ${((Date.now() - began) / 1000).toFixed(0)} s`);
            cues = await captureFilm({
              stage,
              scenario,
              words,
              kit: browser,
              out: work,
              draft,
              note: text => console.log(`  ${name}: ${text}`),
            });
          });
        const captured = Date.now();
        const captions = Object.fromEntries(scenario.steps.map(s => [s.id, captionOf(s, words)]));
        const buttons = Object.fromEntries(scenario.steps.map(s => [s.id, buttonOf(s, words)]));
        const poster = scenario.steps.find(s => s.poster).id;
        const film = await compose({ browser, cues, captions, buttons, poster, work, draft });
        if (film.problems.length) throw new Error(film.problems.join('\n    '));
        const took = [captured - began, Date.now() - captured].map(ms => `${(ms / 1000).toFixed(0)} s`);
        const size = `${film.seconds.toFixed(1)} s, ${(film.mp4.length / 1024 / 1024).toFixed(2)} MiB`;
        if (draft) {
          writeFileSync(join(work, 'draft.mp4'), film.mp4);
          console.log(`✓ ${name}: ${size} — the take ${took[0]}, drawing ${took[1]}: ${join(work, 'draft.mp4')}`);
        } else {
          const { video } = writeFilm({ out, scenario, code, film, build });
          console.log(`✓ ${name}: ${size} — the take ${took[0]}, drawing ${took[1]}: ${join(out, video.file)}`);
        }
      } catch (e) {
        failed.push(name);
        console.error(`✗ ${name}: ${e.message}\n    (what it saw: ${work})`);
      }
    }
  }
} finally {
  await browser.close();
}
if (failed.length) fail(`not filmed: ${failed.join(', ')}`);
