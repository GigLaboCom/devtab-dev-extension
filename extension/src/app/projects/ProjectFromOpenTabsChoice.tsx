/**
 * The page «New project» with what is open (project-from-open-tabs §2, §4): above the name, «Start from» — nothing, the
 * tab the toolbar button was pressed on, its tab group, this window's tabs, tabs the person ticks — with the reason of
 * each one offered but off; under the name, the colour, «Save these tabs as links» — the list read after a click «Show
 * …» that asks Chrome for `tabs` — and «The tabs»: what becomes of them. The rules are
 * ./../../projects/projectFromOpenTabs/ rules.ts; what the page reads of Chrome and how `tabs` is asked for and given
 * back, ./../../projects/projectFromOpenTabs/ tabs.ts — both reach this file as seams (`ProjectFromOpenTabsPage`).
 *
 * What was read lives in this page's memory only: the tabs ticked become the project's links on «Create», nothing
 * else is kept. `tabs` goes back when the page is done — created, cancelled, left or closed (`pagehide`, no promise).
 */
import { ProjectMarkChip } from './ProjectMark';
import { TEXT, printable } from './text';
import { projectFromOpenTabsOffer } from '@src/projects/projectFromOpenTabs/rules';
import {
  projectFromOpenTabsGiveBack,
  projectFromOpenTabsShow,
  projectFromOpenTabsTidy,
} from '@src/projects/projectFromOpenTabs/tabs';
import { linkAddressParts } from '@src/projects/projectLinks/address';
import { PROJECT_LINKS_MAX } from '@src/projects/projectLinks/store';
import { PROJECT_MARK_COLOURS } from '@src/projects/projectMark';
import { Button } from '@workspace/ui/button';
import { Checkbox } from '@workspace/ui/checkbox';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { NewProjectFrom } from '../route';
import type { ProjectFromOpenTabsChoice } from '@src/projects/projectFromOpenTabs/create';
import type {
  ProjectFromOpenTabsAction,
  ProjectFromOpenTabsDefaults,
  ProjectFromOpenTabsGroup,
  ProjectFromOpenTabsOffer,
  ProjectFromOpenTabsRead,
  ProjectFromOpenTabsRow,
  ProjectFromOpenTabsSource,
  ProjectFromOpenTabsSourceRow,
  ProjectFromOpenTabsTab,
  ProjectFromOpenTabsTabs,
} from '@src/projects/projectFromOpenTabs/rules';
import type { ProjectFromOpenTabsPage, ProjectFromOpenTabsWhat } from '@src/projects/projectFromOpenTabs/tabs';
import type { ProjectMarkColour } from '@src/projects/projectMark';
import type { ProjectSettingsChange } from '@src/projects/projectSettings/settings';
import type { ReactElement, ReactNode } from 'react';

/** What the page knows of what is open, read when it opens and again after each of Chrome's events. */
export interface ProjectFromOpenTabsFacts {
  readonly self: { readonly id: number; readonly windowId: number; readonly index: number } | null;
  readonly window: { readonly id: number; readonly count: number } | null;
  /** The window's tabs grouping may take without `tabs`: neither this page, nor pinned, nor ours. */
  readonly windowTabs: readonly number[];
  readonly tab: ProjectFromOpenTabsTab | null;
  readonly activeTab: boolean;
  readonly group: ProjectFromOpenTabsGroup | null;
  readonly groupsOn: boolean;
  readonly tabsHeld: boolean;
}

/** Where the Settings of what a source needs are: the setting's own address, marked when the page opens. */
const SETTINGS_OF = {
  'tab-off': '#/settings/projects/project-open-tab-save',
  'group-off': '#/settings/projects/project-tab-group',
} as const;

