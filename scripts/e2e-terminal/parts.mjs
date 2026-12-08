// The terminal step's parts (scripts/e2e-check.mjs, step `terminal`; ./section.mjs runs them): the section walked
// whole, from its states to the work in it, each part a named run of checks. A part ends with a check of its own — no
// breach of the content security policy and no console error on the extension's pages while it ran, in every page and
// frame of the section's browser (Chrome logs each breach as a console error, so both are heard where the console is).
// The report keeps each part's checks and how many failed (`report.terminalParts`).
//
// TERMINAL_ALONE, as PROJECTS_ALONE of scripts/e2e-projects.mjs: the checks that also run alone, `pnpm test:e2e --
// --only=terminal --check=<part of the name> --repeat=<n>` — each check that failed at least once while the terminal
// was built (the reports of its steps). Alone, the step takes the short way: the browser with the permission granted and
// the scripted companion registered, then the part that holds the check from its own fresh start, cut right after the
// check (what comes before it in the part is the state it needs), n times.

const MAC = process.platform === 'darwin';

/** The checks that run alone, by the part that holds them; their names as the step reports them. */
const ALONE = {
  'the terminal page': [
    'the synthetic full-screen program is painted at 120×40 and 240×70 (times in the report)',
    'workspace: pane_ended(exit, code 3) draws its line; a click on it asks for a new shell (pane-restart)',
    'workspace: output in a background tab marks it — the dot in the accent colour before its title',
  ],
  shell: [
    'terminal sessions: allow — the first pane opens its shell (`terminal.open`, home) and shows `$ `',
    'terminal sessions: `size` — the pseudo-terminal’s `<rows> <columns>` is the pane’s grid',
    'terminal sessions: `terminalRestart` — the page attaches again and hears `session-gone`; Enter — a new shell (`terminal.open`), `$ `',
  ],
  'program keys': ['terminal keys: XTGETTCAP `TN` (`DCS + q 544e ST`) — `xterm-256color`'],
  'tool palette': [
    'terminal palette: Shift Shift in the pane opens the tool palette over the section (30 tools), «hash» + Enter opens Hash in it; Escape closes the whole modal and the pane has the keyboard back; the program got nothing',
    'terminal palette: with «Escape closes the modal» off, Escape in a tool goes back to the list and a second one closes it, the pane has the keyboard back',
  ],
  'free: tool palette': [
    'terminal palette (free): the modal opens (it is free); Generate in UUID / ULID copies nothing though the setting is stored on — automatic copying is Pro’s — and the modal stays; ⌘Enter / Ctrl+Enter copies, closes the modal and gives the pane the keyboard back',
  ],
  links: [
    `terminal links: «Clicking a file path» = the default app — ${MAC ? '⌘⇧' : 'Ctrl+Shift'}-click on docs/report.pdf asks openPath editor`,
    'terminal links: «Clicking a file path» = the default app — the click on docs/report.pdf asks openPath system, the second gesture reveal; no new tab, no text in the log',
    'terminal links (watch): the gesture over the path asks nothing and the click opens nothing — the line (watchPaths)',
    'terminal links (watch): the system’s browser — the companion opens an address in watch too (21A, decision 2): one openAddress, no tab',
  ],
  images: [
    'terminal images: the right button on docs/logo.png, the first item («Open image») — terminal.openPath editor, a tab on #/projects/images/<id>',
    `terminal images: ${MAC ? '⌘' : 'Ctrl'}-click on docs/logo.png — a new tab #/projects/images/<id> (the menu’s id again); canvas 64 × 48; «PNG · 64 × 48» and «Read-only»; the tab titled logo.png`,
    'terminal images: the pixels drawn — the PNG’s where it is opaque, the theme’s checkerboard (--background, --muted) where it is transparent',
    'terminal images: the dark theme — the checkerboard painted again in its colours, the picture the same',
  ],
  settings: [
    'terminal settings: `#/settings/terminal` — the tab Terminal, its blocks Access, Mouse, Links, Keys, Display, Tabs, Notifications (step 25); the position from the companion, the radio buttons of Pro',
    'terminal settings: the tab follows Appearance → Dark without a reload (screenshot light and dark)',
  ],
  layout: [
    'terminal layout: a second Chrome tab while the first is open — a workspace of its own, one new shell (`terminal.open`), no «Restored…»',
    'terminal layout: `cmd terminalRestart`, a reload — the two panes back with the line «This session is no longer running…» (no `terminal.attach`, no shell by itself); Enter — a new shell, `$ `',
  ],
  'sessions without a view': [
    'terminal lost: a frozen page (`Page.setWebLifecycleState` frozen) — the worker’s lease still names its attachment; the clock moved 30 minutes — the session not ended, typing goes on once it thaws',
    'terminal lost: watch — the place without «End» or «End all», with «Ending sessions needs the terminal allowed…»',
  ],
  'free: layout': [
    'terminal layout (free): the tab closed, a new one — the closed tab’s session ended (`terminal.end` in log.jsonl), the line «Ended 1 terminal session…» with the quiet Pro line; the new tab starts afresh',
  ],
  'free: sessions without a view': [
    'terminal lost (free): a pane closed — its session ended (`terminal.end`); the place lists only the pane shown here',
    'terminal lost (free): Settings → Terminal — «15 minutes» shown, `devtab terminal lost-after 15m` with «Copy», the quiet Pro line; no list to choose from, nothing set',
  ],
  'free: attention': [
    'terminal attention (free): the same signals — only step 11’s marks; no count, no button text, no notification, no sound, nothing asked of the companion',
  ],
};

