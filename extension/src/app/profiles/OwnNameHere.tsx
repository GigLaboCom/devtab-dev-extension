/**
 * How this browser is called, in one line beside the companion's version (Projects): «This browser: Firefox · Work» and
 * «Rename», which puts the same field as in Settings (./OwnNameField.tsx) in its place until the name is kept or the
 * typing is taken back. Shown once the companion has a profile for this browser.
 */
import { OwnNameField } from './OwnNameField';
import { PROFILES_TEXT } from './text';
import { useOwnName } from './useOwnName';
import { Button } from '@workspace/ui/button';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionStatus } from '@src/projects/backend';
import type { OwnBrowser } from '@src/projects/ownBrowser';
import type { ReactElement } from 'react';

const T = PROFILES_TEXT.own;

export const OwnNameHere = ({
  own,
  status,
  limit,
}: {
  own: OwnBrowser;
  status: ConnectionStatus;
  limit?: number | undefined;
}): ReactElement | null => {
  const name = useOwnName(own, status, null, limit);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  /** Closed from the keyboard: the focus goes back to where it came from. */
  const back = useRef(false);
  useEffect(() => {
    if (open || !back.current) return;
    back.current = false;
    button.current?.focus();
  }, [open]);
  if (name.title === null) return null;
  if (open)
    return (
      <OwnNameField
        name={name}
        onDone={by => {
          back.current = by === 'keyboard';
          setOpen(false);
        }}
      />
    );
  return (
    <span className="kit-profile-here" data-own-here="">
      <span className="kit-profile-here-name">{T.here(name.title)}</span>
      <Button ref={button} size="xs" variant="ghost" aria-label={T.renameLabel} onClick={() => setOpen(true)}>
        {T.rename}
      </Button>
    </span>
  );
};
