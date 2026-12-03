/**
 * The composition root of the editor's settings (D39; AGENTS.md, "Replaceable Behavior"; research §4.8): the one place
 * that names the implementation behind each of their seams. The shell makes one for the page (src/app/Shell.tsx) and
 * hands it to every place with an editor — «Compare code», the Projects section (project files and scratch files) —
 * and to Settings → Editor; they receive `EditorSettingsBehaviors` and never import an implementation.
 *
 *   EditorSettingsStore    where the Default set is kept (./store.ts): chrome.storage.local, record `editorSettings`
 *                          (./storage.ts); the page's memory where the page has no extension storage
 *   IndentDetector         the indentation a text already uses (./detect.ts): counting lines as VS Code does
 *   EditorProfilesStore    where the other profiles are kept (./profilesStore.ts) — the edition's to name
 *                          (src/edition/edition.ts, `editorProfiles`): record `editorProfiles` (Pro), or none (free)
 *   ProjectEditorSettings  what a project says about its files (./project.ts) — the edition's to name
 *                          (`projectEditorSettings`): its `.editorconfig` (Pro), or nothing read (free)
 *   CodeNavigationSetting  the page's «Code navigation» (./navigation.ts, D64): Off or By name (the default), one key
 *                          in chrome.storage.local; the source it names is seam `NavigationSource`
 *                          (src/projects/navigation.ts)
 *   CodeCompletionSetting  the page's «Code completion» (./completion.ts, D66): Off or Words (the default; «Words and
 *                          project names» when level 2 appears), one key in chrome.storage.local
 *   CompletionSource       what the editors complete from (./completionSource.ts, D66): the factory `completionSource`
 *                          makes the source the setting names — Off, or level 1 in every editor and level 2 at a
 *                          project's file where the companion has the methods (none yet)
 *
 * The shell passes the edition's two (followed while the page is open: when the edition in force changes, the shell
 * makes the behaviors again with the other edition's, and every editor follows). Absent — a page drawn without an
 * edition, as in older tests — there are no profiles and no project settings, and nothing says so.
 */
import { chromeCodeCompletion } from './completion';
import { completionSource } from './completionSource';
import { countingDetector } from './detect';
import { chromeCodeNavigation } from './navigation';
import { chromeEditorSettings } from './storage';
import type { CodeCompletionSetting } from './completion';
import type { CompletionSourceFactory } from './completionSource';
import type { IndentDetector } from './detect';
import type { CodeNavigationSetting } from './navigation';
import type { EditorProfilesStore } from './profilesStore';
import type { ProjectEditorSettingsFactory } from './project';
import type { EditorSettingsStore } from './store';

export interface EditorSettingsBehaviors {
  /** Where the Default set is kept. */
  store: EditorSettingsStore;
  /** The indentation a text already uses. */
  detector: IndentDetector;
  /** Where the other profiles are kept (the edition's); absent: Default alone. */
  profiles?: EditorProfilesStore;
  /** What a project says about its files (the edition's); absent: nothing. */
  projectSettings?: ProjectEditorSettingsFactory;
  /** «Code navigation» (D64); absent: Settings draws no row for it, and the editor offers no jump. */
  navigation?: CodeNavigationSetting;
  /** «Code completion» (D66); absent: Settings draws no row for it, and the editors offer no list. */
  completion?: CodeCompletionSetting;
  /** The source each choice of «Code completion» makes; absent: the built-in factory. */
  completionSource?: CompletionSourceFactory;
}

export const editorSettingsBehaviors = (): EditorSettingsBehaviors => ({
  store: chromeEditorSettings(),
  detector: countingDetector,
  navigation: chromeCodeNavigation(),
  completion: chromeCodeCompletion(),
  completionSource,
});

/** The page's behaviors with what the edition in force names for the profiles and a project's settings. */
export const withEdition = (
  behaviors: EditorSettingsBehaviors,
  edition: { profiles: EditorProfilesStore; projectSettings: ProjectEditorSettingsFactory },
): EditorSettingsBehaviors => ({ ...behaviors, ...edition });
