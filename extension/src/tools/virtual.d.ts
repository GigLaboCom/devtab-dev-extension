/** Modules the build makes (vite.config.ts and vitest.config.ts serve them). */
declare module 'virtual:tool-catalogue' {
  import type { CatalogueEntry } from './catalogue';

  /** build/toolCatalogue.ts: the tools' entries as data, in their order. */
  export const CATALOGUE: readonly CatalogueEntry[];
}

declare module 'virtual:tool-words' {
  /** One tool's words, as the groups `definition` and `history` of its catalogue hold them. */
  export interface ToolWordsEntry {
    readonly definition: { readonly title: string; readonly summary: string };
    readonly history?: {
      readonly kinds?: Readonly<Record<string, string>>;
      readonly records?: string;
      readonly never?: string;
    };
  }
  /** Tool id → its words. */
  export type ToolWordsCatalogue = Readonly<Record<string, ToolWordsEntry>>;

  /** build/toolWords.ts: the English words of the tools' definitions, keyed by the tool's id. */
  export const EN: ToolWordsCatalogue;
  /** build/toolWords.ts: every other language's words, a chunk each. */
  export const LOADERS: Readonly<Record<string, () => Promise<{ default: ToolWordsCatalogue }>>>;
}
