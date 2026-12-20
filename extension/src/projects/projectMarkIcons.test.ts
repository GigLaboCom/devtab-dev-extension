/**
 * The icons of the projects' marks the build ships (build/projectMarkIcons.ts): one file for every colour and every
 * letter and one without, under plain ASCII names; every address the mark can give has its file; each file is a small
 * SVG with nothing to load or run; its letter is readable on its fill; the whole set stays small.
 */
import { PROJECT_MARK_COLOURS, PROJECT_MARK_LETTERS, projectMarkIconPath } from './projectMark';
import { projectMarkIconFiles } from '../../build/projectMarkIcons';
import { describe, expect, it } from 'vitest';

const files = projectMarkIconFiles();

/** WCAG's relative luminance of `#rrggbb`. */
const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string): number => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
};

describe('the icons of the projects’ marks', () => {
  it('an icon for every colour and every letter, and one without: 630 files, their names plain ASCII', () => {
    expect(files.size).toBe(PROJECT_MARK_COLOURS.length * ([...PROJECT_MARK_LETTERS].length + 1));
    expect(files.size).toBe(630);
    for (const name of files.keys()) {
      expect(name).toMatch(
        /^project-marks\/(grey|blue|red|yellow|green|pink|purple|cyan|orange)\/([0-9a-f]{4}|none)\.svg$/,
      );
      expect(
        [...name].every(c => c.charCodeAt(0) < 0x80),
        name,
      ).toBe(true);
    }
    for (const colour of PROJECT_MARK_COLOURS)
      expect([...files.keys()].filter(name => name.startsWith(`project-marks/${colour}/`))).toHaveLength(70);
  });

  it('every address projectMarkIconPath can give has its file', () => {
    for (const colour of PROJECT_MARK_COLOURS)
      for (const letter of [...PROJECT_MARK_LETTERS, '']) {
        const path = projectMarkIconPath({ colour, letter });
        expect(path.startsWith('/'), path).toBe(true);
        expect(files.has(path.slice(1)), path).toBe(true);
        // The file draws that letter (or none).
        const svg = files.get(path.slice(1))!;
        expect(letter ? svg.includes(`>${letter}</text>`) : !svg.includes('<text'), path).toBe(true);
      }
  });

  it('an icon is a small SVG: no script, no style, no link, no address but its namespace', () => {
    const shape =
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#[0-9a-f]{6}"\/>(<text x="16" y="23\.5" font-family="Helvetica,Arial,sans-serif" font-size="21" font-weight="700" text-anchor="middle" fill="#[0-9a-f]{6}">[^<>&"]<\/text>)?<\/svg>$/u;
    for (const [name, svg] of files) {
      expect(svg, name).toMatch(shape);
      for (const refused of ['<script', '<style', 'style=', 'href', 'url(', '<a ', '<image', '<use', '<foreignObject'])
        expect(svg.includes(refused), `${name}: ${refused}`).toBe(false);
      // No handler of an event, and no address but the namespace's.
      expect(svg, name).not.toMatch(/\son[a-z]+=/);
      expect(svg.match(/[a-z]+:\/\//g), name).toEqual(['http://']);
    }
  });

  it('the letter’s ink is readable on its fill: 4.5 to 1 or more', () => {
    const seen = new Map<string, number>();
    for (const colour of PROJECT_MARK_COLOURS) {
      const svg = files.get(projectMarkIconPath({ colour, letter: 'A' }).slice(1))!;
      const [fill, ink] = [...svg.matchAll(/fill="(#[0-9a-f]{6})"/g)].map(m => m[1]!);
      const ratio = contrast(fill!, ink!);
      seen.set(colour, Math.round(ratio * 100) / 100);
      expect(ratio, `${colour}: ${fill} / ${ink}`).toBeGreaterThanOrEqual(4.5);
      // One fill per colour, whatever the letter.
      for (const letter of [...PROJECT_MARK_LETTERS, ''])
        expect(files.get(projectMarkIconPath({ colour, letter }).slice(1))).toContain(`fill="${fill}"`);
    }
    expect(seen.size).toBe(9);
  });

  it('the whole set stays under 200 000 bytes', () => {
    const encoder = new TextEncoder();
    const bytes = [...files.values()].reduce((sum, svg) => sum + encoder.encode(svg).length, 0);
    expect(bytes).toBeLessThan(200_000);
    // Today's set, to the byte (Latin letters and digits 258 each, Russian 259, none 118).
    expect(bytes).toBe(9 * (36 * 258 + 33 * 259 + 118));
  });
});