const readFacts = async (
  page: ProjectFromOpenTabsPage,
  from: NewProjectFrom | undefined,
  before: ProjectFromOpenTabsFacts | null,
): Promise<ProjectFromOpenTabsFacts> => {
  const { browser } = page;
  const self = await browser.self();
  const windowId = from?.window ?? self?.windowId ?? null;
  const [tab, activeTab, groupsOn, tabsHeld, own] = await Promise.all([
    from?.tab !== undefined ? browser.tab(from.tab) : null,
    page.activeTab(),
    page.groupsOn(),
    browser.held(),
    browser.ownTabs().catch(() => []),
  ]);
  const ours = new Set(own.map(o => o.tabId));
  const inWindow =
    windowId === null ? [] : (await browser.idsIn({ windowId }).catch(() => [])).filter(t => t.id !== self?.id);
  let group: ProjectFromOpenTabsGroup | null = null;
  if (from?.group !== undefined) {
    const id = from.group;
    const [tabs, live, owner] = await Promise.all([
      // This page is never one of the group's tabs (Chrome may put a tab made inside a group's span into it).
      browser.idsIn({ groupId: id }).then(
        found => found.filter(t => t.id !== self?.id),
        () => [],
      ),
      groupsOn ? browser.group(id) : null,
      page.owner(id).catch(() => null),
    ]);
    // Seen when the page opened, gone since: said, not hidden.
    const seen = before?.group ? before.group.count > 0 || before.group.closed : false;
    group = {
      id,
      count: tabs.length,
      closed: tabs.length === 0 && seen,
      title: live ? live.title : null,
      colour: live ? live.colour : null,
      // Its name is the registry's when the page draws it (read after this, maybe).
      owner: owner ? { id: owner, name: owner } : null,
    };
  }
  return {
    self,
    window: windowId === null ? null : { id: windowId, count: inWindow.length },
    windowTabs: inWindow.filter(t => !t.pinned && !ours.has(t.id)).map(t => t.id),
    // A page of ours is never «the tab you were on».
    tab: tab && !ours.has(tab.id) ? tab : null,
    activeTab,
    group,
    groupsOn,
    tabsHeld,
  };
};

type Asking = 'waiting' | 'refused' | 'takenBack' | null;
type Listed = 'group' | 'window' | 'choose';

/** The sources whose tabs are listed after a click. */
const listed = (source: ProjectFromOpenTabsSource): Listed | null =>
  source === 'group' || source === 'window' || source === 'choose' ? source : null;

export interface ProjectFromOpenTabsState {
  readonly facts: ProjectFromOpenTabsFacts | null;
  readonly offer: ProjectFromOpenTabsOffer | null;
  /** The colour shown: the person's, else the offer's; null — the project's own. */
  readonly colour: ProjectMarkColour | null;
  readonly asking: Asking;
  choose(source: ProjectFromOpenTabsSource): void;
  setTake(take: boolean): void;
  setColour(colour: ProjectMarkColour | null): void;
  tick(tabId: number, on: boolean): void;
  setTabs(tabs: ProjectFromOpenTabsTabs): void;
  /** «Show …»: asks Chrome for `tabs` as its first call. */
  show(): void;
  /** What «Create» is handed for this name. */
  choiceFor(name: string): ProjectFromOpenTabsChoice;
  /** The page is done: `tabs` goes back by the rule; once. */
  release(): Promise<boolean>;
}