/** The checks of this step that also run alone (`--only=terminal --check=<part of the name> --repeat=<n>`). */
export const TERMINAL_ALONE = Object.values(ALONE).flat();

/** The part that holds a check of TERMINAL_ALONE. */
export const alonePart = name => Object.keys(ALONE).find(part => ALONE[part].includes(name)) ?? null;

/** Thrown by the check that cuts a part run alone: the check ran, what comes after it does not. */
class Cut extends Error {}

/**
 * The parts over the section's browser `ctx`: `run(name, fn)` runs a part and ends it with its check of the content
 * security policy and the console. With `alone` ({ name, repeat }), `check` cuts the part right after that check.
 */
export const startParts = ({ ctx, check, report }) => {
  const parts = (report.terminalParts = []);
  /** What the extension's pages said while a part ran: each console error (a breach of the policy among them) and page error. */
  const heard = [];
  let current = null;
  const ours = url => typeof url === 'string' && url.startsWith('chrome-extension://');
  ctx.on('console', message => {
    if (message.type() !== 'error' || current === null) return;
    // A page's console (the service worker's is not a page's).
    const page = message.page();
    if (!page) return;
    const url = message.location()?.url ?? '';
    if (!ours(url) && !ours(page.url())) return;
    const text = message.text();
    heard.push({ part: current, kind: /Content Security Policy/i.test(text) ? 'csp' : 'console', text, url });
  });
  ctx.on('weberror', error => {
    if (current === null || !ours(error.page()?.url())) return;
    heard.push({ part: current, kind: 'page', text: String(error.error()), url: error.page()?.url() ?? '' });
  });
  /** The check under a part run alone: the real one, then the cut after the chosen check. */
  let cutAfter = null;
  const partCheck = (name, ok, detail) => {
    const passed = check(name, ok, detail);
    if (cutAfter !== null && name === cutAfter) throw new Cut(name);
    return passed;
  };
  const run = async (name, fn, { cut = null } = {}) => {
    const first = report.checks.length;
    const pagesBefore = new Set(ctx.pages());
    const started = Date.now();
    current = name;
    cutAfter = cut;
    let error = null;
    try {
      await fn(partCheck);
    } catch (thrown) {
      if (!(thrown instanceof Cut)) error = thrown;
    } finally {
      cutAfter = null;
      // A part cut short, or one that threw, leaves its pages: the next part starts without them.
      if (cut !== null || error !== null)
        for (const page of ctx.pages()) if (!pagesBefore.has(page)) await page.close().catch(() => undefined);
    }
    const mine = heard.filter(entry => entry.part === name);
    heard.splice(0, heard.length, ...heard.filter(entry => entry.part !== name));
    current = null;
    const csp = mine.filter(entry => entry.kind === 'csp');
    const errors = mine.filter(entry => entry.kind !== 'csp');
    if (error !== null) check(`terminal (${name}): the part ran to its end`, false, String(error?.stack ?? error));
    check(
      `terminal (${name}): no CSP violation, no console error on the extension’s pages`,
      csp.length === 0 && errors.length === 0,
      `${csp.length} CSP, ${errors.length} error(s)${mine.length ? `: ${mine.map(entry => entry.text).join(' | ')}` : ''}`,
    );
    const checks = report.checks.slice(first);
    parts.push({
      name,
      checks: checks.length,
      failed: checks.filter(c => !c.ok).length,
      ms: Date.now() - started,
      ...(cut !== null && { cut }),
    });
    console.log(`  — part «${name}»: ${checks.length} checks, ${checks.filter(c => !c.ok).length} failed`);
  };
  return { run, check: partCheck };
};
