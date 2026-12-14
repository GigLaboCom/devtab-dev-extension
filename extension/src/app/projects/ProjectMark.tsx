/**
 * A project's mark on the page (src/projects/projectMark.ts): the square of its colour with its letter — the same file
 * of the package the project's tabs take as their icon, so the page and the tab strip never differ — next to the
 * project's name on its bar, in the switcher's rows and in the list. The square is decorative: the name beside it says
 * whose it is.
 *
 * On the bar the square is a button (`ProjectMarkButton`) where the person may choose the mark: its popover
 * «Project mark» (`ProjectMarkEditor`) offers the nine colours, each named in words, the letter, and «Reset to
 * default». Every action is one write (seam `ProjectMarks`, as a setting is): the popover shows the mark as the seam
 * gives it back, with no copy of its own. Escape or a press outside closes it and gives the focus back to the square.
 */
import { TEXT } from './text';
import { PROJECT_MARK_COLOURS, projectMarkIconPath, projectMarkLetter } from '@src/projects/projectMark';
import { Button } from '@workspace/ui/button';
import { Input } from '@workspace/ui/input';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@workspace/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ChosenProjectMark, ProjectMark, ProjectMarkColour } from '@src/projects/projectMark';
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

const isColour = (value: string): value is ProjectMarkColour =>
  (PROJECT_MARK_COLOURS as readonly string[]).includes(value);

/** The mark in words: «Blue, letter A», «Blue, no letter». */
const markWords = (mark: ProjectMark): string => {
  const colour = TEXT.projectMark.colours[mark.colour];
  return mark.letter ? TEXT.projectMark.described(colour, mark.letter) : TEXT.projectMark.describedNoLetter(colour);
};

export interface ProjectMarkEditorProps {
  /** The project's mark now, as the seam gives it. */
  mark: ProjectMark;
  /** What the person chose; null: nothing. */
  chosen: ChosenProjectMark | null;
  /** The names of the other projects with the same mark. */
  sameAs: readonly string[];
  /** Keeps a choice; `{}`: none. */
  onChoose(next: ChosenProjectMark): void;
}

/** The popover's content: the colours, the letter, the same mark elsewhere, «Reset to default». */
export const ProjectMarkEditor = ({ mark, chosen, sameAs, onChoose }: ProjectMarkEditorProps): ReactElement => {
  const T = TEXT.projectMark;
  const id = useId();
  const field = useRef<HTMLInputElement | null>(null);
  // What the letter's field shows while the person types in it; null: the mark's letter.
  const [typed, setTyped] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  // A letter taken stays selected: the next one typed takes its place.
  useLayoutEffect(() => {
    if (typed && !refused && document.activeElement === field.current) field.current?.select();
  }, [typed, refused]);
  const letterOf = (value: string): void => {
    if (value.trim() === '') {
      // Emptied: the letter follows the project's name again.
      setTyped('');
      setRefused(false);
      if (chosen?.letter !== undefined) onChoose(chosen.colour === undefined ? {} : { colour: chosen.colour });
      return;
    }
    const letter = projectMarkLetter(value);
    setTyped(letter || value);
    setRefused(!letter);
    if (letter && chosen?.letter !== letter) onChoose({ ...chosen, letter });
  };
  return (
    <>
      <PopoverHeader>
        <PopoverTitle>{T.title}</PopoverTitle>
      </PopoverHeader>
      <div data-project-mark-field="colour">
        <span id={`${id}-colour`} data-project-mark-label="">
          {T.colour}
        </span>
        <div data-project-mark-row="">
          <ToggleGroup
            type="single"
            className="kit-projects-project-mark-colours"
            aria-labelledby={`${id}-colour`}
            value={mark.colour}
            onValueChange={(value: string) => {
              // A second press on the colour shown takes nothing away: a mark always has a colour.
              if (isColour(value) && value !== chosen?.colour) onChoose({ ...chosen, colour: value });
            }}>
            {PROJECT_MARK_COLOURS.map(colour => (
              <ToggleGroupItem
                key={colour}
                value={colour}
                // Narrow enough for the nine in one row; the one chosen ringed in the page's colour, not its own.
                className="kit-projects-project-mark-colour px-1 data-on:ring-2 data-on:ring-foreground"
                aria-label={T.colours[colour]}
                title={T.colours[colour]}>
                <ProjectMarkChip mark={{ colour, letter: '' }} size="row" />
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span data-project-mark-colour-name="">{T.colours[mark.colour]}</span>
        </div>
      </div>
      <div data-project-mark-field="letter">
        <label htmlFor={`${id}-letter`} data-project-mark-label="">
          {T.letter}
        </label>
        <Input
          ref={field}
          id={`${id}-letter`}
          className="w-12 text-center"
          type="text"
          maxLength={8}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${id}-hint`}
          value={typed ?? mark.letter}
          onFocus={event => event.currentTarget.select()}
          onChange={event => letterOf(event.currentTarget.value)}
          // Leaving the field shows the mark's letter again. A refusal stays until the next letter or «Reset to
          // default»: a line that went on leaving would move what the press that left it was meant for.
          onBlur={() => setTyped(null)}
        />
        <p id={`${id}-hint`} data-project-mark-note="hint">
          {T.letterHint}
        </p>
        {refused && (
          <p role="status" data-project-mark-note="refused">
            {T.letterRefused}
          </p>
        )}
      </div>
      {sameAs.length > 0 && (
        <p role="note" data-project-mark-note="same">
          {T.sameAs(sameAs)}
        </p>
      )}
      <div data-project-mark-row="">
        <Button
          variant="ghost"
          size="sm"
          disabled={chosen === null}
          onClick={() => {
            setRefused(false);
            onChoose({});
          }}>
          {T.reset}
        </Button>
      </div>
    </>
  );
};

/** The square on the project's bar as the button of the mark's popover. */
export const ProjectMarkButton = (props: ProjectMarkEditorProps): ReactElement => {
  const [open, setOpen] = useState(false);
  const label = TEXT.projectMark.button(markWords(props.mark));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="kit-projects-project-mark-button"
          aria-haspopup="dialog"
          data-project-mark=""
          aria-label={label}
          title={label}>
          <ProjectMarkChip mark={props.mark} size="bar" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="kit-projects-project-mark-editor w-96"
        aria-label={TEXT.projectMark.title}>
        <ProjectMarkEditor {...props} />
      </PopoverContent>
    </Popover>
  );
};
