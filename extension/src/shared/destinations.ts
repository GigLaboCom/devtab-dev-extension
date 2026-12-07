/**
 * The places of the main page a user can open: its sections and every tool of the tool catalogue (tools/catalogue.ts —
 * data made at build time from the tools' definitions, so the start page knows the tools without loading their code),
 * each with its route hash. A place may stand under another (`parent`: every tool stands under Tools). The sidebar lists
 * the sections and nests each place under its parent; the start page's field and the shell's palette find all of them by
 * title and keywords, and the start page's Tools tiles show them. Data only — the icons are the pages'
 * (app/destinationIcons.ts).
 */
import { START_TEXT } from '../start/text';
import { TOOL_CATALOGUE } from '@src/tools/catalogue';

/** A setting is a place too (app/settings/catalog.ts): the finder opens Settings at it. */
export type DestinationKind = 'section' | 'tool' | 'setting';

export interface Destination {
  /** `compare`, `projects`, `settings`, `tools/<id>`, or a setting's `settings/<id>`. */
  id: string;
  kind: DestinationKind;
  title: string;
  /** A section's line; a tool's is its definition's (the Tools overview reads it there). */
  summary?: string;
  keywords: readonly string[];
  hash: string;
  /** The id of the place this one stands under (the sidebar nests it there); absent for a top-level place. */
  parent?: string;
  /** A setting's tab, said on its row ("Setting · Appearance"). */
  area?: string;
  /** A setting the edition in force lacks: its quiet note on the row (D40). */
  note?: string;
}

type SectionId = 'compare' | 'tools' | 'projects' | 'terminal' | 'history' | 'settings' | 'pro';

/** A section: its name and line from the start page's catalogue, read at each use (the page's language may change). */
const section = (id: SectionId, keywords: readonly string[]): Destination => ({
  id,
  kind: 'section',
  get title() {
    return START_TEXT.places[id].title;
  },
  get summary() {
    return START_TEXT.places[id].summary;
  },
  keywords,
  hash: `#/${id}`,
});

export const SECTION_DESTINATIONS: readonly Destination[] = [
  section('compare', ['compare', 'diff', 'side by side', 'changes', 'text diff', 'files']),
  section('tools', ['tools', 'utilities', 'format', 'convert', 'decode']),
  section('projects', ['projects', 'repository', 'git', 'commit', 'history', 'files', 'companion']),
  section('terminal', ['terminal', 'shell', 'console', 'tty', 'command line', 'zsh', 'bash', 'powershell']),
  section('history', ['history', 'recent', 'restore', 'export', 'backup', 'undo']),
];

export const SETTINGS_DESTINATION: Destination = section('settings', [
  'settings',
  'options',
  'preferences',
  'start page',
  'new tab',
  'theme',
  'shortcuts',
]);

/**
 * The Pro page (pro-page): a place of its own beside Settings — the plans, what Pro includes, the licence. The sidebar
 * shows it as its «Get Pro» entry (app/shell/ProEntry.tsx), the palette and the start page's field find it here. Only
 * in a build that follows a licence (vite.config.ts `DEVTAB_EDITION_SOURCE`); a build whose edition is fixed has no
 * such page to show.
 */
export const PRO_DESTINATION: Destination = section('pro', [
  'pro',
  'get pro',
  'plans',
  'pricing',
  'price',
  'buy',
  'purchase',
  'upgrade',
  'subscription',
  'trial',
  'licence',
  'license',
  'licence key',
  'activate',
  'lifetime',
]);

/** Whether the build follows a licence (vite.config.ts `define`); outside a build (node, tests): no. */
export const LICENSED_BUILD = import.meta.env?.DEVTAB_EDITION_SOURCE === 'licensed';

export const TOOL_DESTINATIONS: readonly Destination[] = TOOL_CATALOGUE.map(tool => ({
  id: `tools/${tool.id}`,
  kind: 'tool',
  title: tool.title,
  keywords: tool.keywords,
  hash: `#/tools/${tool.id}`,
  parent: 'tools',
}));

/** Everything the field can open. */
export const DESTINATIONS: readonly Destination[] = [
  ...SECTION_DESTINATIONS,
  ...TOOL_DESTINATIONS,
  SETTINGS_DESTINATION,
  ...(LICENSED_BUILD ? [PRO_DESTINATION] : []),
];

export const destinationByHash = (hash: string): Destination | undefined => DESTINATIONS.find(d => d.hash === hash);
