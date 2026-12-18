/**
 * A project's mark on the page (./ProjectMark.tsx, ./useProjectMarks.ts): the square is the mark's file, hidden from
 * assistive technology next to the name; on the bar it opens «Project mark» — nine colours named in words, the letter
 * folded or refused, «Reset to default», another project with the same mark named — every action kept at once through
 * the seam; where the edition does not offer the choice, and for a demo project, the square is no button.
 */
import { DemoNotice } from './DemoNotice';
import { ProjectMarkButton, ProjectMarkChip } from './ProjectMark';
import { SidePanels } from './SidePanels';
import { useProjectMarks } from './useProjectMarks';
import { ProjectsPage } from '../sections/ProjectsPage';
import { chosenBackend } from '@src/projects/behaviors';
import { fakeCompanion } from '@src/projects/companion/fakeLink';
import { createConnection } from '@src/projects/connection';
import { demoBackend } from '@src/projects/demo/backend';
import { memoryLayout } from '@src/projects/layoutMemory';
import { memoryProjectMarks } from '@src/projects/projectMarks';
import { projectSaver } from '@src/projects/projectSaver';
import { onlyScratches } from '@src/projects/scratch/factory';
import { recordingSaver } from '@src/projects/scratch/fakeSaver';
import { memoryScratches } from '@src/projects/scratch/storage';
import { PRELOAD_LIMIT, preloadPage } from '@src/test/preload';
import { settle } from '@src/test/settle';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ProjectBackend } from '@src/projects/backend';
import type { ProjectsBehaviors } from '@src/projects/behaviors';
import type { ProjectMarks } from '@src/projects/projectMarks';
import type { ReactElement } from 'react';

beforeAll(() => preloadPage(), PRELOAD_LIMIT);

globalThis.ResizeObserver ??= class {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
};

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const REPO = { id: 'p_abcdefgh23', name: 'repo' };

/** The bar's button over a store of chosen marks, as the section puts them together. */
const Harness = ({
  marks,
  others = [],
}: {
  marks: ProjectMarks;
  others?: ReadonlyArray<{ id: string; name: string }>;
}): ReactElement => {
  const now = useProjectMarks(marks, [REPO, ...others]);
  return (
    <ProjectMarkButton
      mark={now.of(REPO)}
      chosen={now.chosen(REPO.id)}
      sameAs={now.sameAs(REPO)}
      onChoose={next => void marks.set(REPO.id, next)}
    />
  );
};

const openEditor = async (marks = memoryProjectMarks(), others: ReadonlyArray<{ id: string; name: string }> = []) => {
  render(<Harness marks={marks} others={others} />);
  fireEvent.click(screen.getByRole('button', { name: /^Project mark: / }));
  const editor = await settle(() => screen.getByRole('dialog', { name: 'Project mark' }));
  return { marks, editor, field: within(editor).getByRole('textbox', { name: 'Letter' }) as HTMLInputElement };
};

describe('a project’s mark on the page', () => {
  it('the chip is the mark’s file, hidden from assistive technology next to the name', () => {
    render(
      <p>
        <ProjectMarkChip mark={{ colour: 'yellow', letter: 'Ж' }} size="row" />
        repo
      </p>,
    );
    const chip = document.querySelector('img')!;
    expect(chip.getAttribute('src')).toBe('/project-marks/yellow/0416.svg');
    expect(chip.getAttribute('alt')).toBe('');
    expect(chip.getAttribute('aria-hidden')).toBe('true');
    expect(chip.className).toBe('kit-projects-project-mark');
    expect([chip.dataset.projectMarkColour, chip.dataset.projectMarkLetter, chip.dataset.size]).toEqual([
      'yellow',
      'Ж',
      'row',
    ]);
    // No size or style of its own: the stylesheet sizes it.
    expect(chip.getAttribute('width') ?? chip.getAttribute('height') ?? chip.getAttribute('style')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('repo')).toBeTruthy();
  });
});

