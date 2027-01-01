/**
 * The start page — what a new tab shows (D16). The field in the centre (it finds our sections and tools, opens a tool
 * with pasted text and, with web search on, searches the web), and under it the row parts the user switched on, in the
 * user's order (seam `StartPart`, src/start/part.ts). The page walks the definitions and names none of them.
 *
 * Assembled from what is on (docs/research/start-route-budget.md): the page itself carries the parts' definitions and
 * the tools' catalogue; each part's code arrives only while the part is on — a row's tiles, an option's part of the
 * context (what the field offers, what a tile shows). What the first frames show (`loadAt: 'start'`) is asked for with
 * the page; the rest (`idle`: fuzzy matching, the tools' `detect`) after the first paint. Until a row's code is here the
 * row keeps its exact room (no layout jump); until an option's is, a stand-in keeps the page as it will be. A part whose
 * code fails says so in one quiet line. A row that reads the browser reads after the first paint and keeps one row's
 * place until it answers. With every row off the field still finds our places. Settings sit top right (after the field
 * in the document, so one Tab from the address bar reaches the field): Chrome draws its own "Customize Chrome" button at
 * the bottom right of an extension's new tab. After an update, one quiet line top left says the version and links what
 * is new, with its × (src/start/whatsNew.ts), until it is closed — in a build with that link. In the same place and
 * look, after a couple of weeks of use, the one ask for a review in the store the extension came from, with its ×
 * (src/start/reviewAsk.ts) — never on a page that shows the line after an update.
 */
import product from '../../../product.json';
import { go } from '../route';
import { CommandField } from '../start/CommandField';
import { richText } from '../start/richText';
import { TileRow } from '../start/Tiles';
import { createDebug } from '@extension/logger';
import { whenTextReady } from '@src/i18n/text';
import { DESTINATIONS, SETTINGS_DESTINATION } from '@src/shared/destinations';
import { EXTERNAL, PRODUCT_LINKS, STORE_NAMES } from '@src/shared/productLinks';
import { pageContext, partState, partsToLoad, rowsInOrder } from '@src/start/part';
import { START_TEXT } from '@src/start/text';
import { afterContentfulPaint, afterFirstPaint } from '@src/start/tileSources';
import { closeWhatsNew, whatsNewDue } from '@src/start/whatsNew';
import { buttonVariants } from '@workspace/ui/button-variants';
import { PlusIcon, SettingsIcon, XIcon } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ProHost } from '@src/edition/proHost';
import type { Destination } from '@src/shared/destinations';
import type { ProductLinks } from '@src/shared/productLinks';
import type { ShortcutStoreDeps } from '@src/shortcuts/store';
import type { EditableTile, PartCode, RowPart, StartPart, TileEditor } from '@src/start/part';
import type { ReviewAsk } from '@src/start/reviewAsk';
import type { StartState } from '@src/start/settings';
import type { SiteIcons } from '@src/start/siteIcons';
import type { WhatsNewArea } from '@src/start/whatsNew';
import type { ReactElement } from 'react';

const debug = createDebug('extension:start');

/** Settings → Start page (app/settings/catalog.ts names the tab `start`). */
const START_SETTINGS = `${SETTINGS_DESTINATION.hash}/start`;

/** A lazy part that brings words of its own waits for them in the page's language, so it never shows English first. */
const withWords = async <M,>(code: Promise<M>): Promise<M> => {
  const loaded = await code;
  await whenTextReady();
  return loaded;
};

// The «Pro» entry in the corner (app/shell/ProEntry.tsx): its chunk and the licence's host come after the first paint.
const StartProEntry = lazy(() =>
  withWords(import('../shell/ProEntry')).then(m => ({
    default: ({ host }: { host: ProHost }) => (
      <m.ProEntry host={host} className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'no-underline' })} />
    ),
  })),
);

// The «Pro» badge after the title (app/shell/ProBadge.tsx), the same way: after the first paint.
const StartProBadge = lazy(() =>
  withWords(import('../shell/ProBadge')).then(m => ({
    default: ({ host }: { host: ProHost }) => <m.ProBadge host={host} />,
  })),
);

