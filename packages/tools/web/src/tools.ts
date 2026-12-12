/**
 * The tools this bundle carries onto a web page — a list, not a glob: a tool comes onto the site when its row in the
 * site's architecture note (devtab-dev-web docs/live-tools.md, «All 44») says it runs on a page as it is, and its
 * component is checked there in a browser. Each entry is the tool's own definition (`@workspace/tool-ui-<id>`, data
 * only); its component is a chunk of its own, loaded when a page mounts it, so a page carries one tool's code.
 *
 * Adding a tool: its package to package.json, one line here, its folder to `@source` in live.css; then
 * scripts/tool-web.mjs and the site's script/tool-web-sync.ts.
 */
import { definition as json } from '@workspace/tool-ui-json';
import type { ToolDefinition } from '@workspace/tools-host';

export const WEB_TOOLS: Readonly<Record<string, ToolDefinition>> = { json };

/** The ids, in the tools' order. */
export const webToolIds = (): readonly string[] =>
  Object.values(WEB_TOOLS)
    .sort((a, b) => a.order - b.order)
    .map(tool => tool.id);
