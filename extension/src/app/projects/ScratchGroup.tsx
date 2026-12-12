/**
 * The «Scratches» group on the Projects section's home (D34), next to the list of projects — as IntelliJ shows
 * «Scratches and Consoles» under the projects in its tree. A scratch is a file of no project.
 *
 * Making one is IntelliJ's «New Scratch File»: «New scratch…» (or its shortcut, from any page: D38) opens the page's
 * language popup (./LanguagePicker.tsx — all the editor's languages, the one the last scratch was made in offered and
 * chosen), then the scratch opens at once, named `scratch.<extension>` (`scratch_1`, … when taken); it is renamed
 * afterwards. The popup belongs to the page (ProjectsPage.tsx), so the shortcut opens the same one wherever it is
 * pressed; at the limit of scratches it says so and nothing is made. The list is by name, as a tree lists files; each
 * one has its delete button, which asks first.
 *
 * The list is the copy in this browser (D59), with the companion or without; it follows every change — this page's,
 * another tab's, the sync engine's. Under the title, one line per provider turned on says how the sync stands: synced
 * with the disk, the companion not connected (the changes go when it connects), Chrome sync's room; or that nothing is
 * turned on. A scratch a provider did not take, one of a provider's this browser could not take, and a conflict met
 * (the other version kept as a copy with a new name) are each a line. A provider not turned on that can be reached and
 * keeps scratches not here is counted, with «Turn on sync» — what D58's «Move here» became: the engine then brings them
 * here, nothing is moved by hand.
 *
 * A scratch's right click, Shift+F10 or menu key opens the page's own menu (D65), not Chrome's link menu: Open, Open
 * in new tab — the link's address in a tab of its own, as Chrome's menu did — and Delete… — the same question as its
 * button.
 *
 * The addresses are the Projects section's unless the host gives its own (`routes`, seam `ScratchRoutes`); a host that
 * keeps the scratches otherwise and has no Settings — the product site's page — says where they are kept (`about`) in
 * place of the extension's lines about sync.
 */
import { DeleteScratchDialog } from './DeleteScratchDialog';
import { sectionScratchRoutes } from './scratchRoutes';
import { TEXT, formatSize, formatTime, printable, scratchRefusal, syncReason } from './text';
import { labelOf } from '@src/compare/languages';
import { fileName } from '@src/projects/scratch/store';
import { Button } from '@workspace/ui/button';
import { useContextMenu } from '@workspace/ui/context-menu';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { KeyHint } from '../shell/sectionKeys';
import type { ScratchRoutes } from './scratchRoutes';
import type { ScratchesNow } from './useScratches';
import type { ProviderStatus } from '@src/projects/scratch/engine';
import type { ScratchInfo, ScratchList, ScratchProviderId } from '@src/projects/scratch/store';
import type { ReactElement } from 'react';

export interface ScratchGroupProps {
  /** The copy, the providers and how the sync stands (./useScratches.ts). */
  scratches: ScratchesNow;
  /** «New scratch…»: the page opens its language popup. */
  onNew(): void;
  /** The tooltip of «New scratch…» with its key now. */
  newHint?: KeyHint;
  /** Where a scratch is (seam `ScratchRoutes`); absent: the Projects section's addresses. */
  routes?: ScratchRoutes;
  /**
   * What the group says of where the scratches are kept, in place of the extension's lines (in this browser, no
   * companion needed; no sync turned on, Settings): a page that keeps them otherwise and has no Settings.
   */
  about?: string;
}

/** The line of one provider: how its sync stands now. */
const statusLine = (p: ProviderStatus): string | null => {
  const id = p.id as ScratchProviderId;
  if (id !== 'disk' && id !== 'sync') return null;
  if (p.state === 'waiting') return p.unavailable ? TEXT.scratchSync(id, p.unavailable) : null;
  if (p.state === 'failed') return TEXT.scratchSync(id, 'failed', { error: p.error ?? '' });
  if (p.state === 'synced' && p.room)
    return TEXT.scratchSync(id, 'syncedRoom', { used: formatSize(p.room.usedBytes), max: formatSize(p.room.maxBytes) });
  return TEXT.scratchSync(id, p.state);
};