// The form opens on a click only: its chunk loads then, not with the page.
const ShortcutForm = lazy(() => import('../start/ShortcutForm').then(m => ({ default: m.ShortcutForm })));

export interface StartPageProps {
  /** Whether a new tab is ours (the build's New Tab override): the field then also finds "A new tab opens". */
  newTab?: boolean;
  state: StartState;
  /** The optional permissions Chrome holds now. */
  held: ReadonlySet<string>;
  parts: readonly StartPart[];
  /** The parts' code on this page (src/start/part.ts, `partCode`). */
  code: PartCode;
  /** Where the user's shortcuts are kept (chrome.storage.local); absent: the page listens for none. */
  keys?: ShortcutStoreDeps;
  /** The licence's state, read after the first paint for the «Pro» entry and badge; absent: neither. */
  pro?: () => Promise<ProHost>;
  /**
   * Where the mark of an update is kept and the version that runs, for the line «Updated to {version} — what's new»
   * (src/start/whatsNew.ts); absent: no line.
   */
  news?: { area: WhatsNewArea; version: string };
  /** The build's links (src/shared/productLinks.ts); the line needs the one to what is new. */
  links?: ProductLinks;
  /** The one ask for a review (src/start/reviewAsk.ts), with the store the extension came from; absent: no line. */
  review?: ReviewAsk;
}

/**
 * Whether the line after an update is due — read after the first paint, only while the build has the link to what is
 * new — and how it is closed (its × or its link): the mark goes, the line too. `found`: what the reading said, kept
 * after the line is closed (undefined until it has read; false at once without the mark's place or the link).
 */
const useWhatsNew = (
  news: StartPageProps['news'],
  release: string | undefined,
): { due: boolean; found: boolean | undefined; close: () => void } => {
  const [found, setFound] = useState<boolean | undefined>(news && release ? undefined : false);
  const [due, setDue] = useState(false);
  useEffect(() => {
    if (!news || !release) return;
    let live = true;
    afterFirstPaint()
      .then(() => whatsNewDue(news.area, news.version))
      .then(read => {
        if (!live) return;
        setFound(read);
        setDue(read);
      })
      .catch(e => {
        debug.warn('read the line after an update', e);
        if (live) setFound(false);
      });
    return () => {
      live = false;
    };
  }, [news, release]);
  const close = (): void => {
    setDue(false);
    if (news) closeWhatsNew(news.area).catch(e => debug.warn('close the line after an update', e));
  };
  return { due, found, close };
};

/**
 * Whether the one ask for a review is due — after the first paint, once the line after an update has said it is not on
 * this page (it never shows on a page that showed that line, closed or not) — and its × and its link.
 */
const useReviewAsk = (
  review: ReviewAsk | undefined,
  whatsNew: boolean | undefined,
): { due: boolean; close: () => void; follow: () => void } => {
  const [due, setDue] = useState(false);
  useEffect(() => {
    if (!review?.store || whatsNew !== false) return;
    let live = true;
    afterFirstPaint()
      .then(() => review.due(false))
      .then(found => live && setDue(found))
      .catch(e => debug.warn('read the ask for a review', e));
    return () => {
      live = false;
    };
  }, [review, whatsNew]);
  const close = (): void => {
    setDue(false);
    review?.close().catch(e => debug.warn('close the ask for a review', e));
  };
  const follow = (): void => {
    setDue(false);
    review?.follow().catch(e => debug.warn('follow the ask for a review', e));
  };
  return { due, close, follow };
};

type Editing = { kind: 'add' } | { kind: 'edit'; id: string } | null;

