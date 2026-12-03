/**
 * The companion's completion methods (`completion.names`, `completion.paths`; decision D66, level 2) as seam
 * `CompletionSource` asks them (`ProjectCompletions`, src/editorSettings/completionSource.ts): over a project backend,
 * only while it lists both in `welcome.methods` — an older companion, or none, has no level 2, and the editors complete
 * from the words of their texts alone. A call goes as it is, with the question's signal: an aborted question sends the
 * companion `cancel` (the client's), and its refusal comes back as the `CompanionError` it is.
 */
import type { ProjectBackend } from './backend';
import type { Method } from './types';
import type { ProjectCompletions } from '@src/editorSettings/completionSource';

/** What a backend must list for level 2. */
export const COMPLETION_METHODS: readonly Method[] = ['completion.names', 'completion.paths'];

export const offersCompletions = (methods: readonly string[]): boolean =>
  COMPLETION_METHODS.every(method => methods.includes(method));

/** The backend's completion methods, or nothing when it does not list them (now: a later welcome may). */
export const backendCompletions = (backend: ProjectBackend): ProjectCompletions | undefined =>
  offersCompletions(backend.capabilities().methods)
    ? {
        names: (params, signal) => backend.call('completion.names', params, signal ? { signal } : {}),
        paths: (params, signal) => backend.call('completion.paths', params, signal ? { signal } : {}),
      }
    : undefined;
