/**
 * The language a tool speaks (D55): the host's to decide — the one embedding the tool knows its reader (the extension:
 * Settings → Language; a site: the page's language; a test: whichever it checks). It reaches the tool only through
 * `ToolHost.locale`: the language now and a notice when it changes. A host that hands none gets English. Two tools on
 * one page may speak two languages: each reads its own host's.
 *
 * The tool's root puts the language into the context of @workspace/i18n, so everything inside — the tool's own
 * components and the kit's (`@workspace/ui`) — reads its words with `useText(words)` and the language is never passed
 * from component to component:
 *
 *   const Base64Tool = (props: ToolProps) => (
 *     <ToolLanguage host={props.host}>
 *       <Base64Body {...props} />
 *     </ToolLanguage>
 *   );
 */
import { SOURCE_LOCALE } from '@workspace/i18n/languages';
import { InLocale } from '@workspace/i18n/react';
import { useCallback, useSyncExternalStore } from 'react';
import type { ToolHost } from './host';
import type { ReactNode } from 'react';

/** `ToolHost.locale`: the language the host wants the tool in, followed live. */
export interface ToolLocale {
  /** The language now: an implemented locale code (`en`, `ru`, `pt_BR`, …); any other code reads English. */
  get(): string;
  /** Calls `listener` after every change of the language. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

/** A language that never changes — a site's page in one language, a test. */
export const fixedLocale = (code: string): ToolLocale => ({ get: () => code, subscribe: () => () => undefined });

/** A language a host changes by hand (`set`) — a test of a change, a host with a language switch of its own. */
export const memoryLocale = (initial: string): ToolLocale & { set(code: string): void } => {
  let code = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => code,
    subscribe: listener => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set: next => {
      if (next === code) return;
      code = next;
      for (const listener of listeners) listener();
    },
  };
};

const noChange = (): (() => void) => () => undefined;

/** The language the host hands the tool, followed live; English when it hands none. */
export const useToolLocale = (host: ToolHost | undefined): string => {
  const locale = host?.locale;
  const subscribe = useCallback((listener: () => void) => locale?.subscribe(listener) ?? noChange(), [locale]);
  const get = useCallback(() => locale?.get() ?? SOURCE_LOCALE, [locale]);
  return useSyncExternalStore(subscribe, get, get);
};

/** A tool's root: everything inside reads its words in the host's language (`ToolHost.locale`; none: English). */
export const ToolLanguage = ({ host, children }: { host: ToolHost | undefined; children?: ReactNode }): ReactNode => (
  <InLocale locale={useToolLocale(host)}>{children}</InLocale>
);
