/**
 * The words only the popover variant of seam `ProNotice` shows (./popover.tsx) — kept apart from the list of places
 * (./features.ts), so a build of the quiet variant carries none of them (build check 20 looks for each static string
 * here in every file of a build: all of them in a popover build, none in any other). Keyed by the list's features: a
 * feature added there does not compile without its words here.
 *
 * Data only: no React (scripts/pro-notice-config.mjs reads this file outside the app).
 */
import type { ProFeatureId } from './features';

export interface PopoverFeatureText {
  /** What this is, as the popover's title. */
  readonly title: string;
  /** One sentence: what it does. */
  readonly about: string;
  /** One sentence: that it is part of Pro. */
  readonly sentence: string;
}

// ---- Working texts (the owner approves them): neutral and short — no price, no plan's name, no claim, no urgency ----
export const POPOVER_TEXT = {
  /** The button's visible word, next to the place's sentence. */
  trigger: 'Pro',
  /** The button's name: its visible word first, then what the popover is about. */
  triggerLabel: (title: string): string => `Pro: ${title}`,
  /** The one action, where the build has somewhere to go (seam `Purchase`). */
  action: 'About Pro',
  features: {
    history: {
      title: 'Tool history',
      about: 'The tools keep what you did in them, in this browser, so you can open it again.',
      sentence: 'The tool history is part of Pro.',
    },
    automaticCopying: {
      title: 'Automatic copying',
      about: 'Generators copy what they make to the clipboard as soon as you press Generate.',
      sentence: 'Automatic copying is part of Pro.',
    },
    editorProfiles: {
      title: 'Editor profiles',
      about: 'Several named sets of editor settings, and a set of its own for each project.',
      sentence: 'Editor profiles are part of Pro.',
    },
    projectEditorSettings: {
      title: 'Settings from .editorconfig',
      about: 'The editor indents the files of a project as its .editorconfig files say.',
      sentence: 'Reading .editorconfig files is part of Pro.',
    },
    openFiles: {
      title: 'Editing opened files',
      about: 'Files you open from your computer can be edited and saved here.',
      sentence: 'Editing opened files is part of Pro.',
    },
  } satisfies Readonly<Record<ProFeatureId, PopoverFeatureText>>,
} as const;
// ---- end of working texts ---------------------------------------------------------------------------------------------
