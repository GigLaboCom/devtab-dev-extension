/**
 * How many of a row's plaques (./labels.ts) fit in the room the commit cell gives them, and the `+N` badge for the
 * rest: plaques from the left while they fit, then the badge — and if the badge does not fit after the last plaque
 * shown, that plaque goes into it too. Widths come from `measure` (a text's width in px): in the page the 2D canvas's
 * `measureText` in the plaques' font, one canvas per table, each text measured once.
 */
import type { LabelGroup } from './labels';

/** A plaque's flag, its padding (both sides together), the gap between two plaques; px. */
export const LABEL_ICON_PX = 12;
export const LABEL_PADDING_PX = 8;
export const LABEL_GAP_PX = 4;
/** The room for the labels: never less than this, never more than this share of the commit cell. */
export const LABELS_MIN_WIDTH_PX = 80;
export const LABELS_MAX_SHARE = 0.4;

/** The room for a row's labels in a commit cell this wide. */
export const labelsWidth = (commitCellPx: number): number =>
  Math.max(LABELS_MIN_WIDTH_PX, Math.floor(LABELS_MAX_SHARE * commitCellPx));

export interface FittedLabels {
  shown: LabelGroup[];
  /** The refs on no plaque shown (with the row's `refsMore`): the badge's number, 0 for no badge. */
  more: number;
}

export const fitLabels = (
  groups: readonly LabelGroup[],
  refsMore: number,
  width: number,
  measure: (text: string) => number,
): FittedLabels => {
  const plaque = (group: LabelGroup): number => LABEL_ICON_PX + LABEL_PADDING_PX + measure(group.text);
  const ends: number[] = [];
  let used = 0;
  for (const group of groups) {
    const end = used + (ends.length ? LABEL_GAP_PX : 0) + plaque(group);
    if (end > width) break;
    ends.push(end);
    used = end;
  }
  let shown = ends.length;
  const hidden = (): number => groups.slice(shown).reduce((sum, group) => sum + group.refs.length, 0) + refsMore;
  let more = hidden();
  while (more > 0 && shown > 0) {
    const badge = LABEL_PADDING_PX + measure(`+${more}`);
    if (ends[shown - 1]! + LABEL_GAP_PX + badge <= width) break;
    shown -= 1;
    more = hidden();
  }
  return { shown: groups.slice(0, shown), more };
};

/** `measure` with each text measured once (until the table goes); bounded, emptied when full. */
export const cachedMeasure = (measure: (text: string) => number, most = 4096): ((text: string) => number) => {
  const widths = new Map<string, number>();
  return text => {
    let width = widths.get(text);
    if (width === undefined) {
      if (widths.size >= most) widths.clear();
      width = measure(text);
      widths.set(text, width);
    }
    return width;
  };
};

/** What a character is taken for where there is no canvas to measure with (a test's DOM). */
const FALLBACK_CHAR_PX = 7;

/** A text's width on a canvas of its own in the font `fontOf` names when first asked; whole px, rounded up. */
export const canvasMeasure = (fontOf: () => string): ((text: string) => number) => {
  let context: OffscreenCanvasRenderingContext2D | null | undefined;
  return text => {
    if (context === undefined) {
      context = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d');
      if (context) context.font = fontOf();
    }
    return context ? Math.ceil(context.measureText(text).width) : [...text].length * FALLBACK_CHAR_PX;
  };
};