/** The page's state over what is open: read, offered, chosen; `tabs` asked for from a click and given back once. */
export const useProjectFromOpenTabs = ({
  page,
  from,
  offered,
  nameOf,
  defaults,
}: {
  page: ProjectFromOpenTabsPage;
  from: NewProjectFrom | undefined;
  offered: boolean;
  nameOf: (id: string) => string | null;
  defaults?: ProjectFromOpenTabsDefaults;
}): ProjectFromOpenTabsState => {
  const [facts, setFacts] = useState<ProjectFromOpenTabsFacts | null>(null);
  const [chosen, setChosen] = useState<ProjectFromOpenTabsSource | undefined>(undefined);
  const [take, setTake] = useState(false);
  const [reads, setReads] = useState<Partial<Record<Listed, ProjectFromOpenTabsRead>>>({});
  const [ticks, setTicks] = useState<Partial<Record<Listed, ReadonlySet<number>>>>({});
  const [tabs, setTabs] = useState<ProjectFromOpenTabsTabs | undefined>(undefined);
  const [colour, setColour] = useState<ProjectMarkColour | null | undefined>(undefined);
  const [asking, setAsking] = useState<Asking>(null);
  const [groupTitles, setGroupTitles] = useState<ReadonlyMap<number, string>>(new Map());
  const askedHere = useRef(false);
  const heldAtOpen = useRef(false);
  const released = useRef(false);
  const known = useRef<ProjectFromOpenTabsFacts | null>(null);

  const release = useCallback((): Promise<boolean> => {
    if (released.current) return Promise.resolve(false);
    released.current = true;
    return projectFromOpenTabsGiveBack(
      { browser: page.browser, self: known.current?.self?.id ?? null, warn: page.warn },
      { askedHere: askedHere.current, heldAtOpen: heldAtOpen.current },
    );
  }, [page]);

  const fromTab = from?.tab;
  const fromWindow = from?.window;
  const fromGroup = from?.group;
  useEffect(() => {
    let live = true;
    released.current = false;
    const ids: NewProjectFrom = {
      ...(fromTab !== undefined && { tab: fromTab }),
      ...(fromWindow !== undefined && { window: fromWindow }),
      ...(fromGroup !== undefined && { group: fromGroup }),
    };
    const keep = (next: ProjectFromOpenTabsFacts): void => {
      if (!live) return;
      known.current = next;
      setFacts(next);
    };
    const reread = (): void => void readFacts(page, ids, known.current).then(keep, () => undefined);
    void (async () => {
      // A page closed before it could give `tabs` back: its entry goes, and what it left with it.
      await projectFromOpenTabsTidy({ browser: page.browser, warn: page.warn });
      const first = await readFacts(page, ids, null);
      // Held when the page opens while «Recently closed» is off: left over from before — given back when done.
      heldAtOpen.current = first.tabsHeld && !(await page.browser.recentlyClosedOn());
      keep(first);
    })().catch(() => undefined);
    const undoWatch = page.watch(reread);
    const undoTaken = page.browser.onTakenBack(() => {
      // Given back by this page itself (created, cancelled): nothing to say.
      if (!live || released.current) return;
      setReads({});
      setTicks({});
      setAsking('takenBack');
      setFacts(now => (now ? { ...now, tabsHeld: false } : now));
    });
    const hide = (): void => void release();
    window.addEventListener('pagehide', hide);
    return () => {
      live = false;
      undoWatch();
      undoTaken();
      window.removeEventListener('pagehide', hide);
      void release();
    };
  }, [page, fromTab, fromWindow, fromGroup, release]);

  // The group's owner by its name in the registry as the page knows it now.
  const ownerId = facts?.group?.owner?.id ?? null;
  const ownerName = ownerId === null ? null : (nameOf(ownerId) ?? ownerId);
  const group = useMemo(
    () =>
      facts?.group?.owner && ownerName !== null
        ? { ...facts.group, owner: { id: facts.group.owner.id, name: ownerName } }
        : (facts?.group ?? null),
    [facts, ownerName],
  );
  const offer = useMemo(() => {
    if (!facts) return null;
    const first = projectFromOpenTabsOffer({
      offered,
      self: facts.self?.id ?? null,
      window: facts.window,
      own: page.own,
      tab: facts.tab,
      activeTab: facts.activeTab,
      group,
      groupsOn: facts.groupsOn,
      tabsHeld: facts.tabsHeld,
      ...(chosen !== undefined && { chosen }),
      take,
    });
    const shown = listed(first.chosen);
    return projectFromOpenTabsOffer({
      offered,
      self: facts.self?.id ?? null,
      window: facts.window,
      own: page.own,
      tab: facts.tab,
      activeTab: facts.activeTab,
      group,
      groupsOn: facts.groupsOn,
      tabsHeld: facts.tabsHeld,
      ...(chosen !== undefined && { chosen }),
      take,
      read: shown ? (reads[shown] ?? null) : null,
      ticked: shown ? (ticks[shown] ?? null) : null,
      groupTitles,
      ...(tabs !== undefined && { tabs }),
      ...(defaults !== undefined && { defaults }),
    });
  }, [facts, group, offered, page.own, chosen, take, reads, ticks, groupTitles, tabs, defaults]);

  const whatOf = (source: Listed): ProjectFromOpenTabsWhat | null => {
    if (source === 'choose') return 'normal';
    if (source === 'group') return facts?.group ? { groupId: facts.group.id } : null;
    return facts?.window ? { windowId: facts.window.id } : null;
  };

  const show = (): void => {
    const source = offer?.shows;
    const what = source ? whatOf(source) : null;
    if (!facts || !source || !what) return;
    const heldBefore = facts.tabsHeld;
    // Chrome is asked first, before any await: the click's gesture must still be there.
    const asked = projectFromOpenTabsShow(
      { browser: page.browser, self: facts.self?.id ?? null, warn: page.warn },
      heldBefore,
      what,
    );
    setAsking(heldBefore ? null : 'waiting');
    void asked.then(async result => {
      if (!result.granted) {
        setAsking('refused');
        return;
      }
      if (result.askedHere) askedHere.current = true;
      setAsking(null);
      setFacts(now => (now ? { ...now, tabsHeld: true } : now));
      if (known.current) known.current = { ...known.current, tabsHeld: true };
      if (!result.tabs) return;
      const read = result.tabs;
      setReads(now => ({ ...now, [source]: { source, tabs: read } }));
      setTicks(now => ({ ...now, [source]: undefined }));
      // The groups' titles for the rows' marks: with `tabGroups` only; else «in a group».
      if (!page.browser.groupsHere()) return;
      const ids = [...new Set(read.map(t => t.groupId).filter(id => id !== -1))];
      const titles = await Promise.all(ids.map(id => page.browser.group(id).catch(() => null)));
      setGroupTitles(new Map(titles.flatMap(g => (g ? [[g.id, g.title] as const] : []))));
    });
  };

  const tick = (tabId: number, on: boolean): void => {
    const source = offer ? listed(offer.chosen) : null;
    if (!offer || !source) return;
    const next = new Set(offer.rows.filter(r => r.ticked).map(r => r.tabId));
    if (on) next.add(tabId);
    else next.delete(tabId);
    setTicks(now => ({ ...now, [source]: next }));
  };

  const shownColour = colour === undefined ? (offer?.colour ?? null) : colour;
  /**
   * project-settings §18.3: «Put them in the project's tab group» is chosen as the section says (task 3: by default
   * with tab groups on); chosen otherwise where it was offered, the new project gets its own word — its tab group off.
   */
  const settingsFor = (): ProjectSettingsChange | null => {
    if (!offer || !facts?.groupsOn || offer.chosen === 'group') return null;
    const offered = offer.actions.some(a => a.id === 'group' && a.on);
    return offered && offer.tabs !== null && offer.tabs !== 'group' ? { group: 'off' } : null;
  };
  const choiceFor = (name: string): ProjectFromOpenTabsChoice => {
    if (!offer || !facts) return { name, source: 'nothing', links: [], tabs: null };
    const links = offer.rows
      .filter(r => r.ticked)
      .map(r => ({ tabId: r.tabId, url: r.url, ...(r.name !== undefined && { name: r.name }) }));
    const group = offer.chosen === 'group' && facts.group ? facts.group : null;
    return {
      name,
      ...(shownColour !== null && { colour: shownColour }),
      source: offer.chosen,
      links,
      tabs: offer.tabs,
      ...(group && { group: { id: group.id, adopt: offer.adopt, take: offer.owner !== null && take } }),
      ...(settingsFor() && { settings: settingsFor()! }),
      // «Put them in the project's tab group»: without `tabs` the window's tabs by their ids; with it the ticked ones.
      // Never a pinned tab (grouping would unpin it): it stays where it is.
      ...(offer.tabs === 'group' && {
        tabIds:
          offer.chosen === 'window' && !facts.tabsHeld
            ? facts.windowTabs
            : offer.rows.filter(r => r.ticked && !r.pinned).map(r => r.tabId),
      }),
    };
  };

  return {
    facts,
    offer,
    colour: shownColour,
    asking,
    choose: source => {
      setChosen(source);
      setTabs(undefined);
    },
    setTake,
    setColour,
    tick,
    setTabs,
    show,
    choiceFor,
    release,
  };
};