export const ScratchGroup = ({
  scratches,
  onNew,
  newHint,
  routes: givenRoutes,
  about,
}: ScratchGroupProps): ReactElement => {
  const routes = useMemo(() => givenRoutes ?? sectionScratchRoutes(), [givenRoutes]);
  const { store, on, status, others, turnOn } = scratches;
  const [list, setList] = useState<ScratchList | null>(null);
  const [offers, setOffers] = useState<{ id: ScratchProviderId; count: number }[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ScratchInfo | null>(null);
  const [reads, setReads] = useState(0);
  const reload = useCallback(() => setReads(n => n + 1), []);
  useEffect(() => store.subscribe?.(reload), [store, reload]);

  useEffect(() => {
    let live = true;
    store.list().then(
      next => live && setList(next),
      () => live && setList({ scratches: [], lastLanguage: 'text' }),
    );
    return () => {
      live = false;
    };
  }, [store, reads]);

  // The scratches of a provider not turned on that are not here: offered to sync.
  useEffect(() => {
    let live = true;
    void Promise.all(
      others.map(async ({ id, provider }) => {
        try {
          const [remote, { items }] = await Promise.all([provider.list(), store.sync.state()]);
          const here = new Set(items.flatMap(e => [e.id, ...Object.values(e.links).map(l => l?.remoteId)]));
          return { id, count: remote.filter(r => !here.has(r.id)).length };
        } catch {
          return { id, count: 0 };
        }
      }),
    ).then(counted => live && setOffers(counted.filter(c => c.count > 0)));
    return () => {
      live = false;
    };
  }, [others, store, reads]);

  const remove = async (scratch: ScratchInfo): Promise<void> => {
    setDeleting(null);
    const done = await store.remove(scratch.id);
    setProblem(done.ok ? null : scratchRefusal(done.refused));
  };

  // A scratch's own menu (D65).
  const menu = useContextMenu(target => {
    const id = target.closest<HTMLElement>('[data-scratch]')?.dataset.scratch;
    const scratch = list?.scratches.find(s => s.id === id);
    if (!scratch) return null;
    return [
      {
        id: 'open',
        label: TEXT.menu.open,
        onSelect: () => routes.go(routes.scratch(scratch.id)),
      },
      {
        id: 'open-in-new-tab',
        label: TEXT.menu.openInNewTab,
        onSelect: () => {
          const address = new URL(routes.scratch(scratch.id), window.location.href);
          window.open(address.href, '_blank', 'noopener');
        },
      },
      'separator',
      { id: 'delete', label: TEXT.deleteScratch, destructive: true, onSelect: () => setDeleting(scratch) },
    ];
  }, TEXT.menu.scratches);

  const shown = status.providers.filter(p => p.id === 'disk' || p.id === 'sync');
  return (
    <section className="kit-projects-home-part" aria-labelledby="scratches-title" data-scratch-sync-on={on?.join(',')}>
      <h2 id="scratches-title" className="kit-projects-part-title">
        {TEXT.scratchesTitle}
      </h2>
      <p className="kit-projects-part-hint">{about ?? (store.keeps ? TEXT.scratchesHint : TEXT.scratchesNotKept)}</p>
      {on?.length === 0 && about === undefined && (
        <p className="kit-projects-part-hint" data-scratch-sync="">
          {TEXT.scratchesOnlyHere}
        </p>
      )}
      {shown.map(p => {
        const line = statusLine(p);
        const id = p.id as 'disk' | 'sync';
        return (
          <div key={p.id} data-scratch-sync={p.id} data-state={p.state} data-unavailable={p.unavailable}>
            {line && (
              <p className="kit-projects-part-hint" role="status">
                {line}
              </p>
            )}
            {p.notThere.map(n => (
              <p key={`there:${n.id}`} className="kit-projects-note" data-tone="error" data-not-there={n.id}>
                {TEXT.scratchNotThere(id, printable(fileName(n)), syncReason(n.refused, 'there'))}
              </p>
            ))}
            {p.notHere.map(n => (
              <p key={`here:${fileName(n)}`} className="kit-projects-note" data-tone="error" data-not-here="">
                {TEXT.scratchNotHere(id, printable(fileName(n)), syncReason(n.refused, 'here'))}
              </p>
            ))}
          </div>
        );
      })}
      {status.conflicts.slice(-3).map(c => (
        <p key={`${c.atMs}:${fileName(c.copy)}`} className="kit-projects-note" data-tone="success" data-conflict="">
          {TEXT.scratchConflictCopy(printable(fileName(c.scratch)), printable(fileName(c.copy)))}
        </p>
      ))}
      <div className="kit-projects-scratch-new">
        <Button size="sm" aria-haspopup="dialog" disabled={!list} onClick={onNew} {...newHint}>
          <PlusIcon aria-hidden="true" />
          {TEXT.newScratch}
        </Button>
      </div>
      {offers.map(offer => (
        <div key={offer.id} className="kit-projects-scratch-elsewhere" data-scratches-in={offer.id}>
          <span className="kit-projects-part-hint">{TEXT.scratchesNotShown(offer.count, offer.id)}</span>
          <Button
            size="sm"
            variant="outline"
            title={TEXT.turnOnScratchSyncTitle(offer.id)}
            onClick={() => turnOn(offer.id)}>
            {TEXT.turnOnScratchSync}
          </Button>
        </div>
      ))}
      {problem && (
        <p className="kit-projects-note" data-tone="error" role="status">
          {problem}
        </p>
      )}
      {list && list.scratches.length === 0 && <p className="kit-projects-part-hint">{TEXT.noScratches}</p>}
      {list && list.scratches.length > 0 && (
        <ul className="kit-projects-list" aria-label={TEXT.scratchesTitle} {...menu.area}>
          {list.scratches.map(scratch => {
            const name = printable(fileName(scratch));
            return (
              <li key={scratch.id} className="kit-projects-scratch" data-scratch={scratch.id}>
                <a className="kit-projects-item" href={routes.scratch(scratch.id)} data-language={scratch.language}>
                  <span className="kit-projects-item-name">{name}</span>
                  <span className="kit-projects-item-path">{labelOf(scratch.language)}</span>
                  <span className="kit-projects-item-meta">{TEXT.scratchEdited(formatTime(scratch.updatedMs))}</span>
                </a>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={TEXT.deleteScratchOf(name)}
                  title={TEXT.deleteScratchOf(name)}
                  onClick={() => setDeleting(scratch)}>
                  <Trash2Icon aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {menu.menu}
      <DeleteScratchDialog
        scratch={deleting}
        synced={!!on?.length}
        onCancel={() => setDeleting(null)}
        onDelete={s => void remove(s)}
      />
    </section>
  );
};
