/**
 * A project's settings (project-settings, D99: «нужно более гибко все в том числе и выбор и конфигурации»): what the
 * person chose for one project, over what the section gives every project, over what is built in — the behaviour the
 * path's tasks built. Nothing chosen anywhere: everything as before this task.
 *
 *   own      `projects.settings.<project>` — `{ version: 1, group?, fold?, reopen?, linkPlace?, ownWindow?, folderView?,
 *            folderMemory?, folderMemoryOf? }`; no field — «Default»; a record with no field is not kept
 *   section  the tab-group switches of Settings, kept under their keys of today (`projectTabGroup.keep`, `.fold`,
 *            ../projectTabGroup/settings.ts), and `projects.defaults` — `{ version: 1, reopen?, linkPlace?, ownWindow?,
 *            folderView?, folderMemory?, askAt? }`; no field — the built-in
 *
 * A record of another version reads as nothing said; a value not in its list reads as that field not said (a newer
 * build's word, after a step back), the others still read. A folder's memory (D99, «общая дефолт но переключение на
 * кастом индивид») is chosen for the whole project and, over it, for each of its folders (`folderMemoryOf`); a folder
 * the project does not hold is passed over.
 *
 * No DOM, no React, no `chrome`: the service worker loads it.
 */
import { PROJECT_FOLDER_VIEWS } from '../projectFolderView';
import { isFolderId, isProjectId } from '../projectId';
import type { ProjectFolderView } from '../projectFolderView';

/** chrome.storage.local: a project's own record, under this and the project's id (a prefix of the project's own). */
export const PROJECT_SETTINGS_PREFIX = 'projects.settings.';
/** chrome.storage.local: the section's defaults for every project (besides the tab-group switches). */
export const PROJECT_DEFAULTS_KEY = 'projects.defaults';
/** Both records' version; another one reads as nothing said and is not written over until the person chooses. */
export const PROJECT_SETTINGS_VERSION = 1;

export type ProjectSettingName =
  'group' | 'fold' | 'reopen' | 'linkPlace' | 'ownWindow' | 'folderView' | 'folderMemory';
/** What Reopen opens: the project's page and its links, or the page only. */
export type ProjectReopenOpens = 'all' | 'page';
/** Where a link's new tab goes when the project has no group in the window: right of its page, or at the strip's end. */
export type ProjectLinkPlace = 'beside' | 'end';
/** Whose a folder's memory is: shared by every project that holds the folder, or this project's own copy. */
export type ProjectFolderMemory = 'shared' | 'own';
/** A project's word on a switch of the section: on or off (no word — the section's). */
export type ProjectSwitch = 'on' | 'off';

/** What a project has, every setting decided. */
export interface ProjectSettings {
  readonly group: boolean;
  readonly fold: boolean;
  readonly reopen: ProjectReopenOpens;
  readonly linkPlace: ProjectLinkPlace;
  readonly ownWindow: boolean;
  readonly folderView: ProjectFolderView;
  /** The whole project's; a folder's own word over it — `folderMemoryFor`. */
  readonly folderMemory: ProjectFolderMemory;
}

/** What the path's tasks built: the behaviour when nothing is chosen anywhere. */
export const PROJECT_SETTINGS_BUILT_IN: ProjectSettings = {
  group: false,
  fold: false,
  reopen: 'all',
  linkPlace: 'beside',
  ownWindow: false,
  folderView: 'tree',
  folderMemory: 'shared',
};

/** «Ask before opening this many tabs at once»: the choices, 0 — never ask. */
export const PROJECT_ASK_AT_CHOICES = [5, 10, 15, 20, 30, 50, 0] as const;
export type ProjectAskAt = (typeof PROJECT_ASK_AT_CHOICES)[number];
/** The built-in threshold: «Open all» and Reopen ask from this many tabs (project-links §4.5). */
export const PROJECT_ASK_AT_BUILT_IN: ProjectAskAt = 15;

