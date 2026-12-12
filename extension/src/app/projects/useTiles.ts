/**
 * The tiles of a project's bottom panel in React (src/projects/tiles.ts): read from the memory's copy in the first
 * render, then from the memory itself unless the person changed something meanwhile; each change the person makes is
 * remembered for the project (a border's drag once it ends). A project with no tiles of its own shows one tile with the
 * panel's remembered view (`fallback`), and follows it until the person changes the tiles.
 *
 * What is stored is kept as it was read; the tiles drawn are it made safe for the views offered now (`views`): a view
 * offered later (the Git log once the companion says it has it) comes back into its tile.
 */
import { normalizeTiles, singleTile } from '@src/projects/tiles';
import { memoryTiles } from '@src/projects/tilesMemory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BottomView } from '@src/projects/layout';
import type { PanelTiles } from '@src/projects/tiles';
import type { TilesMemory } from '@src/projects/tilesMemory';

export interface Tiles {
  tiles: PanelTiles;
  /** A change of the tiles; `remember` false while a border is dragged. */
  change(next: (current: PanelTiles) => PanelTiles, remember?: boolean): void;
}

export const useTiles = (
  project: string,
  memory: TilesMemory | undefined,
  views: readonly BottomView[],
  fallback: BottomView,
): Tiles => {
  const [own] = useState(() => memory ?? memoryTiles());
  const [stored, setStored] = useState<unknown>(() => own.initial(project));
  const touched = useRef(false);

  useEffect(() => {
    let live = true;
    void own.load(project).then(found => {
      if (live && found && !touched.current) setStored(found);
    });
    return () => {
      live = false;
    };
  }, [own, project]);

  const key = views.join(' ');
  const tiles = useMemo(
    () =>
      stored ? normalizeTiles(stored, views, fallback) : singleTile(views.includes(fallback) ? fallback : views[0]!),
    // `views` by its content: a new array of the same views changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stored, key, fallback],
  );
  const shown = useRef(tiles);
  shown.current = tiles;

  const change = useCallback(
    (next: (current: PanelTiles) => PanelTiles, remember = true) => {
      const value = next(shown.current);
      if (value === shown.current) return;
      touched.current = true;
      shown.current = value;
      setStored(value);
      if (remember) own.save(project, value);
    },
    [own, project],
  );

  return { tiles, change };
};