/** A row the user fills by hand: its tiles, an edit button on each, the add tile and the form. */
const EditableRow = ({
  part,
  tiles,
  editor,
  state,
  icons,
}: {
  part: RowPart;
  tiles: Parameters<typeof TileRow>[0]['source'];
  editor: TileEditor;
  state: StartState;
  icons: SiteIcons;
}): ReactElement => {
  const [editing, setEditing] = useState<Editing>(null);
  // The tile removed last and its place: «Undo» puts it back while there is room, until the page is left.
  const [removed, setRemoved] = useState<{ tile: EditableTile; at: number } | null>(null);
  const list = editor.items(state);
  const save = (next: EditableTile[]): void => {
    editor.save(next).catch(e => debug.warn('save the tiles', e));
  };
  const index = editing?.kind === 'edit' ? list.findIndex(s => s.id === editing.id) : -1;
  const edited = index >= 0 ? list[index] : undefined;

  return (
    <TileRow
      id={part.id}
      title={part.title}
      source={tiles}
      state={state}
      icons={icons}
      empty={part.empty}
      onEdit={tile => setEditing({ kind: 'edit', id: tile.id })}
      extra={
        list.length < editor.max && (
          <li className="kit-tile-item">
            <button
              type="button"
              className="kit-tile kit-tile-add"
              aria-expanded={editing?.kind === 'add'}
              onClick={() => setEditing({ kind: 'add' })}>
              <span className="kit-tile-icon" aria-hidden="true">
                <PlusIcon />
              </span>
              <span className="kit-tile-title">{editor.addLabel}</span>
            </button>
          </li>
        )
      }>
      {editing && (editing.kind === 'add' || edited) && (
        <Suspense fallback={null}>
          <ShortcutForm
            key={editing.kind === 'edit' ? editing.id : 'add'}
            addLabel={editor.addLabel}
            shortcut={edited}
            canMoveLeft={index > 0}
            canMoveRight={index >= 0 && index < list.length - 1}
            onCancel={() => setEditing(null)}
            onSave={fields => {
              if (edited) save(list.map(s => (s.id === edited.id ? { ...s, ...fields } : s)));
              else save([...list, { id: crypto.randomUUID(), ...fields }]);
              setEditing(null);
            }}
            onRemove={() => {
              if (edited) setRemoved({ tile: edited, at: index });
              save(list.filter(s => s.id !== edited?.id));
              setEditing(null);
            }}
            onMove={step => {
              const next = [...list];
              const [moved] = next.splice(index, 1);
              next.splice(index + step, 0, moved);
              save(next);
            }}
          />
        </Suspense>
      )}
      {removed && list.length < editor.max && !list.some(s => s.id === removed.tile.id) && (
        <p className="kit-tile-row-note kit-tile-row-undo" role="status" data-tile-removed={removed.tile.id}>
          {START_TEXT.form.removed(removed.tile.title)}
          <button
            type="button"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
            onClick={() => {
              save([...list.slice(0, removed.at), removed.tile, ...list.slice(removed.at)]);
              setRemoved(null);
            }}>
            {START_TEXT.form.undo}
          </button>
        </p>
      )}
    </TileRow>
  );
};

/** A row's heading over a line: the permission was removed, or its code could not be loaded. */
const NoteRow = ({ part, children }: { part: RowPart; children: ReactElement | string }): ReactElement => (
  <section className="kit-tile-row" aria-labelledby={`start-row-${part.id}`} data-row={part.id}>
    <h2 id={`start-row-${part.id}`} className="kit-tile-row-title">
      {part.title}
    </h2>
    <p className="kit-tile-row-note">{children}</p>
  </section>
);

/**
 * A row whose code is on its way: its heading, and the room its tiles will take — as many invisible tiles as the state
 * says it will show (the grid wraps them as it will wrap the real ones), or one row's height when it cannot say.
 */
const ReservedRow = ({ part, count }: { part: RowPart; count?: number }): ReactElement => (
  <section className="kit-tile-row" aria-labelledby={`start-row-${part.id}`} data-row={part.id} aria-busy="true">
    <h2 id={`start-row-${part.id}`} className="kit-tile-row-title">
      {part.title}
    </h2>
    {count ? (
      <ul className="kit-tiles kit-tiles-reserved" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="kit-tile-item">
            <span className="kit-tile" />
          </li>
        ))}
      </ul>
    ) : (
      <div className="kit-tiles-waiting" />
    )}
  </section>
);

