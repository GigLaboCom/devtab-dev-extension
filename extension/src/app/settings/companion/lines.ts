/**
 * What the companion decides, line by line, for Settings → Projects & Companion: each thing the companion reports
 * (src/projects/companionReport.ts) as its current value in plain words and the exact `devtab` command that changes it
 * (or shows it, where nothing changes it). A thing it does not report has no line. Pure.
 */
import { formatBytes } from '../../history/format';
import { SETTINGS_TEXT } from '../settingsText';
import type { CompanionReport } from '@src/projects/companionReport';

const T = SETTINGS_TEXT.companion;

export type CompanionLineId = 'folders' | 'executes' | 'deleting' | 'paused' | 'environment' | 'problems' | 'limits';

export interface CompanionCommand {
  command: string;
  /** `change`: running it changes the value; `show`: it prints it (nothing changes it from here). */
  kind: 'change' | 'show';
}

export interface CompanionLine {
  id: CompanionLineId;
  title: string;
  /** The value in one sentence. */
  value: string;
  /** Its parts, one per line (the trusted folders, the problems). */
  items?: readonly string[];
  commands: readonly CompanionCommand[];
  /** Why there is no command to change it. */
  note?: string;
}

const date = (ms: number): string => new Date(ms).toLocaleDateString('en-US', { dateStyle: 'medium' });

export const companionLines = (report: CompanionReport): CompanionLine[] => {
  const lines: CompanionLine[] = [];
  if (report.folders)
    lines.push({
      id: 'folders',
      title: T.folders,
      value: report.folders.length ? T.foldersSome(report.folders.length) : T.foldersNone,
      items: report.folders.map(f => T.folderLine(f.name, f.displayPath, f.mode, f.projects)),
      commands: [
        { command: T.foldersCommand, kind: 'change' },
        ...(report.folders.length ? [{ command: T.foldersUndo, kind: 'change' as const }] : []),
      ],
    });
  if (report.executes)
    lines.push({
      id: 'executes',
      title: T.executes,
      value: report.executes === 'edit' ? T.executesEdit : T.executesRead,
      commands: [{ command: report.executes === 'edit' ? T.executesToRead : T.executesToEdit, kind: 'change' }],
    });
  if (report.deletePolicy)
    lines.push({
      id: 'deleting',
      title: T.deleting,
      value: report.deletePolicy === 'trash' ? T.deletingTrash : T.deletingUnavailable,
      commands: [],
      note: T.deletingFixed,
    });
  if (report.paused !== undefined)
    lines.push({
      id: 'paused',
      title: T.paused,
      value: report.paused ? T.pausedYes : T.pausedNo,
      commands: [{ command: T.statusCommand, kind: 'show' }],
    });
  if (report.environment)
    lines.push({
      id: 'environment',
      title: T.environment,
      value:
        report.environment.capturedAt === null
          ? T.environmentNone
          : T.environmentAt(date(report.environment.capturedAt), report.environment.path.length),
      commands: [{ command: T.environmentCommand, kind: 'change' }],
    });
  if (report.problems?.length)
    lines.push({
      id: 'problems',
      title: T.problems,
      value: report.problems[0]!,
      items: report.problems.slice(1),
      commands: [{ command: T.problemsCommand, kind: 'show' }],
    });
  const limits = [
    ...(report.limits.maxTextBytes !== undefined ? [T.limitText(formatBytes(report.limits.maxTextBytes))] : []),
    ...(report.limits.maxOpenFiles !== undefined ? [T.limitOpenFiles(report.limits.maxOpenFiles)] : []),
  ];
  if (limits.length)
    lines.push({
      id: 'limits',
      title: T.limits,
      value: limits[0]!,
      items: limits.slice(1),
      commands: [],
      note: T.limitsNote,
    });
  return lines;
};
