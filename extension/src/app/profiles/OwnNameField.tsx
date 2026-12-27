/**
 * This browser's name and the field that changes it (./useOwnName.ts): one component for the question of a new browser
 * (./ProfileChoice.tsx), Settings → Projects & Companion → Browser profile and the companion's line in Projects
 * (./OwnNameHere.tsx), so that the name is the same thing in all of them. Under the label it says how the browser is
 * called, or is going to be, with what is typed: «This browser will be called “Firefox · Work”.»
 *
 * Enter, or leaving the field, keeps what is typed; Escape takes it back.
 */
import { PROFILES_TEXT } from './text';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { useId } from 'react';
import type { OwnName } from './useOwnName';
import type { FormEvent, ReactElement, ReactNode } from 'react';

const T = PROFILES_TEXT.own;

export interface OwnNameFieldProps {
  name: OwnName;
  /** What a place adds under the name. */
  children?: ReactNode;
  /** Opened to rename: the field takes the focus with its text chosen, and this is told when it is done with. */
  onDone?: (by: 'keyboard' | 'leaving') => void;
}

export const OwnNameField = ({ name, children, onDone }: OwnNameFieldProps): ReactElement => {
  const id = useId();
  const keep = (by: 'keyboard' | 'leaving'): void => {
    void name.keep().then(kept => kept && onDone?.(by));
  };
  return (
    <div className="kit-profile-own" data-own-name="">
      <div className="kit-profile-own-text">
        <Label htmlFor={`${id}-name`} className="kit-profile-own-label">
          {T.name}
        </Label>
        <span id={`${id}-title`} className="kit-profile-hint" data-own-title="">
          {name.title !== null && !name.wrong && (name.toBeGiven ? T.willBe(name.title) : T.is(name.title))}
        </span>
        {children}
        {name.problem !== null && (
          <span className="kit-profile-problem" role="alert">
            {name.problem}
          </span>
        )}
      </div>
      <form
        className="kit-profile-own-field"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          keep('keyboard');
        }}>
        <Input
          id={`${id}-name`}
          aria-describedby={`${id}-title`}
          aria-invalid={name.wrong}
          autoComplete="off"
          spellCheck={false}
          disabled={!name.ready}
          // «Rename» was pressed for this field alone.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={onDone !== undefined}
          value={name.value}
          onFocus={event => onDone && event.currentTarget.select()}
          onChange={event => name.type(event.currentTarget.value)}
          onBlur={() => keep('leaving')}
          onKeyDown={event => {
            if (event.key !== 'Escape' || (!name.typing && !onDone)) return;
            event.preventDefault();
            name.undo();
            onDone?.('keyboard');
          }}
        />
      </form>
    </div>
  );
};
