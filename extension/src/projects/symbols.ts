/**
 * The companion's symbol methods (`symbols.find`, `symbols.outline`; decision D64, «by name») as seam
 * `NavigationSource` asks them (`SymbolQueries`, ./navigation.ts): over a project backend, only while it lists both in
 * `welcome.methods` — an older companion, or none, offers no jump. `symbols.find` is asked for the exact name (`exact`
 * left out: the contract's default; the companion keeps only the declarations named so). A call goes as it is, with the request's
 * signal: an aborted request sends the companion `cancel` (the client's), and its refusal comes back as the
 * `CompanionError` it is (the source turns it into «no data»).
 */
import type { ProjectBackend } from './backend';
import type { SymbolQueries } from './navigation';
import type { Method } from './types';

/** What a backend must list for navigation by name. */
export const SYMBOL_METHODS: readonly Method[] = ['symbols.find', 'symbols.outline'];

export const offersSymbols = (methods: readonly string[]): boolean =>
  SYMBOL_METHODS.every(method => methods.includes(method));

/** The backend's symbol methods, or nothing when it does not list them (now: a later welcome may). */
export const backendSymbols = (backend: ProjectBackend): SymbolQueries | undefined =>
  offersSymbols(backend.capabilities().methods)
    ? {
        find: ({ project, name }, signal) => backend.call('symbols.find', { project, name }, signal ? { signal } : {}),
        outline: (file, signal) => backend.call('symbols.outline', file, signal ? { signal } : {}),
      }
    : undefined;
