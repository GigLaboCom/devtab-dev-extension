// A film's scenario (films/<id>.yaml, scenario.schema.json) and what it says in a language: read, checked and turned into
// words without a browser. A button is named by its key in the extension's catalogues, so one scenario is filmed in every
// language, and a caption says a button's exact words: `{button}` is the step's own target, `{key:<key>}` any message.
//
// The catalogues are those of the filmed version (its tag in git), so that the words are the ones on the screen; a build
// of an untagged tree takes the tree's.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';
import { fill, ROOT } from '../tool-docs/lib.mjs';
import { schemaChecker } from '../tool-docs/schema.mjs';
import { WORLD } from './world.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const FILMS = join(HERE, 'films');
export const LANGUAGES = ['en', 'de', 'es', 'fr', 'pt_BR', 'ru'];
const LOCALES = 'extension/src/i18n/locales';

/** The time a caption needs: a second and a half, and 60 ms for each of its characters. */
export const READING = { base: 1500, character: 60 };
export const CAPTION_CHARACTERS = 60;
/** What the site takes: a film's page has the title in its own, and the summary as its description. */
const TITLE_CHARACTERS = 47;
const SUMMARY_CHARACTERS = [40, 150];
export const readingTime = text => READING.base + READING.character * [...text].length;

export const filmIds = () =>
  readdirSync(FILMS)
    .filter(f => f.endsWith('.yaml'))
    .map(f => basename(f, '.yaml'))
    .sort();

/** Reads a scenario; throws on what is not YAML. */
export const readScenario = id => {
  const file = join(FILMS, `${id}.yaml`);
  if (!existsSync(file)) throw new Error(`no scenario ${id} (there are: ${filmIds().join(', ')})`);
  const document = parseDocument(readFileSync(file, 'utf8'), { prettyErrors: true });
  if (document.errors.length) throw new Error(`${id}.yaml: ${document.errors[0].message}`);
  return { id, ...document.toJS() };
};

/** The languages a scenario can be filmed in: those its title is written in. */
export const languagesOf = scenario => LANGUAGES.filter(code => scenario.title?.[code]);

/** The extension's catalogues in a language: `{ <file>: { … } }`, of the version `version` when its tag is here. */
export const catalogues = (code, version = null) => {
  const folder = `${LOCALES}/${code}`;
  const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  let read = path => readFileSync(join(ROOT, path), 'utf8');
  let files = readdirSync(join(ROOT, folder));
  if (version) {
    try {
      files = git(['ls-tree', '--name-only', `v${version}`, `${folder}/`])
        .split('\n')
        .filter(Boolean)
        .map(path => basename(path));
      read = path => git(['show', `v${version}:${path}`]);
    } catch {
      // Not a released version, or a clone without its tag: the tree's words.
    }
  }
  return Object.fromEntries(
    files.filter(f => f.endsWith('.json')).map(f => [basename(f, '.json'), JSON.parse(read(`${folder}/${f}`))]),
  );
};

/** The message a key names, filled in; throws when there is none. */
export const wordsOf = (key, parameters, { catalogue, code }) => {
  let message = catalogue;
  for (const part of key.split('.')) message = message?.[part];
  if (typeof message !== 'string' && typeof message?.other !== 'string') throw new Error(`no message ${key} (${code})`);
  return fill(message, parameters, code);
};

/** A target written short — a key — as an object. */
export const targetOf = target => (typeof target === 'string' ? { key: target } : target);
const list = value => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
/** What the camera shows instead of the target and the result; none for the whole desk. */
export const camerasOf = step => (step.camera === 'all' ? [] : list(step.camera).map(targetOf));
export const targetsOf = step => list(step.at).map(targetOf);
export const expectationsOf = step => (step.expect ?? []).map(targetOf);

/** The words on the step's button: of its first target that has any. */
export const buttonOf = (step, words) => {
  for (const target of targetsOf(step)) {
    if (target.key) return wordsOf(target.key, target.with, words);
    if (target.says) return target.says;
  }
  return null;
};

/** A step's caption in a language, with the words of the buttons it names. */
export const captionOf = (step, words) =>
  step.caption[words.code].replace(/\{(button|key:([^}]+))\}/g, (all, name, key) => {
    if (key) return wordsOf(key, undefined, words);
    const button = buttonOf(step, words);
    if (button === null) throw new Error(`step ${step.id}: {button} in a caption, and its target has no words`);
    return button;
  });

/** Every key a scenario names, with the step it is in. */
const keysOf = scenario => {
  const keys = [];
  const from = (step, target) => {
    const t = targetOf(target);
    if (t?.key) keys.push({ step, key: t.key, with: t.with });
    if (t?.in) from(step, t.in);
  };
  for (const { at, expect } of scenario.world.clicks ?? [])
    for (const target of [at, expect]) from({ id: 'before the film' }, target);
  for (const step of scenario.steps) {
    for (const target of [...list(step.at), ...(step.expect ?? []), ...list(step.focus)]) from(step, target);
    for (const target of camerasOf(step)) from(step, target);
  }
  return keys;
};

let checker;

