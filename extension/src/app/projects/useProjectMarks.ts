/**
 * The marks of many projects for the section's rows (src/projects/projectMark.ts): each project's own, with what the
 * person chose (seam `ProjectMarks`) — read at once for the projects given, then followed on every page. Until the
 * choices are read, a row shows the project's own mark: it is known at once. `sameAs` names the projects given whose
 * mark is exactly another's (the mark's editor says so; nothing changes by itself).
 */
import { projectMarkOf } from '@src/projects/projectMark';
import { useEffect, useMemo, useState } from 'react';
import type { ChosenProjectMark, ProjectMark } from '@src/projects/projectMark';
import type { ProjectMarks } from '@src/projects/projectMarks';

interface Named {
  readonly id: string;
  readonly name: string;
}

export interface ProjectMarksNow {
  /** The project's mark now. */
  of(project: Named): ProjectMark;
  /** What the person chose for it; null: nothing (or not read yet). */
  chosen(id: string): ChosenProjectMark | null;
  /** The names of the other projects given whose mark is the same, colour and letter. */
  sameAs(project: Named): string[];
}

export const useProjectMarks = (marks: ProjectMarks | undefined, projects: readonly Named[]): ProjectMarksNow => {
  const [chosen, setChosen] = useState<ReadonlyMap<string, ChosenProjectMark>>(() => new Map());
  // The projects by their ids: the same list in another array reads nothing again.
  const ids = projects.map(p => p.id).join('\n');
  useEffect(() => {
    if (!marks) return;
    let live = true;
    const heard = new Set<string>();
    const put = (known: ReadonlyMap<string, ChosenProjectMark>, id: string, next: ChosenProjectMark | null) => {
      const out = new Map(known);
      if (next) out.set(id, next);
      else out.delete(id);
      return out;
    };
    const undo = marks.watch((id, next) => {
      heard.add(id);
      if (live) setChosen(known => put(known, id, next));
    });
    const wanted = ids ? ids.split('\n') : [];
    void marks.getMany(wanted).then(found => {
      if (!live) return;
      // A change heard meanwhile is newer than this reading.
      setChosen(known =>
        wanted.reduce((out, id) => (heard.has(id) ? out : put(out, id, found.get(id) ?? null)), known),
      );
    });
    return () => {
      live = false;
      undo();
    };
  }, [marks, ids]);
  return useMemo(() => {
    const of = (project: Named): ProjectMark => projectMarkOf(project, chosen.get(project.id));
    return {
      of,
      chosen: id => chosen.get(id) ?? null,
      sameAs(project) {
        const mine = of(project);
        return projects
          .filter(other => other.id !== project.id)
          .filter(other => {
            const theirs = of(other);
            return theirs.colour === mine.colour && theirs.letter === mine.letter;
          })
          .map(other => other.name);
      },
    };
  }, [chosen, projects]);
};
