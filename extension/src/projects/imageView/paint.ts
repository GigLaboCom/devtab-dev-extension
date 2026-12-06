/**
 * How the image viewer (step 22) puts a decoded picture on its canvas: as large as the picture, over a checkerboard of
 * the theme's colours — `--background` and `--muted`, read from the page as it is now — that shows through where the
 * picture is transparent. The checkerboard is drawn on the canvas, not by CSS: the style package's contract allows flat
 * fills only (packages/dna/lint/rules.ts, `gradient`), and the canvas needs neither `blob:` nor `data:`. A new theme
 * means painting again (the viewer decodes the bytes once more: the bitmap is never kept).
 */

/** A cell of the checkerboard, in the picture's pixels. */
export const CHECKER_CELL = 8;

/** The checkerboard's two colours, as CSS colours; empty where the page has no such token (nothing drawn under). */
export interface Backdrop {
  light: string;
  dark: string;
}

/** The theme's colours for the checkerboard, as the element sees them now. */
export const backdropOf = (element: Element): Backdrop => {
  const style = getComputedStyle(element);
  return { light: style.getPropertyValue('--background').trim(), dark: style.getPropertyValue('--muted').trim() };
};

/** Sizes the canvas to the bitmap and draws it once over the checkerboard; the caller closes the bitmap. */
export const paintImage = (canvas: HTMLCanvasElement, bitmap: ImageBitmap, backdrop: Backdrop): void => {
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) return;
  if (backdrop.light && backdrop.dark) {
    const tile = canvas.ownerDocument.createElement('canvas');
    tile.width = 2 * CHECKER_CELL;
    tile.height = 2 * CHECKER_CELL;
    const cells = tile.getContext('2d');
    if (cells) {
      cells.fillStyle = backdrop.light;
      cells.fillRect(0, 0, tile.width, tile.height);
      cells.fillStyle = backdrop.dark;
      cells.fillRect(0, 0, CHECKER_CELL, CHECKER_CELL);
      cells.fillRect(CHECKER_CELL, CHECKER_CELL, CHECKER_CELL, CHECKER_CELL);
      // The pattern takes the tile as it is now: drawn first.
      const pattern = context.createPattern(tile, 'repeat');
      if (pattern) {
        context.fillStyle = pattern;
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }
  context.drawImage(bitmap, 0, 0);
};
