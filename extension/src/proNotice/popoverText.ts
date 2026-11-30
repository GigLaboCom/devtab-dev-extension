/**
 * The words only the popover variant of seam `ProNotice` shows (./popover.tsx) — kept apart from the list of places
 * (./features.ts), so a build of the quiet variant carries none of them (build check 20 looks for each static string
 * here in every file of a build: all of them in a popover build, none in any other). Keyed by the list's features: a
 * feature added there does not compile without its words here.
 *
 * The words are the catalogue `popover` (src/i18n/locales/<code>/popover.json, English the source), imported by this
 * module alone — so only a popover build carries it. Working texts (the owner approves them): neutral and short — no
 * price, no plan's name, no claim, no urgency.
 *
 * Data only: no React (scripts/pro-notice-config.mjs reads this file outside the app).
 */
import en from '../i18n/locales/en/popover.json';
import { defineArea, textOf } from '../i18n/text';
import type { Message } from '../i18n/text';
import type { ProFeatureId } from './features';

export interface PopoverFeatureText {
  /** What this is, as the popover's title. */
  readonly title: string;
  /** One sentence: what it does. */
  readonly about: string;
  /** One sentence: that it is part of Pro. */
  readonly sentence: string;
}

const area = defineArea('popover', en, code => import(`../i18n/locales/${code}/popover.json`));

export const POPOVER_TEXT = textOf(
  area,
  {
    /** The button's name: its visible word first, then what the popover is about. */
    triggerLabel: (m: Message, title: string): string => m({ title }),
  },
  {
    /** The button's visible word, next to the place's sentence: the plan's name, never translated. */
    trigger: 'Pro',
  },
);

/** Every feature of the list has its words: a feature without them in the catalogue does not compile. */
type EveryFeature<T extends Readonly<Record<ProFeatureId, PopoverFeatureText>>> = T;
export type PopoverFeatures = EveryFeature<typeof POPOVER_TEXT.features>;
