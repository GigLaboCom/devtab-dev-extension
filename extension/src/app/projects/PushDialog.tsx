/**
 * Push (§6.9; IntelliJ's Push Commits window): what the companion says a push of the current branch would send —
 * `branch → remote/branch`, whether the push publishes the branch (sets its upstream; the window is then «Publish
 * branch»), the commits that go (at most 100, `git.outgoing`) — with Push and Cancel; while it runs, git's output as it streams and Cancel; then what came of it. Nothing is chosen here:
 * the remote, the branch and every flag are the companion's (second version: another branch, another remote, force).
 *
 * The push goes with what the window showed (`expect`: HEAD, the remote, the branch), so a repository that moved since
 * is refused (`stale-selection`) and read again rather than pushed unseen. The first push of a project to a remote is
 * the person's to allow, in the companion's own window (the page cannot answer it) — or, where the companion cannot
 * show one, in the terminal with the command it names; the window says so beforehand when `allowed` is false. Every
 * refusal is said in the page's words (./errors.ts) with the command the companion named for the terminal, verbatim,
 * and git's output where there is one. A push is never tried again by itself: one whose connection ended is said, not
 * repeated.
 *
 * The window is for the push out of the ordinary (D65): the first push to a remote, a branch to publish, a branch behind
 * its remote at the last fetch, a branch that goes by another name there, and «Commit and Push…». An ordinary push is
 * one click in the Commit view (./CommitPanel.tsx), which takes the words for what came of it from here.
 */
import { authorOf } from './CommitDialogs';
import { errorText, toneOf } from './errors';
import { Spinner } from './GitProgress';
import { WAIT_SAID_AFTER_MS } from './PathDialog';
import { SaidNote } from './SaidNote';
import { TEXT, formatTime, printable, terminalText } from './text';
import { isCompanionError } from '@src/projects/types';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Said } from './errors';
import type { Workspace } from './useWorkspace';
import type { Outgoing, PushResult } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface PushDialogProps {
  workspace: Workspace;
  open: boolean;
  onOpenChange(open: boolean): void;
  /** A push went: what came of it, said in the Commit view too. */
  onPushed?(said: string): void;
}

type Result = { tone: 'info' | 'success' | 'error'; said: Said; kind: string };

/** Codes after which what would be pushed is read again: the repository may differ from what the window showed. */
export const READ_AGAIN = new Set(['stale-selection', 'cancelled', 'push-rejected', 'push-timeout', 'not-running']);

/** Where a push goes, as people name it: the remote's host, or the remote's name when it has none (a local path). */
export const hostOf = (outgoing: Outgoing): string => printable(outgoing.host ?? outgoing.remote);

/** What came of a push, in the page's words: how many commits went where, and the branch published when it was. */
export const pushedText = (pushed: PushResult, outgoing: Outgoing): string =>
  [
    TEXT.push.pushed(pushed.pushed, hostOf(outgoing), printable(outgoing.branch)),
    pushed.setUpstream ? TEXT.push.upstreamSet(printable(`${outgoing.remote}/${outgoing.target}`)) : null,
  ]
    .filter(Boolean)
    .join(' ');

/** The last fetch's time as the page writes it; null: never; undefined: a companion that does not say. */
export const fetchedTime = (ms: number | null | undefined): string | null | undefined =>
  typeof ms === 'number' ? formatTime(ms) : ms;

/** The push of what `outgoing` showed, its output streamed. */
export const pushShown = (
  workspace: Workspace,
  outgoing: Outgoing & { headSha: string },
  signal: AbortSignal,
  onStream: (text: string) => void,
): Promise<PushResult> =>
  workspace.backend.call(
    'git.push',
    {
      project: workspace.project.id,
      expect: { headSha: outgoing.headSha, remote: outgoing.remote, branch: outgoing.branch },
    },
    { signal, onStream: part => onStream(part.text) },
  );

