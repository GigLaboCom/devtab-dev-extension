/**
 * The line in a project's «Links» that says how to keep a tab that is open (project-add-open-tab §4.3): with `activeTab`
 * held, press the DevTab.Dev button on that tab and choose «Save this tab to {project}»; without it, the toolbar menu
 * can save one, and a link to the switch in Settings (`#/settings/projects/project-open-tab-save` — the page scrolls to
 * it and marks it). It asks Chrome for nothing: the request is the switch's, in one place. It follows the permission
 * while it is shown. Whether it is held: a small hook here over `contains`, `onAdded`, `onRemoved` — not
 * `useHeldPermissions` of ../useStart.ts, whose module brings the start page's storage into the section's chunk.
 */
import { TEXT, printable } from './text';
import { PROJECT_OPEN_TAB_PERMISSION } from '@src/projects/projectOpenTab/permission';
import { useEffect, useState } from 'react';
import type { PermissionsApi } from '../useStart';
import type { ReactElement } from 'react';

const WANTED = { permissions: [PROJECT_OPEN_TAB_PERMISSION.name] };
/** The switch of saving tabs: Settings → Projects & Companion → Open tabs. */
const SWITCH = '#/settings/projects/project-open-tab-save';

/** Whether `activeTab` is held, followed; null until Chrome answered (or without a `chrome.permissions`). */
const useSaving = (permissions: PermissionsApi | undefined): boolean | null => {
  const [held, setHeld] = useState<boolean | null>(null);
  useEffect(() => {
    if (!permissions) return undefined;
    let live = true;
    const refresh = (): void =>
      void permissions.contains(WANTED).then(
        next => live && setHeld(next),
        () => live && setHeld(false),
      );
    refresh();
    permissions.onAdded.addListener(refresh);
    permissions.onRemoved.addListener(refresh);
    return () => {
      live = false;
      permissions.onAdded.removeListener(refresh);
      permissions.onRemoved.removeListener(refresh);
    };
  }, [permissions]);
  return held;
};

/** The line in a project's Links that says how to keep a tab that is open (project-add-open-tab §4.3). */
export const ProjectOpenTabHint = (props: {
  /** The project's name, as the companion gives it. */
  project: string;
  /** chrome.permissions where there is one; absent (tests, a host without it) — no line. */
  permissions?: PermissionsApi;
}): ReactElement | null => {
  const T = TEXT.projectOpenTab;
  const saving = useSaving(props.permissions);
  if (saving === null) return null;
  return saving ? (
    <p className="kit-projects-part-hint" data-project-open-tab="on">
      {T.hintOn(printable(props.project))}
    </p>
  ) : (
    <p className="kit-projects-part-hint" data-project-open-tab="off">
      {T.hintOff} <a href={SWITCH}>{T.hintOffLink}</a>
    </p>
  );
};

/** chrome.permissions of the page, where there is one: what the Links give the line. */
export const projectOpenTabPermissions = (): PermissionsApi | undefined =>
  typeof chrome !== 'undefined' && chrome.permissions ? (chrome.permissions as unknown as PermissionsApi) : undefined;
