/**
 * «Reopen project» in an open project's page (project-tab-group §4.16; src/projects/projectReopen.ts): `reopenHere` —
 * the command, and the switcher's row of this project — works out what would open, asks first when it must (the
 * browser brought back tabs of other sites into the project's group; as many tabs as the section's «Ask before opening
 * this many tabs at once», fifteen by default) and opens the links through
 * task 2's opener; a second call while the first runs or asks does nothing. `reopenOther` — the switcher's other rows —
 * brings that project's page of this window forward, or opens one, and asks it to reopen. The page also carries out an
 * ask another page wrote for this tab and this project, when the project shows and whenever one is written.
 */
import { projectAsksBefore } from '@src/projects/projectSettings/settings';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProjectLinkOwner } from '@src/projects/projectLinks/placement';
import type { ProjectLink } from '@src/projects/projectLinks/store';
import type { ProjectReopen } from '@src/projects/projectReopen';

/** What Reopen asks before it opens the links. */
export type ProjectReopenQuestion =
  | { kind: 'restored'; links: readonly ProjectLink[]; unknown: number }
  | { kind: 'many'; links: readonly ProjectLink[] };

export interface ProjectReopenNow {
  /** Reopens the open project on its own page; absent: no Reopen here. */
  reopenHere?: () => void;
  /** Reopens another project from this page (the switcher); absent: not from here. */
  reopenOther?: (id: string) => void;
  question: ProjectReopenQuestion | null;
  answer(run: boolean): void;
}

export const useProjectReopen = (reopen: ProjectReopen | undefined, project: ProjectLinkOwner): ProjectReopenNow => {
  const [question, setQuestion] = useState<ProjectReopenQuestion | null>(null);
  const busy = useRef(false);
  const { id, name } = project;

  const reopenHere = useCallback(async (): Promise<void> => {
    if (!reopen || busy.current) return;
    busy.current = true;
    // While a question waits, its answer lets the next call in.
    let asking = false;
    const owner = { id, name };
    try {
      const plan = await reopen.plan(owner);
      // Everything is open already: the page is here, nothing is said.
      if (plan.links.length === 0) return;
      if (plan.unknownInGroup > 0) {
        asking = true;
        setQuestion({ kind: 'restored', links: plan.links, unknown: plan.unknownInGroup });
      } else if (projectAsksBefore(plan.links.length, plan.askAt)) {
        asking = true;
        setQuestion({ kind: 'many', links: plan.links });
      } else await reopen.open(owner, plan.links);
    } finally {
      if (!asking) busy.current = false;
    }
  }, [reopen, id, name]);

  const answer = useCallback(
    (run: boolean): void => {
      const asked = question;
      setQuestion(null);
      busy.current = false;
      if (run && asked && reopen) void reopen.open({ id, name }, asked.links);
    },
    [question, reopen, id, name],
  );

  // An ask another page wrote for this tab and this project: carried out once.
  useEffect(() => {
    if (!reopen) return;
    let live = true;
    const check = (): void =>
      void reopen.asked(id).then(taken => {
        if (live && taken) void reopenHere();
      });
    check();
    const undo = reopen.onAsk(check);
    return () => {
      live = false;
      undo();
    };
  }, [reopen, id, reopenHere]);

  return {
    ...(reopen && { reopenHere: () => void reopenHere() }),
    ...(reopen?.hand && { reopenOther: (other: string) => void reopen.hand?.(other) }),
    question,
    answer,
  };
};