/** Resolves when the page is idle (or after a short wait where it never says so). */
const whenIdle = (): Promise<void> =>
  new Promise(resolve =>
    typeof requestIdleCallback === 'function'
      ? requestIdleCallback(() => resolve(), { timeout: 1000 })
      : setTimeout(resolve, 0),
  );

/**
 * Loads the code of the parts that are on — what the first frames show at once, the rest after the first paint when the
 * page is idle — and re-renders as each arrives (or fails). A part switched on later, here or on another page, loads
 * then. Returns a number that changes with every arrival.
 */
const usePartCode = (
  parts: readonly StartPart[],
  state: StartState,
  held: ReadonlySet<string>,
  code: PartCode,
): number => {
  const [arrived, bump] = useReducer((n: number) => n + 1, 0);
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let live = true;
    afterContentfulPaint()
      .then(whenIdle)
      .then(() => live && setIdle(true));
    return () => {
      live = false;
    };
  }, []);
  const due = partsToLoad(parts, state.settings, held, idle).filter(p => !code.loaded(p) && !code.failed(p));
  const key = due.map(p => p.id).join(' ');
  useEffect(() => {
    let live = true;
    for (const part of due)
      code.load(part).then(
        () => live && bump(),
        e => {
          debug.warn(`load the start page part ${part.id}`, e);
          if (live) bump();
        },
      );
    return () => {
      live = false;
    };
    // `due` is derived from `key` and what has arrived; the key names the parts to load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, code]);
  return arrived;
};

export const StartPage = ({
  newTab,
  state,
  held,
  parts,
  code,
  keys,
  pro,
  news,
  links = PRODUCT_LINKS,
  review,
}: StartPageProps): ReactElement => {
  const whatsNew = useWhatsNew(news, links.release);
  const reviewAsk = useReviewAsk(review, whatsNew.found);
  const store = review?.store;
  // The «Pro» entry: the licence's host once the page has painted and is idle — never before the field is up.
  const [proHost, setProHost] = useState<ProHost | null>(null);
  useEffect(() => {
    if (!pro) return;
    let live = true;
    afterContentfulPaint()
      .then(whenIdle)
      .then(() => pro())
      .then(host => live && setProHost(host))
      .catch(e => debug.warn('load the licence for the Pro entry', e));
    return () => {
      live = false;
    };
  }, [pro]);
  const arrived = usePartCode(parts, state, held, code);
  const context = useMemo(
    () => pageContext(parts, state.settings, held, code),
    // `arrived` changes when a part's code has arrived: the context then takes the code's members.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [parts, state.settings, held, code, arrived],
  );
  const rows = rowsInOrder(parts, state.settings)
    .map(part => ({ part, state: partState(part, state.settings, held) }))
    .filter(row => row.state !== 'off');

  // The settings, as places the field finds (app/settings/catalog.ts): a chunk of their own, after the first paint, so
  // the start route carries none of them. Until they are here the field finds the sections and tools as before.
  const [settings, setSettings] = useState<readonly Destination[]>([]);
  useEffect(() => {
    let live = true;
    afterFirstPaint()
      .then(() => withWords(import('../settings/catalog')))
      .then(m => {
        if (!live) return;
        // What the start page cannot know without the shell's chunk (the licence) is left out here; the palette has it.
        const has = { newTab: !!newTab, shell: true, editor: true, shortcuts: true, licence: false };
        setSettings(m.settingPlaces({ has }));
      })
      .catch(e => debug.warn('load the settings for the field', e));
    return () => {
      live = false;
    };
  }, [newTab]);
  const places = useMemo(() => (settings.length ? [...DESTINATIONS, ...settings] : DESTINATIONS), [settings]);

  // The field is drawn and listening: what the e2e check times a new tab to.
  useEffect(() => void performance.mark('start-ready'), []);

  // The user's shortcuts, after the first paint and from a chunk of their own: `find` focuses the field here.
  const find = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!keys) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    afterFirstPaint()
      .then(() => import('@src/shortcuts/startKeys'))
      .then(m => {
        if (cancelled) return;
        stop = m.listenStartKeys(keys, { go, find: () => find.current?.() }).stop;
      })
      .catch(e => debug.warn('listen for the shortcuts', e));
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [keys]);

  const row = (part: RowPart, rowState: 'on' | 'blocked'): ReactElement => {
    if (rowState === 'blocked')
      return (
        <NoteRow key={part.id} part={part}>
          <>
            {richText(START_TEXT.page.blocked(), { link: <a href={START_SETTINGS}>{START_TEXT.page.blockedLink}</a> })}
          </>
        </NoteRow>
      );
    const loaded = code.loaded(part);
    if (!loaded)
      return code.failed(part) ? (
        <NoteRow key={part.id} part={part}>
          {START_TEXT.page.failed}
        </NoteRow>
      ) : (
        <ReservedRow key={part.id} part={part} count={part.reserve?.(state, DESTINATIONS)} />
      );
    return loaded.editor ? (
      <EditableRow
        key={part.id}
        part={part}
        tiles={loaded.tiles}
        editor={loaded.editor}
        state={state}
        icons={context.siteIcons}
      />
    ) : (
      <TileRow
        key={part.id}
        id={part.id}
        title={part.title}
        source={loaded.tiles}
        state={state}
        icons={context.siteIcons}
        empty={part.empty}
      />
    );
  };

  return (
    <div className="kit-start" data-page="start">
      <main className="kit-start-main">
        <h1 className="kit-start-title">
          {product.name}
          {proHost && (
            <Suspense fallback={null}>
              <StartProBadge host={proHost} />
            </Suspense>
          )}
        </h1>
        <CommandField
          destinations={places}
          webSearch={context.webSearch}
          matcher={context.matcher}
          recogniser={context.recognise}
          recent={state.recent.used}
          findRef={find}
        />
        {rows.length ? (
          <div className="kit-tile-rows">{rows.map(r => row(r.part, r.state as 'on' | 'blocked'))}</div>
        ) : (
          <p className="kit-start-empty">
            {richText(START_TEXT.page.allOff(), { link: <a href={START_SETTINGS}>{SETTINGS_DESTINATION.title}</a> })}
          </p>
        )}
      </main>
      {/* After the field in the document, drawn top right: one Tab from the address bar lands on the field. */}
      <div className="kit-start-corner">
        {whatsNew.due && news && links.release && (
          <p className="kit-start-news" data-whats-new="">
            <span>
              {richText(START_TEXT.news.updated(news.version), {
                link: (
                  <a href={links.release} {...EXTERNAL} onClick={whatsNew.close}>
                    {START_TEXT.news.link}
                  </a>
                ),
              })}
            </span>
            <button
              type="button"
              className="kit-start-news-close"
              aria-label={START_TEXT.news.close}
              title={START_TEXT.news.close}
              onClick={whatsNew.close}>
              <XIcon aria-hidden="true" />
            </button>
          </p>
        )}
        {reviewAsk.due && store && (
          <p className="kit-start-news" data-review-ask={store.id}>
            <span>
              {richText(START_TEXT.review[store.id](product.name, STORE_NAMES[store.id]), {
                link: (
                  <a href={store.reviews} {...EXTERNAL} onClick={reviewAsk.follow}>
                    {START_TEXT.review.link}
                  </a>
                ),
              })}
            </span>
            <button
              type="button"
              className="kit-start-news-close"
              aria-label={START_TEXT.review.close}
              title={START_TEXT.review.close}
              onClick={reviewAsk.close}>
              <XIcon aria-hidden="true" />
            </button>
          </p>
        )}
        {proHost && (
          <Suspense fallback={null}>
            <StartProEntry host={proHost} />
          </Suspense>
        )}
        <a
          className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'no-underline' })}
          href={SETTINGS_DESTINATION.hash}>
          <SettingsIcon aria-hidden="true" />
          {SETTINGS_DESTINATION.title}
        </a>
      </div>
    </div>
  );
};
