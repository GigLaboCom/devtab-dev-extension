/**
 * Where the kit's floating layers go — the Select list, Popover, Tooltip, Dropdown Menu, Dialog and the context menu: by
 * default at the end of <body>, as Radix puts them. A host that embeds tools into a page of its own (the product site,
 * where a tool lives inside the page's text) hands an element inside the tool's frame instead, so that the layers wear
 * the frame's theme and its scoped styles. The host decides (D14); a tool never names a container itself.
 *
 *   <PortalContainer container={layers}>…tool…</PortalContainer>
 */
import { createContext, useContext } from 'react';
import type { ReactElement, ReactNode } from 'react';

const PortalContainerContext = createContext<HTMLElement | null>(null);

/** Everything inside puts its floating layers into `container` (null: the end of <body>). */
export const PortalContainer = ({
  container,
  children,
}: {
  container: HTMLElement | null;
  children?: ReactNode;
}): ReactElement => <PortalContainerContext.Provider value={container}>{children}</PortalContainerContext.Provider>;

/** The container the nearest `PortalContainer` names; undefined (Radix's default, <body>) without one. */
export const usePortalContainer = (): HTMLElement | undefined => useContext(PortalContainerContext) ?? undefined;
