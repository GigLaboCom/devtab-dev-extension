/**
 * «Tools». The section's own page (`#/tools`) is the overview: every tool of tools/registry.ts with its summary, in the
 * registry's order — the sidebar lists the same tools by title, the overview says what each one does, the way a
 * documentation site's category page lists its pages. A tool's page (`#/tools/<id>`) is the tool alone, across the
 * width the list used to take: loaded lazily, with the text the start page or the palette handed it, if any, the host
 * (its history: ToolHost.history) and the entry of its history to open, if the History page or the tool's own history
 * line asked for one. Every tool sits in the same frame — the kit's ToolPage: its title, its summary and this host's
 * history line — so the tools look like one product. An address naming no tool shows the overview and says so.
 *
 * The tool opens once its per-tool settings and its saved parameters are read (it starts from them, D21). Its frame
 * offers "Reset settings" while those parameters differ from the tool's defaults — in a build whose storage keeps them
 * (seam ParameterStorage, D23: the page asks the store, not the edition) — and says in one line when the storage
 * refused to keep the person's latest choice. Whether the tool copies by itself after Generate and whether its work is
 * recorded follow the host too (`automaticCopying` and the history's gate, both the edition's: D24, D25); the tool is
 * not told which edition it runs in. It speaks the page's language (`locale`, D55), as the frame does; the titles and
 * summaries are the tools' own words in that language where a tool has catalogues (src/tools/words.ts).
 */
import { clearHandoff, peekHandoff } from '../handoff';
import { clearRestore, peekRestore } from '../history/restoreHandoff';
import { ToolHistoryPanel } from '../history/ToolHistoryPanel';
import { routeHash } from '../route';
import { SHELL_TEXT } from '../shell/text';
import { richText } from '../start/richText';
import { useHostEdition } from '../useHostEdition';
import { sourceOf } from '@src/history/sources';
import { getLocale } from '@src/i18n/text';
import { START_TEXT } from '@src/start/text';
import { pageLocale } from '@src/tools/locale';
import { pageNavigation } from '@src/tools/navigation';
import { TOOLS, componentOf, toolById } from '@src/tools/registry';
import { toolSummary, toolTitle } from '@src/tools/words';
import { saveProblemWords, useSaveProblem, useSettingsReset } from '@workspace/tools-host';
import { ToolPage } from '@workspace/ui/tool-page';
import { Suspense, use, useEffect, useMemo, useState } from 'react';
import type { HistoryHost } from '@src/history/behaviors';
import type { ToolDefinition } from '@src/tools/registry';
import type { RestoreRequest, ToolHost } from '@workspace/tools-host';
import type { ReactElement, ReactNode } from 'react';

/** The section's head; where the build has no history (D25), it does not point there. */
const Head = ({ history }: { history: boolean }): ReactElement => (
  <header className="kit-section-head">
    <div>
      <h1 id="tools-title" className="kit-section-title">
        {START_TEXT.places.tools.title}
      </h1>
      <p className="kit-section-hint">{SHELL_TEXT.tools.hint(history)}</p>
    </div>
  </header>
);

const Overview = ({ unknown }: { unknown?: string }): ReactElement => (
  <>
    {unknown !== undefined && (
      <p className="kit-tools-note" role="status">
        {richText(SHELL_TEXT.tools.unknown(), { name: <q>{unknown}</q> })}
      </p>
    )}
    <nav aria-label={SHELL_TEXT.tools.all}>
      <ul className="kit-tools-index">
        {TOOLS.map(t => (
          <li key={t.id}>
            <a className="kit-tools-index-item" href={routeHash({ section: 'tools', tool: t.id })}>
              <span className="kit-tools-index-title">{toolTitle(t)}</span>
              <span className="kit-tools-index-summary">{toolSummary(t)}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  </>
);

/** Renders its children once the tool's settings and saved parameters are read (inside the tool's Suspense: "Loading…" until then). */
const SettingsRead = ({ ready, children }: { ready: Promise<void>; children: ReactNode }): ReactNode => {
  use(ready);
  return children;
};

/** One tool's page; keyed by the tool, so what was handed over or asked to open belongs to that tool alone. */
const ToolView = ({ tool, history }: { tool: ToolDefinition; history: HistoryHost }): ReactElement => {
  const Tool = componentOf(tool);
  // Text pasted into the start page's field or the palette for this tool: taken once, from memory (app/handoff.ts).
  const [input] = useState(() => peekHandoff(tool.id));
  useEffect(() => clearHandoff(), []);
  // Read on each render (the edition in force can change on an open page): the tool's host follows it.
  const { automaticCopying } = useHostEdition(history);
  const host = useMemo<ToolHost>(
    () => ({
      history: history.factory,
      settings: history.toolSettings,
      navigation: pageNavigation(window),
      automaticCopying,
      locale: pageLocale,
    }),
    [history, automaticCopying],
  );
  // An entry to open: handed over by the History page (once), or picked in the tool's own history line.
  const [restore, setRestore] = useState<(RestoreRequest & { owner: string }) | undefined>(() => {
    const id = peekRestore(tool.id);
    return id ? { owner: tool.id, id } : undefined;
  });
  useEffect(() => clearRestore(), []);
  const source = sourceOf(history.sources, tool.id);
  const reset = useSettingsReset(history.toolSettings, tool.id);
  const problem = useSaveProblem(history.toolSettings, tool.id);
  return (
    <ToolPage
      title={toolTitle(tool)}
      summary={toolSummary(tool)}
      onResetSettings={reset}
      settingsNotice={problem && saveProblemWords(getLocale())[problem]}
      history={
        source && <ToolHistoryPanel host={history} source={source} onOpen={id => setRestore({ owner: tool.id, id })} />
      }>
      <Suspense fallback={<p className="text-sm text-muted-foreground">{SHELL_TEXT.tools.loading}</p>}>
        <SettingsRead ready={history.toolSettings.readyFor(tool.id)}>
          <Tool input={input} host={host} restore={restore?.owner === tool.id ? restore : undefined} />
        </SettingsRead>
      </Suspense>
    </ToolPage>
  );
};

export const ToolsPage = ({ toolId, history }: { toolId?: string; history: HistoryHost }): ReactElement => {
  const tool = toolById(toolId);
  const { included } = useHostEdition(history);
  return (
    <section className="kit-section" aria-labelledby="tools-title">
      <Head history={included} />
      {tool ? <ToolView key={tool.id} tool={tool} history={history} /> : <Overview unknown={toolId} />}
    </section>
  );
};
