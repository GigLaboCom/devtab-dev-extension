/**
 * `StandIn` (./standIn.ts): the demo's invented projects (./demo) under their «Example» notice. Built without editing the
 * root ./index.ts: `DEVTAB_VARIANT=projects:withDemo` (`pnpm build:demo`, `pnpm dev:demo`; extension/vite.config.ts).
 * Its folders are its projects' (demo-projects, D100): the same ids on every page, so the projects they became keep
 * their marks, links and memory as any project does.
 */
import { demoBackend } from './demo/backend';
import { DEMO_PROJECTS } from './demo/data';
import { DemoNotice } from '../app/projects/DemoNotice';
import { DEMO_TEXT } from '../app/projects/demoText';
import type { StandIn, StandInFolders } from './standIn';

const ids: ReadonlySet<string> = new Set(DEMO_PROJECTS.map(project => project.id));

/** The demo's folders: its projects' ids, and its words for them while the companion is connected. */
export const demoFolders: StandInFolders = {
  has: folder => ids.has(folder),
  group: () => DEMO_TEXT.group,
  line: () => DEMO_TEXT.folderLine,
  note: () => DEMO_TEXT.folderNote,
};

export const withDemo: StandIn = {
  id: 'withDemo',
  backend: () => demoBackend(),
  notice: DemoNotice,
  folders: demoFolders,
};