/** A project's own record as read: only the fields said. */
export interface OwnProjectSettings {
  readonly group?: ProjectSwitch;
  readonly fold?: ProjectSwitch;
  readonly reopen?: ProjectReopenOpens;
  readonly linkPlace?: ProjectLinkPlace;
  readonly ownWindow?: ProjectSwitch;
  readonly folderView?: ProjectFolderView;
  readonly folderMemory?: ProjectFolderMemory;
  /** A folder's own word over the project's, by the folder's id. */
  readonly folderMemoryOf?: Readonly<Record<string, ProjectFolderMemory>>;
}

/** `projects.defaults` as read: only the fields said. */
export interface ProjectDefaultsRecord {
  readonly reopen?: ProjectReopenOpens;
  readonly linkPlace?: ProjectLinkPlace;
  readonly ownWindow?: boolean;
  readonly folderView?: ProjectFolderView;
  readonly folderMemory?: ProjectFolderMemory;
  readonly askAt?: ProjectAskAt;
}

/** What the section says: its tab-group switches (their keys of today) and its record. */
export interface SectionProjectSettings extends ProjectDefaultsRecord {
  /** «Keep each project’s tabs in a tab group» (`projectTabGroup.keep`). */
  readonly group: boolean;
  /** «Fold the other projects’ groups when a project comes forward» (`projectTabGroup.fold`). */
  readonly fold: boolean;
}

/** The section with nothing said: the tab-group switches off, no record. */
export const PROJECT_SECTION_BUILT_IN: SectionProjectSettings = { group: false, fold: false };

const SWITCHES: readonly unknown[] = ['on', 'off'];
const REOPENS: readonly unknown[] = ['all', 'page'];
const PLACES: readonly unknown[] = ['beside', 'end'];
const VIEWS: readonly unknown[] = ['one', 'tree'];
const MEMORIES: readonly unknown[] = ['shared', 'own'];
const ASK_AT: readonly unknown[] = PROJECT_ASK_AT_CHOICES;

const isObject = (raw: unknown): raw is Record<string, unknown> =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw);

const pick = <T>(raw: Record<string, unknown>, name: string, allowed: readonly unknown[]): { [k: string]: T } =>
  allowed.includes(raw[name]) ? { [name]: raw[name] as T } : {};

/** A folder's own words as read: folders' ids with a word of the list; anything else is passed over. */
const folderWordsOf = (raw: unknown): Record<string, ProjectFolderMemory> | null => {
  if (!isObject(raw)) return null;
  const words = Object.entries(raw).filter(
    (entry): entry is [string, ProjectFolderMemory] => isFolderId(entry[0]) && MEMORIES.includes(entry[1]),
  );
  return words.length > 0 ? Object.fromEntries(words) : null;
};

/** A stored project's record as this version reads it; null — none, of another version or of another shape. */
export const projectSettingsRecordOf = (raw: unknown): OwnProjectSettings | null => {
  if (!isObject(raw) || raw['version'] !== PROJECT_SETTINGS_VERSION) return null;
  const folderMemoryOf = folderWordsOf(raw['folderMemoryOf']);
  return {
    ...pick<ProjectSwitch>(raw, 'group', SWITCHES),
    ...pick<ProjectSwitch>(raw, 'fold', SWITCHES),
    ...pick<ProjectReopenOpens>(raw, 'reopen', REOPENS),
    ...pick<ProjectLinkPlace>(raw, 'linkPlace', PLACES),
    ...pick<ProjectSwitch>(raw, 'ownWindow', SWITCHES),
    ...pick<ProjectFolderView>(raw, 'folderView', VIEWS),
    ...pick<ProjectFolderMemory>(raw, 'folderMemory', MEMORIES),
    ...(folderMemoryOf && { folderMemoryOf }),
  };
};

/** The stored `projects.defaults` as this version reads it; null — none, of another version or of another shape. */
export const projectDefaultsRecordOf = (raw: unknown): ProjectDefaultsRecord | null => {
  if (!isObject(raw) || raw['version'] !== PROJECT_SETTINGS_VERSION) return null;
  return {
    ...pick<ProjectReopenOpens>(raw, 'reopen', REOPENS),
    ...pick<ProjectLinkPlace>(raw, 'linkPlace', PLACES),
    ...(typeof raw['ownWindow'] === 'boolean' && { ownWindow: raw['ownWindow'] }),
    ...pick<ProjectFolderView>(raw, 'folderView', VIEWS),
    ...pick<ProjectFolderMemory>(raw, 'folderMemory', MEMORIES),
    ...pick<ProjectAskAt>(raw, 'askAt', ASK_AT),
  };
};