describe('the mark’s popover on the bar', () => {
  it('the editor names nine colours in words and says the chosen one in text; choosing one keeps it at once', async () => {
    const { marks, editor } = await openEditor();
    expect(screen.getByRole('button', { name: 'Project mark: Blue, letter R' }).getAttribute('title')).toBe(
      'Project mark: Blue, letter R',
    );
    const colours = within(editor).getAllByRole('radio');
    expect(colours.map(c => c.getAttribute('aria-label'))).toEqual([
      'Grey',
      'Blue',
      'Red',
      'Yellow',
      'Green',
      'Pink',
      'Purple',
      'Cyan',
      'Orange',
    ]);
    expect(colours.map(c => c.getAttribute('title'))).toEqual(colours.map(c => c.getAttribute('aria-label')));
    expect(within(editor).getByRole('radio', { checked: true }).getAttribute('aria-label')).toBe('Blue');
    const name = editor.querySelector('[data-project-mark-colour-name]')!;
    expect(name.textContent).toBe('Blue');
    // Each colour is its square without a letter.
    expect(colours[4]!.querySelector('img')?.getAttribute('src')).toBe('/project-marks/green/none.svg');
    fireEvent.click(within(editor).getByRole('radio', { name: 'Green' }));
    await settle(() => expect(name.textContent).toBe('Green'));
    expect(marks.kept.get(REPO.id)).toEqual({ colour: 'green' });
    expect(screen.getByRole('button', { name: 'Project mark: Green, letter R' })).toBeTruthy();
    // A second press on the colour shown takes nothing away.
    fireEvent.click(within(editor).getByRole('radio', { name: 'Green' }));
    expect(marks.kept.get(REPO.id)).toEqual({ colour: 'green' });
    expect(name.textContent).toBe('Green');
  });

  it('a letter typed is folded and kept; a character with no icon is refused in words and nothing is kept', async () => {
    const { marks, editor, field } = await openEditor();
    expect(field.value).toBe('R');
    expect(field.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe(
      'The first letter of the project’s name unless you choose another.',
    );
    fireEvent.change(field, { target: { value: 'é' } });
    await settle(() => expect(marks.kept.get(REPO.id)).toEqual({ letter: 'E' }));
    expect(field.value).toBe('E');
    fireEvent.change(field, { target: { value: '日' } });
    await settle(() =>
      expect(within(editor).getByRole('status').textContent).toBe('Use a Latin or Cyrillic letter, or a digit.'),
    );
    expect(marks.kept.get(REPO.id)).toEqual({ letter: 'E' });
    fireEvent.change(field, { target: { value: '🚀' } });
    expect(marks.kept.get(REPO.id)).toEqual({ letter: 'E' });
    // Leaving the field: the mark's letter again; the refusal stays where it is (nothing under the pointer moves).
    fireEvent.blur(field);
    expect(field.value).toBe('E');
    expect(within(editor).getByRole('status')).toBeTruthy();
    // The next letter taken: the refusal goes.
    fireEvent.change(field, { target: { value: 'ж' } });
    await settle(() => expect(marks.kept.get(REPO.id)).toEqual({ letter: 'Ж' }));
    expect(within(editor).queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Project mark: Blue, letter Ж' })).toBeTruthy();
    // A refusal, then «Reset to default»: the choice and the refusal go.
    fireEvent.change(field, { target: { value: '🚀' } });
    fireEvent.blur(field);
    fireEvent.click(within(editor).getByRole('button', { name: 'Reset to default' }));
    await settle(() => expect(marks.kept.has(REPO.id)).toBe(false));
    expect(within(editor).queryByRole('status')).toBeNull();
  });

  it('an emptied letter goes back to the name’s', async () => {
    const marks = memoryProjectMarks([[REPO.id, { colour: 'cyan', letter: 'Q' }]]);
    const { field } = await openEditor(marks);
    await settle(() => expect(field.value).toBe('Q'));
    fireEvent.change(field, { target: { value: '' } });
    await settle(() => expect(marks.kept.get(REPO.id)).toEqual({ colour: 'cyan' }));
    expect(field.value).toBe('');
    fireEvent.blur(field);
    await settle(() => expect(field.value).toBe('R'));
    expect(screen.getByRole('button', { name: 'Project mark: Cyan, letter R' })).toBeTruthy();
  });

  it('«Reset to default» removes the choice and is disabled when nothing is chosen', async () => {
    const { marks, editor } = await openEditor();
    const reset = within(editor).getByRole('button', { name: 'Reset to default' }) as HTMLButtonElement;
    expect(reset.disabled).toBe(true);
    fireEvent.click(within(editor).getByRole('radio', { name: 'Orange' }));
    await settle(() => expect(reset.disabled).toBe(false));
    fireEvent.click(reset);
    await settle(() => expect(reset.disabled).toBe(true));
    expect(marks.kept.has(REPO.id)).toBe(false);
    expect(within(editor).getByRole('radio', { checked: true }).getAttribute('aria-label')).toBe('Blue');
  });

  it('another project with the same mark is named; none — no line', async () => {
    // `rollout` is red by its id; chosen blue, it has repo's mark: blue, R.
    const marks = memoryProjectMarks([['p_hostile001', { colour: 'blue' }]]);
    const others = [
      { id: 'p_hostile001', name: 'rollout' },
      { id: 'p_demo0tides', name: 'tides' },
    ];
    const { editor } = await openEditor(marks, others);
    await settle(() => expect(within(editor).getByRole('note').textContent).toBe('Same mark as rollout.'));
    fireEvent.click(within(editor).getByRole('radio', { name: 'Purple' }));
    await settle(() => expect(within(editor).queryByRole('note')).toBeNull());
  });
});

describe('the square on the project’s bar', () => {
  /** The section over the scripted companion (its projects are no demo's), or over the demo alone. */
  const page = (options: { demo?: boolean; projectMarkChoice?: boolean; marks?: ProjectMarks } = {}) => {
    const fake = fakeCompanion({ hostile: true });
    const demo = demoBackend({ wait: () => Promise.resolve() });
    const backend: ProjectBackend = options.demo
      ? demo
      : chosenBackend(
          createConnection({
            permission: {
              contains: () => Promise.resolve(true),
              request: () => Promise.resolve(true),
              usable: () => true,
              onAdded: () => () => undefined,
              onRemoved: () => () => undefined,
            },
            openLink: fake.openLink,
            extension: '1',
            reload: vi.fn(),
          }),
          demo,
        );
    const behaviors: ProjectsBehaviors = {
      backend: Object.assign(() => backend, { id: 'test' }),
      notice: DemoNotice,
      autosaveDelayMs: 20,
      layout: SidePanels,
      layoutMemory: memoryLayout(),
      scratches: onlyScratches(memoryScratches()),
      scratchSaver: recordingSaver(),
      fileSaver: projectSaver,
      projectMarks: options.marks ?? memoryProjectMarks(),
    };
    const project = options.demo ? 'p_demo0ledgr' : REPO.id;
    render(
      <ProjectsPage
        route={{ section: 'projects', project }}
        behaviors={behaviors}
        {...(options.projectMarkChoice !== undefined && { projectMarkChoice: options.projectMarkChoice })}
      />,
    );
    return settle(() => document.querySelector<HTMLElement>('.kit-projects-bar') ?? fail('no bar'));
  };

  it('where the edition does not offer the choice the chip is no button, and a kept choice is still shown', async () => {
    const marks = memoryProjectMarks([[REPO.id, { colour: 'green' }]]);
    let bar = await page({ marks, projectMarkChoice: false });
    const chip = await settle(() => bar.querySelector('img[data-project-mark-colour="green"]') ?? fail('no chip'));
    expect(chip.getAttribute('src')).toBe('/project-marks/green/0052.svg');
    expect(bar.querySelector('[data-project-mark]')).toBeNull();
    cleanup();
    // The same project where the edition offers it: the button, the same mark.
    bar = await page({ marks, projectMarkChoice: true });
    const button = await settle(() => bar.querySelector('button[data-project-mark]') ?? fail('no button'));
    expect(button.querySelector('img')?.getAttribute('src')).toBe('/project-marks/green/0052.svg');
  });

  it('an example project’s mark is chosen and kept like any project’s (demo-projects)', async () => {
    const marks = memoryProjectMarks();
    const bar = await page({ demo: true, marks });
    const button = await settle(() => bar.querySelector<HTMLElement>('button[data-project-mark]') ?? fail('no button'));
    expect(button.querySelector('img')?.getAttribute('src')).toBe('/project-marks/red/004c.svg');
    fireEvent.click(button);
    const editor = await settle(() => screen.getByRole('dialog', { name: 'Project mark' }));
    fireEvent.click(within(editor).getByRole('radio', { name: 'Green' }));
    await settle(async () => expect((await marks.get('p_demo0ledgr'))?.colour).toBe('green'));
  });
});

const fail = (why: string): never => {
  throw new Error(why);
};
