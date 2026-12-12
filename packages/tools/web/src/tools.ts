/**
 * The tools this bundle carries onto a web page: every tool of packages/tools/ui but those that cannot run there
 * (NOT_ON_THE_WEB) — the site's architecture note (devtab-dev-web docs/live-tools.md, «All 44») says why. Each entry is
 * the tool's own definition (`src/definition.ts` of its package, data only); its component is a chunk of its own,
 * loaded when a page mounts it, so a page carries one tool's code.
 *
 * A new tool comes onto the site by itself: its definition here, its classes in live.css (`@source`); then
 * scripts/tool-web.mjs and the site's script/tool-web-sync.ts.
 */
import type { ToolDefinition } from '@workspace/tools-host';

/**
 * The tools that stay off the web, each with its reason. Text Diff is a way into the extension's Compare page, which a
 * web page does not have.
 */
export const NOT_ON_THE_WEB: Readonly<Record<string, string>> = {
  'text-diff': 'the tool is a way into Compare, a page of the extension',
};

const definitions = import.meta.glob<ToolDefinition>('../../ui/*/src/definition.ts', {
  eager: true,
  import: 'definition',
});

export const WEB_TOOLS: Readonly<Record<string, ToolDefinition>> = Object.fromEntries(
  Object.values(definitions)
    .filter(tool => !(tool.id in NOT_ON_THE_WEB))
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(tool => [tool.id, tool]),
);

/** The ids, in the tools' order. */
export const webToolIds = (): readonly string[] => Object.keys(WEB_TOOLS);