/** Whether a record says anything (a record with no field is not kept). */
export const projectSettingsSaySomething = (own: OwnProjectSettings | ProjectDefaultsRecord | null): boolean =>
  own !== null && Object.keys(own).length > 0;

/** What is written for a project's record: its fields with the version; null — nothing said, the key goes. */
export const projectSettingsStored = (own: OwnProjectSettings | null): Record<string, unknown> | null =>
  own && projectSettingsSaySomething(own) ? { version: PROJECT_SETTINGS_VERSION, ...own } : null;

/** What is written for the section's record; null — nothing said, the key goes. */
export const projectDefaultsStored = (record: ProjectDefaultsRecord | null): Record<string, unknown> | null =>
  record && projectSettingsSaySomething(record) ? { version: PROJECT_SETTINGS_VERSION, ...record } : null;

/** The key of a project's own record; null — not a project's id. */
export const projectSettingsKey = (project: string): string | null =>
  isProjectId(project) ? PROJECT_SETTINGS_PREFIX + project : null;

/** The project a key of a project's record is of; null — no such key. */
export const projectOfSettingsKey = (key: string): string | null => {
  if (!key.startsWith(PROJECT_SETTINGS_PREFIX)) return null;
  const id = key.slice(PROJECT_SETTINGS_PREFIX.length);
  return isProjectId(id) ? id : null;
};

/** A view the page can show: one of `PROJECT_FOLDER_VIEWS`, else the first of them. */
const viewBuilt = (view: ProjectFolderView): ProjectFolderView =>
  PROJECT_FOLDER_VIEWS.includes(view) ? view : PROJECT_FOLDER_VIEWS[0]!;

/** The section's word over the built-in, the project's over the section's — field by field. */
export const projectSettingsOf = (
  own: OwnProjectSettings | null,
  section: SectionProjectSettings = PROJECT_SECTION_BUILT_IN,
): ProjectSettings => {
  const said = own ?? {};
  const built = PROJECT_SETTINGS_BUILT_IN;
  return {
    group: said.group !== undefined ? said.group === 'on' : section.group,
    fold: said.fold !== undefined ? said.fold === 'on' : section.fold,
    reopen: said.reopen ?? section.reopen ?? built.reopen,
    linkPlace: said.linkPlace ?? section.linkPlace ?? built.linkPlace,
    ownWindow: said.ownWindow !== undefined ? said.ownWindow === 'on' : (section.ownWindow ?? built.ownWindow),
    folderView: viewBuilt(said.folderView ?? section.folderView ?? built.folderView),
    folderMemory: said.folderMemory ?? section.folderMemory ?? built.folderMemory,
  };
};

/** A folder's memory in a project: the folder's own word, over the project's, over the section's, over 'shared'. */
export const folderMemoryFor = (
  own: OwnProjectSettings | null,
  section: Pick<SectionProjectSettings, 'folderMemory'>,
  folder: string,
): ProjectFolderMemory =>
  own?.folderMemoryOf?.[folder] ?? own?.folderMemory ?? section.folderMemory ?? PROJECT_SETTINGS_BUILT_IN.folderMemory;

/** «Ask before opening this many tabs at once»: the section's, else 15; 0 — never. */
export const projectAskAtOf = (section: Pick<SectionProjectSettings, 'askAt'> | null): number =>
  section?.askAt ?? PROJECT_ASK_AT_BUILT_IN;

/** Whether opening this many tabs at once asks first, at the threshold (0: never). */
export const projectAsksBefore = (count: number, askAt: number): boolean => askAt > 0 && count >= askAt;

/**
 * One change of a project's own record: a field's word, or null — «Default» (the field goes). A folder's word goes in
 * `folderMemoryOf` by its id, null — «Default (as the project)».
 */
