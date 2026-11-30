/**
 * Seam `CompareAction` — the toolbar of «Compare code» as a list of definitions, the way the start page's parts and
 * the toolbar menu's items are (start/parts/index.ts, popup/items.ts). The page renders this list and names no action:
 * the side bars take the `side` actions in this order, the common bar the `common` ones; a `shortcut` is handled on the
 * page and in the editor (where ⌘S would otherwise be the browser's "Save page") and shown in the action's tooltip.
 *
 * Which action stands where follows the established diff tools (docs/research/compare-page-conventions.md): what acts
 * on one text sits above that text (Meld and Beyond Compare put the file and its Save above each pane; Save acts on
 * the focused side), what concerns both is common (swap sides is one command in IntelliJ, VS Code, Meld and Beyond
 * Compare; the language is one choice here because both texts are versions of one file).
 *
 * Adding an action: one entry here — `run` gets the page's operations (`page`) and the browser seams (`behaviors`).
 * An action that needs a new operation of the page is a change of `ComparePort`, not of the page's rendering.
 */
import { lineCount } from './files';
import { extensionOf } from './languages';
import { suggestedName } from './state';
import { COMPARE_TEXT } from './text';
import {
  ArrowLeftRightIcon,
  ClipboardPasteIcon,
  CopyIcon,
  EraserIcon,
  FolderOpenIcon,
  PencilIcon,
  SaveAllIcon,
  SaveIcon,
} from 'lucide-react';
import type { Clipboard } from './clipboard';
import type { ExampleSource } from './examples';
import type { SideText } from './files';
import type { CompanionFileOrigin } from './handoff';
import type { SideSaver } from './sideSaver';
import type { Arrival, CompareState, Side, Tone } from './state';
import type { TextSource } from './textSource';
import type { KeyChord } from '@src/shared/viewerProtocol';
import type { LucideIcon } from 'lucide-react';

/** What an action may do to the page. */
export interface ComparePort {
  /** Texts arriving (one or two, placed by the page's rules: state.ts `place`). */
  load(texts: readonly SideText[], side: Side | null, origin: Arrival['origin']): Promise<void>;
  /** A side's text as the editor holds it now (edits included). */
  read(side: Side): Promise<string>;
  setEditable(side: Side, editable: boolean): void;
  clear(side: Side): Promise<void>;
  swap(): void;
  /**
   * The text was saved for the side, under this name and (with File System Access) this handle; `leftProject`: a side
   * of a project's file saved somewhere else (Save as), so it is that file now.
   */
  saved(side: Side, text: string, fileName: string, handle: FileSystemFileHandle | null, leftProject?: boolean): void;
  say(text: string, tone?: Tone): void;
}

/** The browser seams an action uses (behaviors.ts chooses them). */
export interface ActionBehaviors {
  texts: TextSource;
  clipboard: Clipboard;
  saver: SideSaver;
  /**
   * How a side that is a project's file is saved (the Projects section's «Open in Compare code»): the same seam, one
   * saver per handed file, so its next Save starts from the version the last one wrote. Absent: such a side saves as
   * any other.
   */
  projectSaver?: (origin: CompanionFileOrigin) => SideSaver;
  examples: ExampleSource;
}

export interface ActionContext {
  /** The side of a side action; null for a common one. */
  side: Side | null;
  state: CompareState;
  page: ComparePort;
  behaviors: ActionBehaviors;
}

export interface CompareAction {
  /** Stable: tests, the e2e check and `data-action`. */
  id: string;
  /** The button's accessible name and tooltip: read each time (a getter), in the current language. */
  readonly title: string;
  /** Above each side, or once for both. */
  scope: 'side' | 'common';
  icon: LucideIcon;
  shortcut?: KeyChord;
  /** A switch (aria-pressed) and whether it is on. */
  pressed?(state: CompareState, side: Side | null): boolean;
  enabled(state: CompareState, side: Side | null): boolean;
  run(context: ActionContext): Promise<void>;
}

/** The word for a side in the page's sentences ("the original side"), in the current language. */
export const sideWord = (side: Side): string => COMPARE_TEXT.sideWord(side);
const ready = (state: CompareState): boolean => state.viewer === 'ready';