export const PushDialog = ({ workspace, open, onOpenChange, onPushed }: PushDialogProps): ReactElement => {
  const { backend, project } = workspace;
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [reading, setReading] = useState(false);
  const [running, setRunning] = useState(false);
  // The companion's window may be up: said once the push waited a moment without a word of output.
  const [long, setLong] = useState(false);
  const [output, setOutput] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const abort = useRef<AbortController | null>(null);
  const reads = useRef(0);

  /** What a push would send now; a refusal (no branch, no remote) is what the window says instead. */
  const read = useCallback(
    (keepResult: boolean) => {
      const mine = ++reads.current;
      setReading(true);
      if (!keepResult) setResult(null);
      backend.call('git.outgoing', { project: project.id }).then(
        next => {
          if (mine !== reads.current) return;
          setOutgoing(next);
          setReading(false);
        },
        (error: unknown) => {
          if (mine !== reads.current) return;
          setOutgoing(null);
          setReading(false);
          if (!keepResult) setResult({ tone: toneOf(error), said: errorText(error, 'push', project.id), kind: 'read' });
        },
      );
    },
    [backend, project.id],
  );

  useEffect(() => {
    if (!open) return;
    setOutput('');
    setOutgoing(null);
    read(false);
    // Closed: an answer still on its way is not shown (the counter only counts reads; it points at no node).
    const counter = reads;
    return () => {
      counter.current++;
    };
  }, [open, read]);

  // Leaving the project (or the page) while a push runs cancels it: nothing would be left to show what came of it.
  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    if (!running || output || outgoing?.allowed !== false) return setLong(false);
    const timer = setTimeout(() => setLong(true), WAIT_SAID_AFTER_MS);
    return () => clearTimeout(timer);
  }, [running, output, outgoing?.allowed]);

  const goes = outgoing ? outgoing.commits.length > 0 || outgoing.setUpstream : false;
  const done = result?.kind === 'pushed';
  const target = outgoing ? `${outgoing.remote}/${outgoing.target}` : '';
  // Kept while the window shows what came of the publishing, so its title does not change under it.
  const [publishes, setPublishes] = useState(false);
  useEffect(() => {
    if (outgoing && !done) setPublishes(outgoing.setUpstream);
  }, [outgoing, done]);

  const push = async (): Promise<void> => {
    if (!outgoing?.headSha || running) return;
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    setOutput('');
    setResult(null);
    let streamed = false;
    try {
      const shown = { ...outgoing, headSha: outgoing.headSha };
      const pushed = await workspace.activity.run(
        { label: TEXT.progress.push(printable(outgoing.remote)), method: 'git.push', abort: controller },
        () =>
          pushShown(workspace, shown, controller.signal, text => {
            streamed = true;
            setOutput(o => o + text);
          }),
      );
      const said = pushedText(pushed, shown);
      setResult({ tone: 'success', said: { text: said }, kind: 'pushed' });
      setOutgoing(o => (o ? { ...o, commits: [], more: false, setUpstream: false, upstream: target } : o));
      onPushed?.(said);
      workspace.refresh();
    } catch (error) {
      const code = isCompanionError(error) ? error.code : 'failed';
      const said = errorText(error, 'push', project.id);
      setResult({
        tone: code === 'cancelled' ? 'info' : toneOf(error),
        // Output already streamed is not shown twice.
        said: said.output && streamed ? { ...said, output: undefined } : said,
        kind: code,
      });
      if (READ_AGAIN.has(code)) {
        read(true);
        workspace.refresh();
      }
    } finally {
      setRunning(false);
      abort.current = null;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={next => {
        // A running push ends by Cancel only: a click beside the window or Escape does not stop it.
        if (!next && running) return;
        onOpenChange(next);
      }}>
      <DialogContent className="kit-projects-push" showCloseButton={!running}>
        <DialogHeader>
          <DialogTitle>{publishes ? TEXT.publishTitle : TEXT.pushTitle}</DialogTitle>
          <DialogDescription data-push-target="">
            {outgoing
              ? `${TEXT.push.target(printable(outgoing.branch), printable(target))}${
                  outgoing.host ? ` ${TEXT.push.host(printable(outgoing.host))}` : ''
                }`
              : reading
                ? TEXT.push.reading
                : ''}
          </DialogDescription>
        </DialogHeader>
        {outgoing && !done && (
          <>
            {outgoing.setUpstream && (
              <p className="kit-projects-part-hint" data-push="upstream">
                {`${TEXT.publishRow(printable(outgoing.branch), hostOf(outgoing))} ${TEXT.publishBody}`}
              </p>
            )}
            {!!outgoing.behindAtLastFetch && (
              <p className="kit-projects-part-hint" data-push="behind">
                {`${TEXT.behindRow(
                  outgoing.behindAtLastFetch,
                  hostOf(outgoing),
                  printable(outgoing.branch),
                  TEXT.fetchedAt(fetchedTime(workspace.state?.lastFetchMs)),
                )} ${TEXT.behindPull(outgoing.behindAtLastFetch)}`}{' '}
                <code className="kit-projects-command">{TEXT.pullCommand}</code>
              </p>
            )}
            {!outgoing.allowed && goes && (
              <p className="kit-projects-part-hint" data-push="first">
                {TEXT.push.firstTime(printable(outgoing.remote))}
              </p>
            )}
          </>
        )}
        {outgoing && outgoing.commits.length === 0 && !result && !outgoing.setUpstream && (
          <p className="kit-projects-part-hint" data-push="nothing">
            {TEXT.push.nothing}
          </p>
        )}
        {outgoing && outgoing.commits.length > 0 && (
          <>
            <p className="kit-projects-part-hint">{TEXT.push.commits(outgoing.commits.length, outgoing.more)}</p>
            <ul className="kit-projects-dialog-list" aria-label={TEXT.pushTitle}>
              {outgoing.commits.map(commit => (
                <li key={commit.sha} className="kit-projects-commit-row">
                  <code className="kit-projects-command">{printable(commit.short)}</code>
                  <span className="kit-projects-commit-summary">{printable(commit.summary)}</span>
                  <span className="kit-projects-item-meta">
                    {authorOf(commit)} · {formatTime(commit.timeMs)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {running && long && (
          <p className="kit-projects-note" data-request="awaiting-confirmation" role="status">
            {TEXT.push.awaiting}
          </p>
        )}
        {(running || output) && (
          <pre
            className="kit-projects-output"
            role="log"
            aria-live="polite"
            aria-label={TEXT.push.output}
            data-output="">
            {terminalText(output)}
          </pre>
        )}
        {result && <SaidNote said={result.said} tone={result.tone} kind={result.kind} />}
        <DialogFooter>
          <Button variant="outline" onClick={() => (running ? abort.current?.abort() : onOpenChange(false))}>
            {done && !running ? TEXT.push.close : TEXT.cancel}
          </Button>
          {!done && (
            <Button
              disabled={running || reading || !goes || (!!workspace.activity.busy && !running)}
              title={running ? undefined : (workspace.activity.busy ?? undefined)}
              data-going={running ? '' : undefined}
              onClick={() => void push()}>
              {running && <Spinner />}
              {running ? TEXT.push.pushing : publishes ? TEXT.publishRun : TEXT.pushRun}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
