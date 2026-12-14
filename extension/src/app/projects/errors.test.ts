/**
 * What every error code of the contract says on the page (./errors.ts): the page's own words by the code and its data,
 * never the companion's message; commands verbatim; a hook's output and every other string from the companion made
 * printable (S17).
 */
import { errorText } from './errors';
import { TEXT } from './text';
import { CONTRACT_ERRORS } from '@src/projects/api/types.gen';
import { CompanionError } from '@src/projects/types';
import { describe, expect, it } from 'vitest';
import type { ErrorCode } from '@src/projects/types';

const MESSAGE = 'THE COMPANION’S OWN ENGLISH <b>message</b>';
const said = (code: string, data?: Record<string, unknown>, context: Parameters<typeof errorText>[1] = 'write') =>
  errorText(new CompanionError(code as ErrorCode, MESSAGE, data), context, 'p_abcdefgh23');

/**
 * The codes a call of this page can meet: the terminal's (`since: "terminal"`) answer only `terminal.*`, which the
 * Terminal section calls with words of its own; the update's (`since: "update"`) only `update.*`, which Settings →
 * Projects & Companion calls with words of its own (src/app/settings/companion/Updates.tsx).
 */
const PROJECTS_ERRORS = Object.entries(CONTRACT_ERRORS)
  .filter(([, since]) => since !== 'terminal' && since !== 'update')
  .map(([code]) => code);

