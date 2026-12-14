/**
 * A project's mark on the page (src/projects/projectMark.ts): the square of its colour with its letter — the same file
 * of the package the project's tabs take as their icon, so the page and the tab strip never differ — next to the
 * project's name on its bar, in the switcher's rows and in the list. The square is decorative: the name beside it says
 * whose it is.
 */
import { projectMarkIconPath } from '@src/projects/projectMark';
import type { ProjectMark } from '@src/projects/projectMark';
import type { ReactElement } from 'react';

/** The mark's square: its icon's file, hidden from assistive technology (the project's name stands next to it). */
export const ProjectMarkChip = ({ mark, size }: { mark: ProjectMark; size: 'row' | 'bar' }): ReactElement => (
  <img
    className="kit-projects-project-mark"
    src={projectMarkIconPath(mark)}
    alt=""
    aria-hidden="true"
    data-project-mark-colour={mark.colour}
    data-project-mark-letter={mark.letter}
    data-size={size}
  />
);
