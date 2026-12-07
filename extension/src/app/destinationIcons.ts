/** The icon of each place of the page (shared/destinations.ts): the sidebar, the start page's field and tiles. */
import {
  BracesIcon,
  Columns2Icon,
  FolderGit2Icon,
  HistoryIcon,
  SettingsIcon,
  SparklesIcon,
  SquareTerminalIcon,
  WrenchIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  compare: Columns2Icon,
  tools: WrenchIcon,
  projects: FolderGit2Icon,
  terminal: SquareTerminalIcon,
  settings: SettingsIcon,
  history: HistoryIcon,
  pro: SparklesIcon,
  'tools/json': BracesIcon,
};

export const iconOf = (destination: string): LucideIcon => ICONS[destination] ?? WrenchIcon;