const T = () => TEXT.projectFromOpenTabs;

const sourceLabel = (source: ProjectFromOpenTabsSourceRow): string => {
  switch (source.id) {
    case 'nothing':
      return T().nothing;
    case 'tab':
      return source.on && source.title ? T().thisTab(printable(source.title)) : T().thisTabPlain;
    case 'group':
      if (source.why === 'group-closed') return T().groupPlain;
      return source.title
        ? T().group(printable(source.title), source.count ?? 0)
        : T().groupUntitled(source.count ?? 0);
    case 'window':
      return T().window(source.count ?? 0);
    case 'choose':
      return T().choose;
  }
};

const whyOf = (source: ProjectFromOpenTabsSourceRow): ReactNode => {
  switch (source.why) {
    case 'tab-off':
      return (
        <>
          {T().thisTabOff} <a href={SETTINGS_OF['tab-off']}>{T().settings}</a>
        </>
      );
    case 'tab-gone':
      return T().thisTabGone;
    case 'group-off':
      return (
        <>
          {T().groupOff} <a href={SETTINGS_OF['group-off']}>{T().settings}</a>
        </>
      );
    case 'group-closed':
      return T().groupClosed;
    default:
      return null;
  }
};

/** «Start from»: the sources, each with its reason when off; under a group of another project — leave it or take it. */
export const ProjectFromOpenTabsSources = ({ state }: { state: ProjectFromOpenTabsState }): ReactElement | null => {
  const id = useId();
  const { offer, facts } = state;
  if (!offer || !facts || offer.sources.length < 2) return null;
  const owner = offer.owner;
  return (
    <fieldset className="kit-projects-from-open-tabs" data-project-from-open-tabs="sources">
      <legend className="kit-projects-part-title">{T().startFrom}</legend>
      {offer.sources.map(source => (
        <div key={source.id} className="kit-projects-from-open-tabs-source">
          <div
            className="kit-projects-from-open-tabs-choice"
            data-source={source.id}
            {...(!source.on && { 'data-disabled': '' })}>
            <input
              id={`${id}-${source.id}`}
              type="radio"
              name={`${id}-source`}
              value={source.id}
              checked={offer.chosen === source.id}
              disabled={!source.on}
              {...(source.why && { 'aria-describedby': `${id}-${source.id}-why` })}
              onChange={() => state.choose(source.id)}
            />
            <span className="kit-projects-from-open-tabs-text">
              <label htmlFor={`${id}-${source.id}`}>{sourceLabel(source)}</label>
              {source.why && (
                <span id={`${id}-${source.id}-why`} className="kit-projects-part-hint" data-why={source.why}>
                  {whyOf(source)}
                </span>
              )}
            </span>
          </div>
          {source.id === 'group' && offer.chosen === 'group' && owner && (
            <fieldset className="kit-projects-from-open-tabs-owner" data-project-from-open-tabs="owner">
              {(['leave', 'take'] as const).map(way => (
                <div key={way} className="kit-projects-from-open-tabs-choice" data-owner={way}>
                  <input
                    id={`${id}-owner-${way}`}
                    type="radio"
                    name={`${id}-owner`}
                    value={way}
                    checked={(way === 'take') === offer.adopt}
                    onChange={() => state.setTake(way === 'take')}
                  />
                  <span className="kit-projects-from-open-tabs-text">
                    <label htmlFor={`${id}-owner-${way}`}>
                      {way === 'leave' ? T().groupLeave(printable(owner.name)) : T().groupTake(printable(owner.name))}
                    </label>
                    {way === 'leave' && (
                      <a href={`#/projects/${encodeURIComponent(owner.id)}`} className="kit-projects-part-hint">
                        {T().openProject(printable(owner.name))}
                      </a>
                    )}
                  </span>
                </div>
              ))}
              {offer.adopt ? (
                <p className="kit-projects-part-hint" data-owner-note="take">
                  {T().groupTakeNote(printable(owner.name))}
                </p>
              ) : (
                !facts.tabsHeld && (
                  <p className="kit-projects-part-hint" data-owner-note="stays">
                    {T().groupStaysNoTabs(printable(owner.name))}
                  </p>
                )
              )}
            </fieldset>
          )}
        </div>
      ))}
    </fieldset>
  );
};

