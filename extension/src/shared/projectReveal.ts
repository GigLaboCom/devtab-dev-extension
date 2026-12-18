/**
 * «Show in Projects» from the terminal (D102): the path of a folder the Projects section shows in its tree — its
 * check and the address of a new tab that asks for it. A module of its own with nothing else in it: the start route
 * reads it (app/route.ts) and has a byte budget (scripts/validate-build.sh, Check 15), the terminal page writes it
 * (src/terminal/links.ts).
 */

/** The longest path inside a folder that is shown (characters). */
export const MAX_REVEAL_PATH_CHARS = 4_096;

/** A path inside a folder as «Show in Projects» carries it: not absolute, not climbing out, no NUL, not too long. */
export const isRevealPath = (path: unknown): path is string =>
  typeof path === 'string' &&
  [...path].length <= MAX_REVEAL_PATH_CHARS &&
  !path.includes('\u0000') &&
  !path.startsWith('/') &&
  !path.split('/').some(part => part === '.' || part === '..');

/**
 * The address of a new tab that shows a path of a folder in Projects: `#/projects/<folder>?reveal=<path>`, and
 * `&home=<project>` — the project whose terminal panel asked, which shows it when it holds the folder. The page takes
 * it off the address at once (app/route.ts `Route.reveal`).
 */
export const projectRevealHash = (folder: string, path: string, home: string | null): string =>
  `#/projects/${encodeURIComponent(folder)}?reveal=${encodeURIComponent(path)}${
    home ? `&home=${encodeURIComponent(home)}` : ''
  }`;
