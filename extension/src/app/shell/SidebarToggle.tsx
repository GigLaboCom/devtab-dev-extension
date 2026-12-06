/**
 * The sidebar's own button, at its top beside the brand: it collapses the sidebar to a narrow strip of the sections'
 * icons and expands it again. The same choice as Settings → Appearance → Layout and the command «Toggle sidebar» (⌘\ /
 * Ctrl+\ until the person changes it), kept in the shell's settings (src/shell/settings.ts) and followed by every open
 * page. gpui-kit's `Button.xsmall().ghost()`, as the groups' disclosure; its tooltip says the key, as the sidebar's
 * links do.
 *
 * Collapsing hides what the keyboard may be on (a tool under Tools, a group's button, on a narrow page the whole list):
 * the focus then comes here instead of being lost on the page.
 */
import { SHELL_TEXT } from './text';
import { ariaKeys, keyLabel } from '@src/shared/keyLabels';
import { PanelLeftCloseIcon, PanelLeftOpenIcon } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import type { KeyChord } from '@src/shared/keys';
import type { ReactElement } from 'react';

export interface SidebarToggleProps {
  collapsed: boolean;
  onToggle: () => void;
  /** The id of the sidebar it collapses (`aria-controls`). */
  controls: string;
  /** The key of «Toggle sidebar» now, if it has one. */
  chord?: KeyChord;
  mac?: boolean;
}

export const SidebarToggle = ({
  collapsed,
  onToggle,
  controls,
  chord,
  mac = false,
}: SidebarToggleProps): ReactElement => {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!collapsed) return;
    const active = document.activeElement;
    const sidebar = document.getElementById(controls);
    // Drawn no more (no box): the keyboard was on a part the strip leaves out.
    if (active instanceof HTMLElement && active !== button.current && sidebar?.contains(active)) {
      if (active.getClientRects().length === 0) button.current?.focus();
    }
  }, [collapsed, controls]);
  const label = collapsed ? SHELL_TEXT.sidebar.expand : SHELL_TEXT.sidebar.collapse;
  const Icon = collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon;
  return (
    <button
      ref={button}
      type="button"
      className="kit-sidebar-toggle"
      aria-label={label}
      aria-expanded={!collapsed}
      aria-controls={controls}
      title={chord ? SHELL_TEXT.withKey(label, keyLabel(chord, mac)) : label}
      aria-keyshortcuts={chord ? ariaKeys(chord, mac) : undefined}
      onClick={onToggle}>
      <Icon aria-hidden="true" />
    </button>
  );
};