const save =
  (as: boolean) =>
  async ({ side, state, page, behaviors }: ActionContext): Promise<void> => {
    if (!side) return;
    const meta = state.sides[side];
    const text = await page.read(side);
    const request = {
      text,
      bom: meta.bom,
      suggestedName: suggestedName(meta, side, extensionOf(state.language)),
      handle: meta.handle,
    };
    // A side that is a project's file saves back into the project; Save as goes where the person chooses, as any side's.
    const project = !as && meta.project && behaviors.projectSaver ? behaviors.projectSaver(meta.project) : null;
    const result = await (project
      ? project.save(request)
      : as
        ? behaviors.saver.saveAs(request)
        : behaviors.saver.save(request));
    if (result.status === 'saved') {
      page.saved(side, text, result.fileName, result.handle, ...(as && meta.project !== null ? [true] : []));
      page.say(COMPARE_TEXT.saved(result.how, result.fileName, sideWord(side)), 'success');
    } else if (result.status === 'cancelled') page.say(COMPARE_TEXT.notSaved);
    else page.say(result.message, 'error');
  };

export const compareActions: readonly CompareAction[] = [
  {
    id: 'open',
    get title() {
      return COMPARE_TEXT.actions.open;
    },
    scope: 'side',
    icon: FolderOpenIcon,
    enabled: () => true,
    async run({ side, page, behaviors }) {
      const incoming = await behaviors.texts.pick();
      if (!incoming) return;
      if (incoming.problems.length) page.say(COMPARE_TEXT.openProblems(incoming.problems.join('. ')), 'error');
      else await page.load(incoming.texts, side, 'file');
    },
  },
  {
    id: 'paste',
    get title() {
      return COMPARE_TEXT.actions.paste;
    },
    scope: 'side',
    icon: ClipboardPasteIcon,
    enabled: () => true,
    async run({ side, page, behaviors }) {
      const read = await behaviors.clipboard.read();
      if ('refused' in read) page.say(read.refused, 'error');
      else if (!read.text) page.say(COMPARE_TEXT.clipboardEmpty, 'error');
      else await page.load([{ text: read.text, fileName: null, handle: null, bom: false }], side, 'clipboard');
    },
  },
  {
    id: 'copy',
    get title() {
      return COMPARE_TEXT.actions.copy;
    },
    scope: 'side',
    icon: CopyIcon,
    enabled: ready,
    async run({ side, page, behaviors }) {
      if (!side) return;
      const text = await page.read(side);
      await behaviors.clipboard.write(text);
      page.say(COMPARE_TEXT.copied(lineCount(text), sideWord(side)), 'success');
    },
  },
  {
    id: 'save',
    get title() {
      return COMPARE_TEXT.actions.save;
    },
    scope: 'side',
    icon: SaveIcon,
    shortcut: { key: 's', mod: true, shift: false },
    enabled: ready,
    run: save(false),
  },
  {
    id: 'saveAs',
    get title() {
      return COMPARE_TEXT.actions.saveAs;
    },
    scope: 'side',
    icon: SaveAllIcon,
    shortcut: { key: 's', mod: true, shift: true },
    enabled: ready,
    run: save(true),
  },
  {
    id: 'edit',
    get title() {
      return COMPARE_TEXT.actions.edit;
    },
    scope: 'side',
    icon: PencilIcon,
    pressed: (state, side) => !!side && state.sides[side].editable,
    enabled: ready,
    async run({ side, state, page }) {
      if (side) page.setEditable(side, !state.sides[side].editable);
    },
  },
  {
    id: 'clear',
    get title() {
      return COMPARE_TEXT.actions.clear;
    },
    scope: 'side',
    icon: EraserIcon,
    enabled: (state, side) =>
      !!side && ready(state) && !(state.sides[side].empty && state.sides[side].origin === 'empty'),
    async run({ side, page }) {
      if (side) await page.clear(side);
    },
  },
  {
    id: 'swap',
    get title() {
      return COMPARE_TEXT.actions.swap;
    },
    scope: 'common',
    icon: ArrowLeftRightIcon,
    enabled: state => ready(state) && !(state.sides.old.empty && state.sides.new.empty),
    async run({ page }) {
      page.swap();
    },
  },
];
