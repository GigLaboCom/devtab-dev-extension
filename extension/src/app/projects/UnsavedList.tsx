/**
 * The edits that could not be saved before their files were left (src/projects/unsaved.ts), above the section: each
 * opens its file — where the edit is put back —, is copied to a scratch, or is dropped. Nothing while there are none.
 */
import { TEXT, printable, scratchRefusal } from './text';
import { languageOfFile } from '@src/compare/languages';
import { Button } from '@workspace/ui/button';
import { useState, useSyncExternalStore } from 'react';
import type { ScratchStore } from '@src/projects/scratch/store';
import type { KeptEdit, UnsavedEdits } from '@src/projects/unsaved';
import type { ReactElement } from 'react';

export interface UnsavedListProps {
  unsaved: UnsavedEdits;
  /** Whether the edit's address opens it now (its project is listed). */
  opens(edit: KeptEdit): boolean;
  /** Where «Copy to a scratch» writes; absent: not offered. */
  scratchStore?: ScratchStore;
}

/** The companion takes the file for a secret: its text is put nowhere else by the page. */
const secret = (edit: KeptEdit): boolean =>
  edit.state.kind === 'refused' && 'code' in edit.state.error && edit.state.error.code === 'secret-file';

export const UnsavedList = ({ unsaved, opens, scratchStore }: UnsavedListProps): ReactElement | null => {
  const kept = useSyncExternalStore(unsaved.subscribe, unsaved.list);
  const [problem, setProblem] = useState<string | null>(null);
  if (!kept.length) return null;
  const copy = async (edit: KeptEdit, store: ScratchStore): Promise<void> => {
    const made = await store.create(languageOfFile(edit.name) ?? 'text');
    if (!made.ok) return setProblem(scratchRefusal(made.refused));
    const written = await store.write(made.value.id, edit.text);
    if (!written.ok) {
      await store.remove(made.value.id);
      return setProblem(scratchRefusal(written.refused));
    }
    await store.rename(made.value.id, edit.name);
    setProblem(null);
    unsaved.take(edit.key);
  };
  return (
    <div className="kit-projects-unsaved" data-unsaved={kept.length}>
      {kept.map(edit => (
        <div key={edit.key} className="kit-projects-unsaved-edit" role="status" data-unsaved-edit={edit.key}>
          {opens(edit) ? (
            <a href={edit.hash}>{TEXT.refusedState(printable(edit.label))}</a>
          ) : (
            <span>{TEXT.refusedState(printable(edit.label))}</span>
          )}
          {scratchStore && !edit.key.startsWith('scratch:') && !secret(edit) && (
            <Button size="sm" variant="outline" onClick={() => void copy(edit, scratchStore)}>
              {TEXT.openFiles.copyToScratch}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => unsaved.take(edit.key)}>
            {TEXT.rollbackRun}
          </Button>
        </div>
      ))}
      {problem && (
        <p className="kit-projects-note" data-tone="error" role="status">
          {problem}
        </p>
      )}
    </div>
  );
};