export interface ProjectSettingsChange {
  readonly group?: ProjectSwitch | null;
  readonly fold?: ProjectSwitch | null;
  readonly reopen?: ProjectReopenOpens | null;
  readonly linkPlace?: ProjectLinkPlace | null;
  readonly ownWindow?: ProjectSwitch | null;
  readonly folderView?: ProjectFolderView | null;
  readonly folderMemory?: ProjectFolderMemory | null;
  readonly folderMemoryOf?: Readonly<Record<string, ProjectFolderMemory | null>>;
}

/** One change of the section's record: a field's word, or null — the built-in (the field goes). */
export type ProjectDefaultsChange = { readonly [K in keyof ProjectDefaultsRecord]?: ProjectDefaultsRecord[K] | null };

const FIELDS = ['group', 'fold', 'reopen', 'linkPlace', 'ownWindow', 'folderView', 'folderMemory'] as const;
const ALLOWED: Readonly<Record<(typeof FIELDS)[number], readonly unknown[]>> = {
  group: SWITCHES,
  fold: SWITCHES,
  reopen: REOPENS,
  linkPlace: PLACES,
  ownWindow: SWITCHES,
  folderView: VIEWS,
  folderMemory: MEMORIES,
};

/**
 * A project's record after one change; `folders` — the project's folders now: a folder's word of a folder it does not
 * hold goes (absent: every folder's word is kept). A value not of its list changes nothing.
 */
export const changedProjectSettings = (
  own: OwnProjectSettings | null,
  change: ProjectSettingsChange,
  folders?: readonly string[],
): OwnProjectSettings | null => {
  const next: Record<string, unknown> = { ...(own ?? {}) };
  for (const name of FIELDS) {
    if (!(name in change)) continue;
    const value = change[name];
    if (value === null) delete next[name];
    else if (ALLOWED[name].includes(value)) next[name] = value;
  }
  const words: Record<string, ProjectFolderMemory> = { ...(own?.folderMemoryOf ?? {}) };
  for (const [folder, value] of Object.entries(change.folderMemoryOf ?? {})) {
    if (value === null) delete words[folder];
    else if (isFolderId(folder) && MEMORIES.includes(value)) words[folder] = value;
  }
  const kept = Object.entries(words).filter(([folder]) => !folders || folders.includes(folder));
  if (kept.length > 0) next['folderMemoryOf'] = Object.fromEntries(kept);
  else delete next['folderMemoryOf'];
  return projectSettingsSaySomething(next) ? (next as OwnProjectSettings) : null;
};

const DEFAULT_FIELDS: Readonly<Record<keyof ProjectDefaultsRecord, (value: unknown) => boolean>> = {
  reopen: value => REOPENS.includes(value),
  linkPlace: value => PLACES.includes(value),
  ownWindow: value => typeof value === 'boolean',
  folderView: value => VIEWS.includes(value),
  folderMemory: value => MEMORIES.includes(value),
  askAt: value => ASK_AT.includes(value),
};

/** The section's record after one change; null — nothing said. */
export const changedProjectDefaults = (
  record: ProjectDefaultsRecord | null,
  change: ProjectDefaultsChange,
): ProjectDefaultsRecord | null => {
  const next: Record<string, unknown> = { ...(record ?? {}) };
  for (const [name, valid] of Object.entries(DEFAULT_FIELDS) as [
    keyof ProjectDefaultsRecord,
    (v: unknown) => boolean,
  ][]) {
    if (!(name in change)) continue;
    const value = change[name];
    if (value === null) delete next[name];
    else if (valid(value)) next[name] = value;
  }
  return projectSettingsSaySomething(next) ? (next as ProjectDefaultsRecord) : null;
};

/**
 * Two projects merged (project-parts §4.8, project-settings §4.7): the survivor's word on each setting, and where it
 * says nothing, the other's; a folder's word likewise, folder by folder.
 */
export const mergedProjectSettings = (
  into: OwnProjectSettings | null,
  from: OwnProjectSettings | null,
): OwnProjectSettings | null => {
  if (!from) return into;
  const words = { ...(from.folderMemoryOf ?? {}), ...(into?.folderMemoryOf ?? {}) };
  const merged: Record<string, unknown> = { ...from, ...(into ?? {}) };
  if (Object.keys(words).length > 0) merged['folderMemoryOf'] = words;
  return projectSettingsSaySomething(merged) ? (merged as OwnProjectSettings) : null;
};