/**
 * What is wrong with a scenario, without filming it: its shape, the keys (in every language it is written in), a caption
 * in each of those languages, no longer than CAPTION_CHARACTERS and held long enough to be read, one poster, the world's
 * names, and the films it leads to (`known`: the ids there are; one that is not there yet is a note, not a problem).
 */
export const checkScenario = async (scenario, { version = null, known = filmIds() } = {}) => {
  checker ??= await schemaChecker(JSON.parse(readFileSync(join(HERE, 'scenario.schema.json'), 'utf8')));
  const { id, ...written } = scenario;
  const problems = checker(written).map(p => `${p.at || '/'}: ${p.message}`);
  if (problems.length) return { problems, notes: [] };
  const notes = [];
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) problems.push('the file name is not lower case with hyphens');
  const codes = languagesOf(scenario);
  const missing = LANGUAGES.filter(code => !codes.includes(code));
  if (missing.length) notes.push(`not written in ${missing.join(', ')} yet`);
  const ids = scenario.steps.map(s => s.id);
  for (const twice of new Set(ids.filter((s, i) => ids.indexOf(s) !== i))) problems.push(`two steps «${twice}»`);
  if (scenario.steps.filter(s => s.poster).length !== 1) problems.push('one step must be the poster');
  for (const step of scenario.steps) {
    if (step.do !== 'look' && step.do !== 'press' && !step.at) problems.push(`step ${step.id}: ${step.do} needs «at»`);
    if (step.do === 'type' && step.text === undefined) problems.push(`step ${step.id}: type needs «text»`);
    if (step.do === 'press' && !step.keys) problems.push(`step ${step.id}: press needs «keys»`);
    // The extension restarts itself then, and its page goes and comes back without waiting for the film's clock.
    if (step.at?.window === 'chrome-permission' && step.at.button === 'allow' && !step.live)
      problems.push(`step ${step.id}: after «Allow» the extension restarts: it needs «live»`);
    if (step.live && step.waits) problems.push(`step ${step.id}: «live» or «waits», not both`);
  }
  for (const code of codes) {
    const words = { catalogue: catalogues(code, version), code };
    if ([...scenario.title[code]].length > TITLE_CHARACTERS)
      problems.push(`the title in ${code} is longer than ${TITLE_CHARACTERS} characters`);
    const summary = [...(scenario.summary[code] ?? '')].length;
    if (!summary) problems.push(`no summary in ${code}`);
    else if (summary < SUMMARY_CHARACTERS[0] || summary > SUMMARY_CHARACTERS[1])
      problems.push(`the summary in ${code} has ${summary} characters (${SUMMARY_CHARACTERS.join('–')})`);
    for (const { step, key, with: parameters } of keysOf(scenario))
      try {
        wordsOf(key, parameters, words);
      } catch (e) {
        problems.push(`step ${step.id}: ${e.message}`);
      }
    for (const step of scenario.steps) {
      if (!step.caption[code]) {
        problems.push(`step ${step.id}: no caption in ${code}`);
        continue;
      }
      try {
        const caption = captionOf(step, words);
        const length = [...caption].length;
        if (length > CAPTION_CHARACTERS)
          problems.push(
            `step ${step.id}: the caption in ${code} has ${length} characters (${CAPTION_CHARACTERS} at most)`,
          );
        if (step.hold !== undefined && step.hold < readingTime(caption))
          problems.push(
            `step ${step.id}: held ${step.hold} ms, and the caption in ${code} takes ${readingTime(caption)} ms`,
          );
      } catch (e) {
        problems.push(`step ${step.id}: ${e.message}`);
      }
    }
  }
  const { world } = scenario;
  if ((world.asks || world.companion || world.extension) && (world.projects || world.otherProfiles))
    problems.push('the world has projects or a second profile before the companion and the extension know each other');
  if ((world.extension === 'none') !== world.starts.startsWith('https:'))
    problems.push('a film that installs the extension starts on the site, and no other does');
  const profiles = [world.profile, ...(world.otherProfiles ?? [])];
  for (const [name, project] of Object.entries(world.projects ?? {})) {
    if (!WORLD.repositories[name]) problems.push(`the world has no repository ${name}`);
    for (const profile of project.in)
      if (!profiles.includes(profile)) problems.push(`${name} is in ${profile}, a profile the film does not have`);
  }
  for (const [what, film] of [
    ['next', scenario.next],
    ['undo', scenario.undo],
  ])
    if (film && !known.includes(film)) notes.push(`${what}: ${film} is not written yet`);
  return { problems, notes };
};

/** What two films may not share: their place in the guide, their number, a title or a summary in one language. */
export const checkTogether = scenarios => {
  const problems = [];
  const seen = new Map();
  const once = (what, value, id) => {
    const key = `${what}: ${value}`;
    if (seen.has(key)) problems.push(`${id}: the same ${what} as ${seen.get(key)} (${value})`);
    else seen.set(key, id);
  };
  for (const s of scenarios) {
    once('order', s.order, s.id);
    once('script', s.script, s.id);
    for (const code of languagesOf(s)) {
      once(`title in ${code}`, s.title[code], s.id);
      once(`summary in ${code}`, s.summary?.[code], s.id);
    }
  }
  return problems;
};