describe('errorText', () => {
  it('the terminal’s and the update’s codes are the only ones left to their sections', () => {
    expect(Object.keys(CONTRACT_ERRORS).filter(code => !PROJECTS_ERRORS.includes(code))).toEqual([
      'terminal-not-allowed',
      'terminal-unsafe-peer',
      'session-gone',
      'session-read-only',
      'too-many-sessions',
      'pty-failed',
      'reveal-unavailable',
      'browser-unavailable',
      'open-unavailable',
      'update-unavailable',
      'unsupported-image',
    ]);
  });

  it.each(PROJECTS_ERRORS)('%s: a sentence of the page’s own, not the companion’s message', code => {
    const { text } = said(code);
    expect(text.trim().length).toBeGreaterThan(5);
    expect(text).not.toContain(MESSAGE);
    expect(text).not.toMatch(/<b>/);
    // Not the catch-all: every code of the contract has words of its own.
    expect(text).not.toBe(TEXT.errors.other(code));
  });

  it('confirmation-unavailable: the command the companion sent, verbatim, with one sentence; requests-off its own', () => {
    expect(
      said('confirmation-unavailable', { reason: 'no-window', command: "cd '/a b' && devtab add" }, 'add'),
    ).toEqual({
      text: TEXT.errors.noWindow,
      command: "cd '/a b' && devtab add",
    });
    expect(said('confirmation-unavailable', { reason: 'requests-off', command: 'devtab resume-requests' })).toEqual({
      text: TEXT.errors.requestsOff,
      command: 'devtab resume-requests',
    });
    // A hostile command is shown, never acted: its control characters become visible symbols.
    expect(said('confirmation-unavailable', { command: 'devtab add\u001b[2J' }).command).toBe('devtab add␛[2J');
  });

  it('a push: every refusal of §6.9 its own sentence; the command only where the companion names one', () => {
    const P = TEXT.push;
    const push = (code: string, data?: Record<string, unknown>) => said(code, data, 'push');
    expect(push('push-rejected', { remote: 'origin', branch: 'main' })).toEqual({ text: P.rejected });
    expect(push('push-remote-rejected', { output: '! [remote rejected] main (protected)\u001b[0m' })).toEqual({
      text: P.remoteRejected,
      output: '! [remote rejected] main (protected)',
    });
    expect(push('push-auth-failed', { remote: 'origin', output: 'fatal: Authentication failed' })).toEqual({
      text: P.authFailed,
      output: 'fatal: Authentication failed',
    });
    expect(push('push-needs-input', { command: 'cd ~/fx/repo && git push origin main', output: 'Password:' })).toEqual({
      text: P.needsInput,
      command: 'cd ~/fx/repo && git push origin main',
      output: 'Password:',
    });
    expect(push('push-remote-ambiguous', { remotes: ['origin', 'mirror'], command: 'cd ~/r && git push x' })).toEqual({
      text: P.ambiguous('origin, mirror'),
      command: 'cd ~/r && git push x',
    });
    expect(push('push-remote-ambiguous', { remotes: [], command: 'cd ~/r && git remote add origin URL' }).text).toBe(
      P.noRemote,
    );
    expect(push('push-detached')).toEqual({ text: P.detached });
    expect(push('push-timeout', { afterMs: 300_000 }).text).toBe(P.timeout('5 minutes'));
    expect(push('push-network', { output: 'Could not resolve host' })).toEqual({
      text: P.network,
      output: 'Could not resolve host',
    });
    expect(push('hook-failed', { hook: 'pre-push', exitCode: 1, output: 'secret found' })).toEqual({
      text: P.hookFailed('pre-push'),
      output: 'secret found',
    });
    expect(push('hook-tool-missing', { hook: 'pre-push', tool: 'gitleaks', pathCapturedAt: null }).text).toContain(
      P.hookToolMissing('pre-push', 'gitleaks'),
    );
    // The first push: the companion's own command to allow it, or — when its window cannot show the address — to push.
    expect(
      push('confirmation-unavailable', { reason: 'no-window', command: 'cd ~/r && devtab push-allow origin' }),
    ).toEqual({
      text: P.noWindow,
      command: 'cd ~/r && devtab push-allow origin',
    });
    expect(
      push('confirmation-unavailable', { reason: 'not-shown', command: 'cd ~/r && devtab push-allow origin' }),
    ).toEqual({ text: P.notShown, command: 'cd ~/r && devtab push-allow origin' });
    expect(push('confirmation-declined').text).toBe(P.declined);
    expect(push('stale-selection', { paths: [] }).text).toBe(P.stale);
    expect(push('rate-limited', { retryAfterMs: 7_200 }).text).toBe(P.wait(8));
    expect(push('cancelled').text).toBe(P.cancelled);
    // Cut off on its way: not known whether it went, not tried again; never sent at all: not connected.
    expect(push('not-running', { interrupted: true }).text).toBe(P.interrupted);
    expect(push('not-running').text).toBe(TEXT.errors.notRunning);
    expect(said('not-running', { interrupted: true }, 'commit').text).toBe(TEXT.commitInterrupted);
    // Nothing the page made up: no command where the companion sent none.
    for (const code of ['push-rejected', 'push-auth-failed', 'push-network', 'push-detached', 'push-timeout'])
      expect(push(code).command).toBeUndefined();
  });

  it('the write policy: each rule its own sentence', () => {
    const rules = ['git-dir', 'symlink', 'read-only-file', 'git-filter', 'submodule', 'something-new'];
    const texts = rules.map(rule => said('protected-path', { rule }).text);
    expect(new Set(texts).size).toBe(rules.length);
    expect(said('not-encodable', { encoding: 'windows-1252' }).text).toContain('windows-1252');
    expect(said('disk-low', { freeBytes: 1024, floorBytes: 2 * 1024 * 1024 * 1024 }).text).toContain('2048.0 MiB');
    expect(said('too-many-files', { size: 2500, limit: 2000 }).text).toContain('2,500');
    expect(said('not-found', {}, 'add').text).toBe(TEXT.errors.addNotFound);
  });

  it('a hook’s failure: the output without a terminal’s escape sequences; what to do; the commands for Terminal', () => {
    const failed = said(
      'hook-failed',
      { hook: 'pre-commit', exitCode: 1, output: '\u001b[31merror\u001b[0m <x>' },
      'commit',
    );
    expect(failed.text).toBe('pre-commit stopped the commit. Nothing was committed; your message and checks are kept.');
    expect(failed.output).toBe('error <x>');
    const missing = said(
      'hook-tool-missing',
      { hook: 'pre-commit', tool: 'npx', output: 'npx: not found', pathCapturedAt: null },
      'commit',
    );
    expect(missing.text).toContain('did not find npx');
    expect(missing.commands).toEqual([
      'devtab env path-add --project p_abcdefgh23 <folder>',
      'devtab doctor --commit p_abcdefgh23',
    ]);
    expect(said('hook-timeout', { afterMs: 300_000 }, 'commit').text).toContain('5 minutes');
    expect(said('signing-failed', { output: 'gpg failed' }, 'commit').output).toBe('gpg failed');
    expect(said('operation-in-progress', { operation: 'rebase' }, 'commit').text).toContain('rebase is in progress');
    expect(said('identity-missing', {}, 'commit').command).toBe(TEXT.noIdentityCommand);
  });

  it('a commit’s other refusals: stale (files or HEAD), whole files only, nothing to commit, undo, busy', () => {
    expect(said('stale-selection', { paths: ['a'] }, 'commit').text).toBe(TEXT.staleSelection);
    expect(said('stale-selection', { paths: [] }, 'commit').text).toBe(TEXT.errors.staleHead);
    expect(said('hunks-unsupported', { reason: 'new-file', path: 'n.txt' }, 'commit').text).toBe(
      TEXT.errors.hunksUnsupported('n.txt', 'it is a new file'),
    );
    expect(said('nothing-selected', {}, 'commit').text).toBe(TEXT.errors.nothingSelected);
    for (const reason of ['moved', 'pushed', 'merge', 'root', 'detached'])
      expect(said('undo-unavailable', { reason }, 'undo').text).toBe(TEXT.errors.undoUnavailable[reason]);
    expect(said('rate-limited', { retryAfterMs: 2500 }, 'commit').text).toBe(TEXT.errors.gitBusy(3));
    expect(said('rate-limited', { retryAfterMs: 2500 }, 'save').text).toBe(TEXT.errors.rateLimited(3));
    expect(said('cancelled', {}, 'commit').text).toBe(TEXT.commitCancelled);
  });

  it('restoring a version and clearing the history (row 7.5): their own words where the code reads differently', () => {
    expect(said('conflict', { currentHash: 'f'.repeat(64) }, 'restore').text).toBe(TEXT.history.restoreConflict);
    expect(said('not-found', {}, 'restore').text).toBe(TEXT.history.pointGone);
    expect(said('not-encodable', { encoding: 'utf-16le' }, 'restore').text).toBe(
      TEXT.history.restoreNotEncodable('utf-16le'),
    );
    for (const code of ['secret-file', 'not-mine', 'disk-low', 'rate-limited', 'outside-project'])
      expect(said(code, {}, 'restore').text).toBe(said(code, {}, 'save').text);
    expect(said('protected-path', { rule: 'symlink' }, 'restore').text).toBe(TEXT.errors.protectedSymlink);
    expect(
      said('confirmation-unavailable', { reason: 'no-window', command: 'devtab history purge ~/fx/repo' }, 'purge'),
    ).toEqual({ text: TEXT.history.purgeNoWindow, command: 'devtab history purge ~/fx/repo' });
    expect(said('confirmation-unavailable', { reason: 'requests-off', command: 'x' }, 'purge').text).toBe(
      TEXT.errors.requestsOff,
    );
    expect(said('confirmation-declined', {}, 'purge').text).toBe(TEXT.errors.confirmationDeclined);
  });

  it('a fetch and a pull (D65 p. 7–8): each reason its own words, the remote named, the command where the companion names one', () => {
    const remote = { host: 'git.example.invalid', branch: 'main' };
    const as = (code: string, data: Record<string, unknown> | undefined, context: 'fetch' | 'pull') =>
      errorText(new CompanionError(code as ErrorCode, MESSAGE, data), context, 'p_abcdefgh23', remote);
    const F = TEXT.fetch;
    const fetchCommand = 'cd ~/fx/repo && git fetch origin';
    expect(
      as('fetch-failed', { reason: 'network', command: fetchCommand, output: 'fatal: unable to access' }, 'fetch'),
    ).toEqual({
      text: F.network('git.example.invalid'),
      output: 'fatal: unable to access',
    });
    expect(as('fetch-failed', { reason: 'auth', command: fetchCommand }, 'fetch').text).toBe(
      F.authFailed('git.example.invalid'),
    );
    expect(as('fetch-failed', { reason: 'needs-input', command: fetchCommand, output: 'Password:' }, 'fetch')).toEqual({
      text: F.needsInput,
      command: fetchCommand,
      output: 'Password:',
    });
    expect(as('fetch-failed', { reason: 'timeout', command: fetchCommand }, 'fetch').text).toBe(
      F.timeout(TEXT.durationMinutes(2)),
    );
    expect(
      as('fetch-failed', { reason: 'other', command: fetchCommand, output: 'fatal: x\u001b[0m' }, 'fetch'),
    ).toEqual({
      text: F.other('git.example.invalid'),
      command: fetchCommand,
      output: 'fatal: x',
    });
    expect(
      as(
        'fetch-unavailable',
        { reason: 'not-allowed', remote: 'origin', command: 'cd ~/fx/repo && devtab push-allow origin' },
        'fetch',
      ),
    ).toEqual({
      text: F.notAllowed,
      command: 'cd ~/fx/repo && devtab push-allow origin',
    });
    expect(
      as('fetch-unavailable', { reason: 'no-remote', remote: null, command: 'cd ~/fx/repo && git remote -v' }, 'fetch')
        .text,
    ).toBe(F.noRemote);
    expect(as('fetch-unavailable', { reason: 'address', command: fetchCommand }, 'fetch').text).toBe(F.address);
    expect(as('rate-limited', { retryAfterMs: 4_200 }, 'fetch').text).toBe(F.wait(5));
    expect(as('cancelled', {}, 'fetch').text).toBe(F.cancelled);
    const G = TEXT.pull;
    const command = 'cd ~/fx/repo && git pull --ff-only';
    const pull = (reason: string, data: Record<string, unknown> = {}) =>
      as('pull-unavailable', { reason, command, ...data }, 'pull');
    expect(pull('diverged')).toEqual({ text: G.diverged('main', 'git.example.invalid'), command });
    expect(pull('local-changes', { paths: ['a.txt', 'b\u001b.txt'] })).toEqual({
      text: G.wouldOverwrite('a.txt, b␛.txt'),
      command,
    });
    expect(pull('detached')).toEqual({ text: G.detached });
    expect(pull('no-upstream')).toEqual({ text: G.noUpstream('main'), command });
    expect(pull('operation').text).toBe(G.operation);
    expect(pull('filter').text).toBe(G.filter);
    expect(pull('too-many-files').text).toBe(G.tooManyFiles);
    expect(pull('a-new-reason')).toEqual({ text: G.other, command });
    expect(as('rate-limited', { retryAfterMs: 1000 }, 'pull').text).toBe(TEXT.errors.gitBusy(1));
    expect(as('not-running', { interrupted: true }, 'pull').text).toBe(G.interrupted);
    // A code the page has no words for yet still shows the command the companion named for a fetch or a pull.
    expect(as('brand-new-code', { command }, 'pull')).toEqual({ text: TEXT.errors.other('brand-new-code'), command });
    expect(said('brand-new-code', { command }).command).toBeUndefined();
  });

  it('a branch not changed (D73): each reason its own words, the files named, the command where one helps', () => {
    const B = TEXT.branches;
    const command = 'cd ~/fx/repo && git switch feature';
    const branch = (reason: string, data: Record<string, unknown> = {}) =>
      said('branch-unavailable', { reason, command, ...data }, 'branch');
    expect(branch('local-changes', { paths: ['a.txt', 'b\u001b.txt'], outside: 0 })).toEqual({
      text: B.refused('local-changes', 'a.txt, b␛.txt'),
      command,
    });
    expect(branch('local-changes', { paths: ['a.txt'], outside: 2 }).text).toBe(
      B.refused('local-changes', `a.txt, ${B.outside(2)}`),
    );
    for (const reason of ['not-found', 'exists', 'clash', 'worktree', 'not-merged', 'operation', 'filter'])
      expect(branch(reason), reason).toEqual({ text: B.refused(reason, ''), command });
    expect(branch('too-many-files').text).toBe(B.refused('too-many-files', ''));
    // Nothing to do in a terminal about these two.
    expect(branch('remote-name')).toEqual({ text: B.refused('remote-name', '') });
    expect(branch('current')).toEqual({ text: B.refused('current', '') });
    expect(branch('a-new-reason')).toEqual({ text: B.refused('other', ''), command });
    expect(said('brand-new-code', { command }, 'branch')).toEqual({
      text: TEXT.errors.other('brand-new-code'),
      command,
    });
  });

  it('an error of the page itself, and a code no contract has yet', () => {
    expect(errorText(new Error('boom'), 'read').text).toBe(TEXT.failed('boom'));
    expect(said('brand-new-code').text).toBe(TEXT.errors.other('brand-new-code'));
  });
});