/** The colour the project starts with: none pressed — its own, from its id. */
export const ProjectFromOpenTabsColour = ({ state }: { state: ProjectFromOpenTabsState }): ReactElement => {
  const id = useId();
  return (
    <div className="kit-projects-from-open-tabs-colour" data-project-from-open-tabs="colour">
      <span id={`${id}-colour`}>{T().colour}</span>
      <ToggleGroup
        type="single"
        className="kit-projects-project-mark-colours"
        aria-labelledby={`${id}-colour`}
        value={state.colour ?? ''}
        onValueChange={(value: string) =>
          state.setColour(
            (PROJECT_MARK_COLOURS as readonly string[]).includes(value) ? (value as ProjectMarkColour) : null,
          )
        }>
        {PROJECT_MARK_COLOURS.map(colour => (
          <ToggleGroupItem
            key={colour}
            value={colour}
            className="kit-projects-project-mark-colour px-1 data-on:ring-2 data-on:ring-foreground"
            aria-label={TEXT.projectMark.colours[colour]}
            title={TEXT.projectMark.colours[colour]}>
            <ProjectMarkChip mark={{ colour, letter: '' }} size="row" />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <span data-project-from-open-tabs-colour-name="">
        {state.colour ? TEXT.projectMark.colours[state.colour] : T().colourOwn}
      </span>
    </div>
  );
};

const showLabel = (shows: Listed): string =>
  shows === 'group' ? T().showGroup : shows === 'window' ? T().showWindow : T().showMine;

/** The ways the refusal names: only those offered now. */
const waysOf = (offer: ProjectFromOpenTabsOffer): string[] => [
  ...(offer.sources.some(s => s.id === 'group' && s.on) ? [T().wayGroup] : []),
  ...(offer.sources.some(s => s.id === 'tab' && s.on) ? [T().wayTab] : []),
  T().wayLater,
];

const Row = ({
  row,
  id,
  onTick,
}: {
  row: ProjectFromOpenTabsRow;
  id: string;
  onTick: (on: boolean) => void;
}): ReactElement => {
  const address = linkAddressParts(row.url);
  const marks = [
    ...(row.group !== undefined ? [row.group === null ? T().inAGroup : T().inGroup(printable(row.group))] : []),
    ...(row.pinned ? [T().pinned] : []),
    ...(row.why === 'same' ? [T().sameAddress] : []),
  ];
  return (
    <li
      className="kit-projects-from-open-tabs-row"
      data-tab-row={row.tabId}
      {...(row.ticked && { 'data-ticked': '' })}
      {...(!row.on && { 'data-disabled': '' })}>
      <Checkbox
        id={`${id}-${row.tabId}`}
        checked={row.ticked}
        disabled={!row.on}
        onCheckedChange={on => onTick(on === true)}
      />
      <span className="kit-projects-from-open-tabs-text">
        <label htmlFor={`${id}-${row.tabId}`}>{printable(row.title || row.url)}</label>
        <span className="kit-projects-from-open-tabs-address">
          {address.scheme}
          {address.host}
          {address.rest}
        </span>
        {marks.length > 0 && <span className="kit-projects-part-hint">{marks.join(' · ')}</span>}
      </span>
    </li>
  );
};

/** «Save these tabs as links»: «Show …» while nothing is read, then the rows with their ticks; the one row of the tab. */
export const ProjectFromOpenTabsLinks = ({ state }: { state: ProjectFromOpenTabsState }): ReactElement | null => {
  const id = useId();
  const { offer, facts, asking } = state;
  if (!offer || !facts || (offer.shows === null && offer.chosen !== 'tab')) return null;
  const read = offer.rows.length > 0 || offer.cannot > 0;
  const windows = [...new Set(offer.rows.map(r => r.window))];
  const note =
    asking === 'waiting'
      ? T().waiting
      : asking === 'refused'
        ? T().refused(waysOf(offer))
        : asking === 'takenBack'
          ? T().takenBack
          : null;
  return (
    <section
      className="kit-projects-from-open-tabs"
      aria-labelledby={`${id}-title`}
      data-project-from-open-tabs="links">
      <h2 id={`${id}-title`} className="kit-projects-part-title">
        {T().saveAsLinks}
      </h2>
      {offer.shows && !read && (
        <div className="kit-projects-from-open-tabs-ask">
          <p className="kit-projects-part-hint" data-project-from-open-tabs-asks="">
            {facts.tabsHeld ? T().asksHeld : T().asks}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={asking === 'waiting'}
            data-project-from-open-tabs-show={offer.shows}
            onClick={state.show}>
            {showLabel(offer.shows)}
          </Button>
        </div>
      )}
      {note && (
        <p className="kit-projects-note" role="status" data-project-from-open-tabs-note={asking}>
          {note}
        </p>
      )}
      {offer.rows.length > 0 && (
        <ul className="kit-projects-from-open-tabs-list" data-project-from-open-tabs-list="">
          {windows.map(n => (
            <li key={n} className="kit-projects-from-open-tabs-window">
              {offer.chosen === 'choose' && (
                <span className="kit-projects-part-hint" data-window-heading={n}>
                  {n === 1 ? T().thisWindowHeading : T().otherWindow(n)}
                </span>
              )}
              <ul className="kit-projects-from-open-tabs-list">
                {offer.rows
                  .filter(r => r.window === n)
                  .map(row => (
                    <Row key={row.tabId} row={row} id={id} onTick={on => state.tick(row.tabId, on)} />
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {offer.cannot > 0 && (
        <p className="kit-projects-part-hint" data-project-from-open-tabs-cannot="">
          {T().cannotBeLinks(offer.cannot)}
        </p>
      )}
      {offer.full && (
        <p className="kit-projects-part-hint" data-project-from-open-tabs-max="">
          {T().max(PROJECT_LINKS_MAX)}
        </p>
      )}
    </section>
  );
};

const actionLabel = (action: ProjectFromOpenTabsAction): string => {
  switch (action.id) {
    case 'leave':
      return action.ofGroup ? T().leaveInGroup : T().leave;
    case 'group':
      return T().putInGroup;
    case 'window':
      return action.ofGroup ? T().newWindowGroup : T().newWindow;
    case 'close':
      return T().close;
  }
};

/** «The tabs»: what becomes of them, each choice on or off and why. */
export const ProjectFromOpenTabsActions = ({ state }: { state: ProjectFromOpenTabsState }): ReactElement | null => {
  const id = useId();
  const { offer } = state;
  if (!offer || offer.actions.length === 0) return null;
  return (
    <fieldset className="kit-projects-from-open-tabs" data-project-from-open-tabs="tabs">
      <legend className="kit-projects-part-title">{T().tabsHeading}</legend>
      {offer.actions.map(action => (
        <div
          key={action.id}
          className="kit-projects-from-open-tabs-choice"
          data-action={action.id}
          {...(!action.on && { 'data-disabled': '' })}>
          <input
            id={`${id}-${action.id}`}
            type="radio"
            name={`${id}-tabs`}
            value={action.id}
            checked={offer.tabs === action.id}
            disabled={!action.on}
            onChange={() => state.setTabs(action.id)}
          />
          <span className="kit-projects-from-open-tabs-text">
            <label htmlFor={`${id}-${action.id}`}>{actionLabel(action)}</label>
            {action.why && (
              <span className="kit-projects-part-hint" data-why={action.why}>
                {T().putInGroupOff} <a href={SETTINGS_OF['group-off']}>{T().settings}</a>
              </span>
            )}
          </span>
        </div>
      ))}
    </fieldset>
  );
};
