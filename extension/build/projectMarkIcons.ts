import { PROJECT_MARK_COLOURS, PROJECT_MARK_LETTERS, projectMarkIconPath } from '../src/projects/projectMark';
import type { ProjectMarkColour } from '../src/projects/projectMark';
import type { Plugin } from 'vite';

/**
 * The icons of the projects' marks (src/projects/projectMark.ts): a rounded square of the mark's colour with its letter,
 * one SVG file of the package for every colour and every letter of `PROJECT_MARK_LETTERS`, and one without a letter —
 * 9 × (69 + 1) = 630 files under `project-marks/<colour>/`, named by the letter's code point (ASCII names only). A tab
 * of a project takes one as its icon and the page shows the same file next to the project's name, so the colours live
 * here alone. Files of the package, because the pages' policy allows images from the extension itself only
 * (`img-src 'self'`): no `data:`, no canvas, and the service worker answers no request.
 *
 * Each fill takes white ink, or dark ink where white would read below 4.5 : 1 (yellow, orange). One file serves the
 * light and the dark tab strip: the square brings its own background.
 */

/** The fill of each colour (Chrome's tab group colours) and the ink of its letter. */
const PAINT: Readonly<Record<ProjectMarkColour, { fill: string; ink: string }>> = {
  grey: { fill: '#5f6368', ink: '#ffffff' },
  blue: { fill: '#1a73e8', ink: '#ffffff' },
  red: { fill: '#d93025', ink: '#ffffff' },
  yellow: { fill: '#e3a008', ink: '#202124' },
  green: { fill: '#188038', ink: '#ffffff' },
  pink: { fill: '#d01884', ink: '#ffffff' },
  purple: { fill: '#9334e6', ink: '#ffffff' },
  cyan: { fill: '#007b83', ink: '#ffffff' },
  orange: { fill: '#e8710a', ink: '#202124' },
};

const iconOf = (colour: ProjectMarkColour, letter: string): string => {
  const { fill, ink } = PAINT[colour];
  const square = `<rect width="32" height="32" rx="7" fill="${fill}"/>`;
  const text = letter
    ? `<text x="16" y="23.5" font-family="Helvetica,Arial,sans-serif" font-size="21" font-weight="700" text-anchor="middle" fill="${ink}">${letter}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${square}${text}</svg>`;
};

/** Every icon: its path in the build (no leading `/`) → its SVG text. */
export const projectMarkIconFiles = (): ReadonlyMap<string, string> => {
  const files = new Map<string, string>();
  for (const colour of PROJECT_MARK_COLOURS)
    for (const letter of [...PROJECT_MARK_LETTERS, ''])
      files.set(projectMarkIconPath({ colour, letter }).slice(1), iconOf(colour, letter));
  return files;
};

/** Puts the icons into every build (the store's, the development watch, the checks' own). */
export const projectMarkIcons = (): Plugin => ({
  name: 'extension:project-mark-icons',
  generateBundle() {
    for (const [fileName, source] of projectMarkIconFiles()) this.emitFile({ type: 'asset', fileName, source });
  },
});
