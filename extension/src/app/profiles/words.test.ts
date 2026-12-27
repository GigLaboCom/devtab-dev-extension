/** A browser profile in words (./words.ts), and that the words name the places as they are named, in every language. */
import { agoWords, profileAbout, profileTitle } from './words';
import { setLocale } from '@src/i18n/text';
import { describe, expect, it } from 'vitest';
import type { ProfileSummary } from '@src/projects/profiles';

const NOW = Date.UTC(2026, 11, 27, 12);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const profile = (names: string[], more: Partial<ProfileSummary> = {}): ProfileSummary => ({
  id: 'b_a',
  name: 'Work',
  named: true,
  namedMs: 0,
  seenMs: 0,
  scratches: 0,
  projects: names.map(name => ({ id: `p_${name}`, name, displayPath: `~/${name}` })),
  ...more,
});

describe('a browser profile in words', () => {
  it('its browser and its name; the name alone when the browser is not known, or is what the name says', () => {
    expect(profileTitle(['chrome'], 'DevTabDev-3f2a')).toBe('Chrome · DevTabDev-3f2a');
    expect(profileTitle([], 'DevTabDev-3f2a')).toBe('DevTabDev-3f2a');
    expect(profileTitle(['firefox'], 'Firefox')).toBe('Firefox');
    expect(profileTitle(['chrome'], 'Chrome-3f2a')).toBe('Chrome-3f2a');
    expect(profileTitle(['chrome'], 'chrome at work')).toBe('chrome at work');
    // Another word that begins the same is no name of the browser.
    expect(profileTitle(['opera'], 'Operations')).toBe('Opera · Operations');
    expect(profileTitle(['edge'], 'Firefox')).toBe('Edge · Firefox');
    // Two browsers in one profile: both, whatever it is called.
    expect(profileTitle(['chrome', 'firefox'], 'Chrome')).toBe('Chrome, Firefox · Chrome');
    expect(profileTitle(['chrome'], 'a\u0007b')).toBe('Chrome · a\u2407b');
  });

  it('what it has: up to three projects by name, how many more, its scratches', () => {
    expect(profileAbout(profile([]), NOW)).toBe('no projects');
    expect(profileAbout(profile(['site']), NOW)).toBe('site');
    expect(profileAbout(profile(['site', 'docs', 'api']), NOW)).toBe('site, docs, and api');
    expect(profileAbout(profile(['site', 'docs', 'api', 'cli']), NOW)).toBe('site, docs, api and 1 more');
    expect(profileAbout(profile(['a', 'b', 'c', 'd', 'e'], { scratches: 1 }), NOW)).toBe(
      'a, b, c and 2 more · 1 scratch',
    );
  });

  it('the names and «more» have one «and» between them in every language', async () => {
    const said: Record<string, string> = {};
    for (const code of ['de', 'es', 'fr', 'pt_BR', 'ru']) {
      await setLocale(code);
      said[code] = profileAbout(profile(['a', 'b', 'c', 'd', 'e']), NOW);
    }
    await setLocale('en');
    expect(said).toEqual({
      de: 'a, b, c und 2 weitere',
      es: 'a, b, c y 2 más',
      fr: 'a, b, c et 2 autres',
      pt_BR: 'a, b, c e mais 2',
      ru: 'a, b, c и ещё 2',
    });
  });

  it('when it was last seen: now, when the companion’s time is not before the asking; else how long ago; never seen — nothing', () => {
    const seen = (seenMs: number) => profileAbout(profile([], { seenMs }), NOW).replace('no projects', '');
    expect(seen(NOW)).toBe(' · open now');
    expect(seen(NOW + 5)).toBe(' · open now');
    expect(seen(NOW - 1)).toBe(' · last seen 1 minute ago');
    expect(seen(NOW - 3 * DAY)).toBe(' · last seen 3 days ago');
    expect(seen(0)).toBe('');
  });

  it('a time gone by: in minutes, hours, days, months, years', () => {
    const ago = (ms: number) => agoWords(NOW - ms, NOW);
    expect([5 * MINUTE, 3 * 60 * MINUTE, DAY, 6 * DAY, 45 * DAY, 800 * DAY].map(ago)).toEqual([
      '5 minutes ago',
      '3 hours ago',
      'yesterday',
      '6 days ago',
      '2 months ago',
      '2 years ago',
    ]);
  });
});

describe('the places the words name', () => {
  const catalogues = import.meta.glob<Record<string, never>>('../../i18n/locales/*/*.json', {
    eager: true,
    import: 'default',
  });
  const of = (code: string, area: string) => {
    const found = catalogues[`../../i18n/locales/${code}/${area}.json`];
    if (!found) throw new Error(`no ${area} in ${code}`);
    return found as unknown as Record<string, Record<string, string & Record<string, string>>>;
  };
  const codes = [...new Set(Object.keys(catalogues).map(path => path.split('/').at(-2)!))];

  it.each(codes)('%s: Settings → Projects & Companion, Projects → «Add a folder…», as they are named there', code => {
    const { choose } = of(code, 'profiles');
    const { places } = of(code, 'start');
    expect(choose!.once).toContain(`${places!.settings!.title} → ${of(code, 'settings').areas!.projects}`);
    expect(choose!.newAbout).toContain(places!.projects!.title);
    expect(choose!.newAbout).toContain(of(code, 'projects').addProject as unknown as string);
  });
});
