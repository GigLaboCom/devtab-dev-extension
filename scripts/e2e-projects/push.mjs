// «Projects»: push (the companion's specification §6.9, §12 row 6а.3), in the built extension against the fake host
// (./fake-host.mjs, the scripted companion of ./companion.mjs), run by scripts/e2e-projects.mjs: the push window on the
// companion's data — the branch and where it goes, «Publish branch» while it is not on the remote, the commits that go
// —; the first push without the person's permission (the companion's command for the terminal; its window that cannot
// show the address; its window answered yes and no); every refusal of §6.9 in the page's words, with the command only
// where the companion names one; a detached HEAD and no remote said by the Commit view's push line; Cancel while it
// runs; the push that goes, its output streamed; «Commit and Push…» from the menu by the commit button; the ordinary
// push in one click, without the window (D65); «you» for the person's own commits; «Check for new commits» on the click
// only, the commits it brought, «Pull» (a fast-forward), a fetch that does not reach the remote and a pull refused for
// a changed file (D65 p. 7–8); a new secret file locked and unchecked; a read-only project and a companion without push
// (one line, nothing asked). The remote is the scripted companion's: nothing
// leaves the machine. Screenshots of the new states, light and dark, wide and narrow.

/* global document, window -- page.evaluate callbacks run in the page */

const PROJECT = 'p_abcdefgh23';

/** The four looks of one state: light and dark, wide and narrow (the page follows the system's scheme). */
const shotsOf = (page, shoot, sleep) => async name => {
  for (const [scheme, width] of [
    ['light', 1440],
    ['light', 860],
    ['dark', 1440],
    ['dark', 860],
  ]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width, height: 900 });
    await sleep(350);
    await shoot(page, `projects-${name}-${scheme}-${width === 1440 ? 'wide' : 'narrow'}.png`);
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await sleep(200);
};

export const runCompanionPush = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const shots = shotsOf(page, shoot, sleep);
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && (!method || r.method === method));
  const settle = () => sleep(250);
  /** A new host with this mode: the page's port is lost and won back from a host started after it. */
  const restart = async mode => {
    setMode(mode);
    const before = logOf().filter(r => r.event === 'start').length;
    command({ exit: true });
    for (let i = 0; i < 100 && logOf().filter(r => r.event === 'start').length <= before; i++) await sleep(100);
    await sleep(300);
    await waitState(page, 'ready');
  };
  const go = async hash => {
    await page.evaluate(h => (window.location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  const commit = page.getByRole('region', { name: 'Commit' });
  const showCommit = async () => {
    const commitSwitch = page
      .locator('.kit-projects-switches')
      .getByRole('button', { name: /^Commit/ })
      .and(page.locator('[aria-pressed]'));
    if ((await commitSwitch.getAttribute('aria-pressed')) !== 'true') await commitSwitch.click();
    await commit.waitFor({ timeout: 10_000 });
  };
  // «Publish branch» while the branch is not on the remote, «Push» after.
  const dialog = page.getByRole('dialog', { name: /^(Push|Publish branch)$/ });
  const pushButton = dialog.getByRole('button', { name: /^(Push|Publish branch)$/ });
  const pushLine = commit.locator('[data-push-line]');
  /** The push window, opened from the Commit view's push line, once it shows where the branch goes. */
  const openPush = async () => {
    await showCommit();
    await pushLine.getByRole('button').first().click();
    await dialog.locator('[data-push-target]').filter({ hasText: '→' }).waitFor({ timeout: 10_000 });
  };
  const closePush = async () => {
    // The footer's first button: Cancel, or Close once pushed (the window's own close button has that name too).
    await dialog.locator('[data-slot="dialog-footer"] button').first().click();
    await dialog.waitFor({ state: 'detached', timeout: 5_000 });
  };
  /** What the window said last: its sentence, the command for the terminal, git's output (null where none). */
  const saidOf = async kind => {
    const note = dialog.locator(kind ? `[data-said="${kind}"]:not([data-old])` : '[data-said]:not([data-old])').last();
    await note.waitFor({ timeout: 15_000 });
    return note.evaluate(el => ({
      kind: el.getAttribute('data-said'),
      tone: el.getAttribute('data-tone'),
      text: el.querySelector('.kit-projects-said-text')?.textContent ?? '',
      command: el.querySelector('[data-command]')?.textContent ?? null,
      output: el.querySelector('pre')?.textContent ?? null,
    }));
  };
  /** Push once and wait for what it says (a note made after the click, not the one before it). */
  const pushAndSay = async kind => {
    await page.waitForFunction(
      () => {
        const d = document.querySelector('[role="dialog"]');
        const b = [...(d?.querySelectorAll('button') ?? [])].find(x =>
          ['Push', 'Publish branch'].includes(x.textContent.trim()),
        );
        return b && !b.disabled;
      },
      null,
      { timeout: 10_000 },
    );
    await dialog.evaluate(d => d.querySelectorAll('[data-said]').forEach(n => n.setAttribute('data-old', '')));
    await pushButton.click();
    const fresh = kind ? `[data-said="${kind}"]:not([data-old])` : '[data-said]:not([data-old])';
    await dialog.locator(fresh).waitFor({ timeout: 20_000 });
    return saidOf(kind);
  };

  // A companion of its own for push: pushes and fetches without waiting between them (the push's interval is checked
  // once, below).
  await restart({ mode: 'normal', limits: { minPushIntervalMs: 0, minFetchIntervalMs: 0 } });
  await go(`#/projects/${PROJECT}`);

  // ---- the window on the companion's data ------------------------------------------------------------------------------
  let mark = logOf().length;
  await openPush();
  const shown = {
    target: await dialog.locator('[data-push-target]').innerText(),
    upstream: await dialog.locator('[data-push="upstream"]').innerText(),
    first: await dialog.locator('[data-push="first"]').innerText(),
    commits: await dialog.locator('.kit-projects-commit-summary').allInnerTexts(),
    outgoing: calls(mark, 'git.outgoing').length,
  };
  check(
    'push: «Publish branch» opens the window: the branch → remote/branch, what publishing does, the first push’s permission, the commits that go (git.outgoing)',
    shown.target === 'main → origin/main' &&
      shown.upstream === 'main isn’t on origin yet. This push creates it there and links the two.' &&
      shown.first.includes('first push of this project to origin') &&
      JSON.stringify(shown.commits) === JSON.stringify(['Second commit', 'First commit']) &&
      shown.outgoing >= 1,
    JSON.stringify(shown),
  );
  await shots('push-window');

  // ---- the first push: no window → the companion's command to allow it ------------------------------------------------
  mark = logOf().length;
  const noWindow = await pushAndSay('confirmation-unavailable');
  const sentPush = calls(mark, 'git.push')[0]?.params;
  check(
    'push: the first push without the companion’s window — said calmly, with the companion’s own `devtab push-allow` command',
    noWindow.tone === 'info' &&
      noWindow.text.includes('Allow pushes of this project to this remote in the terminal') &&
      noWindow.command === 'cd ~/fx/repo && devtab push-allow origin' &&
      sentPush?.expect?.remote === 'origin' &&
      sentPush?.expect?.branch === 'main' &&
      /^[0-9a-f]{40}$/.test(sentPush?.expect?.headSha ?? ''),
    `${JSON.stringify(noWindow)}; ${JSON.stringify(sentPush)}`,
  );
  await shots('push-allow-command');

  // ---- the window cannot show the remote's address: allow it in the terminal, the companion's command ----------------
  command({ confirm: 'not-shown' });
  await settle();
  const notShown = await pushAndSay('confirmation-unavailable');
  check(
    'push: the companion’s window cannot show the address (`not-shown`) — the page says so and shows only the companion’s command',
    notShown.text.includes('cannot show plainly') && notShown.command === 'cd ~/fx/repo && devtab push-allow origin',
    JSON.stringify(notShown),
  );

  // ---- the companion's window: no, then (later) yes ---------------------------------------------------------------------
  command({ confirm: 'no' });
  await settle();
  const declined = await pushAndSay('confirmation-declined');
  check(
    'push: declined in the companion’s window — nothing pushed, said',
    declined.text === 'The push was not allowed in the companion’s window. Nothing was pushed.',
    JSON.stringify(declined),
  );

  // ---- every refusal of §6.9, the person having allowed pushes -----------------------------------------------------------
  command({ confirm: 'unavailable' });
  command({ allowPush: true });
  await settle();
  const refusals = [
    [
      'push-rejected',
      { remote: 'origin', branch: 'main' },
      ['To file://~/fx/remote.git\n'],
      'Pull in the terminal',
      null,
      false,
    ],
    [
      'push-remote-rejected',
      { output: ' ! [remote rejected] main -> main (protected branch hook declined)\n' },
      [],
      'The remote refused the push',
      null,
      true,
    ],
    [
      'push-auth-failed',
      { remote: 'origin', output: 'fatal: Authentication failed for https://***@git.example.invalid/x.git\n' },
      [],
      'did not accept the credentials',
      null,
      true,
    ],
    [
      'push-needs-input',
      { command: 'cd ~/fx/repo && git push --set-upstream origin main', output: 'fatal: could not read Username\n' },
      [],
      'The page never answers those',
      'cd ~/fx/repo && git push --set-upstream origin main',
      true,
    ],
    [
      'push-network',
      { output: 'ssh: Could not resolve hostname git.example.invalid\n' },
      [],
      'could not be reached',
      null,
      true,
    ],
    [
      'hook-failed',
      { hook: 'pre-push', exitCode: 1, output: 'pre-push: a secret in src/app.txt\n' },
      ['pre-push: a secret in src/app.txt\n'],
      'pre-push stopped the push. Nothing was pushed.',
      null,
      false,
    ],
    [
      'hook-tool-missing',
      { hook: 'pre-push', tool: 'gitleaks', output: 'gitleaks: command not found\n', pathCapturedAt: null },
      [],
      'pre-push did not find gitleaks. Nothing was pushed.',
      `devtab env path-add --project ${PROJECT} <folder>`,
      true,
    ],
    ['push-timeout', { afterMs: 300_000 }, [], 'ran longer than 5 minutes', null, false],
    ['stale-selection', { paths: [] }, [], 'changed since this window read them', null, false],
    ['rate-limited', { retryAfterMs: 8_000 }, [], 'Push again in 8 s.', null, false],
    ['paused', undefined, [], 'paused writing', 'devtab resume', false],
  ];
  const results = [];
  for (const [code, data, stream, words, wantedCommand, outputSaid] of refusals) {
    command({ failNext: { method: 'git.push', code, data, stream, pauseMs: 20 } });
    await settle();
    const said = await pushAndSay(code);
    const streamed = stream.length ? await dialog.locator('[data-output]').innerText() : '';
    results.push([
      code,
      said.text.includes(words) &&
        said.command === wantedCommand &&
        (outputSaid ? said.output !== null && said.output.trim() === data.output.trim() : said.output === null) &&
        (!stream.length || streamed.includes(stream[0].trim())),
      said,
    ]);
    if (code === 'push-needs-input') await shots('push-needs-input');
    if (code === 'hook-failed') await shots('push-hook-failed');
  }
  check(
    'push: every refusal of §6.9 in the page’s words — the command only where the companion names one, git’s output where it sent one, the streamed output kept',
    results.every(([, ok]) => ok),
    results
      .filter(([, ok]) => !ok)
      .map(([c, , s]) => `${c}: ${JSON.stringify(s)}`)
      .join(' | ') || `${results.length} refusals`,
  );

  // ---- no branch to push, no remote: what git.outgoing answers, said by the push line; no push -----------------------------
  const outgoingRefusals = [];
  for (const [code, data, words, wantedCommand] of [
    ['push-detached', undefined, 'You’re not on a branch', null],
    [
      'push-remote-ambiguous',
      { remotes: ['origin', 'mirror'], command: 'cd ~/fx/repo && git push --set-upstream REMOTE main' },
      'nothing chooses one of the remotes (origin, mirror)',
      'cd ~/fx/repo && git push --set-upstream REMOTE main',
    ],
  ]) {
    if (await dialog.count()) await closePush();
    command({ failNext: { method: 'git.outgoing', code, data } });
    await settle();
    await showCommit();
    await commit.getByRole('button', { name: 'Refresh' }).click();
    const note = commit.locator('[data-said="push-refused"]');
    // The line of the refusal before is replaced when the new answer comes.
    await note
      .filter({ hasText: words })
      .waitFor({ timeout: 10_000 })
      .catch(() => undefined);
    const said = await note.evaluate(el => ({
      text: el.querySelector('.kit-projects-said-text')?.textContent ?? '',
      command: el.querySelector('[data-command]')?.textContent ?? null,
    }));
    outgoingRefusals.push([
      code,
      said.text.includes(words) && said.command === wantedCommand && (await pushLine.count()) === 0,
      said,
    ]);
    if (code === 'push-remote-ambiguous') await shots('push-refused');
  }
  check(
    'push: a detached HEAD and a remote no rule chooses, as git.outgoing answers — said by the push line, with the companion’s command, no push',
    outgoingRefusals.every(([, ok]) => ok),
    JSON.stringify(outgoingRefusals),
  );
  // Read again: the line is back.
  await commit.getByRole('button', { name: 'Refresh' }).click();
  await pushLine.waitFor({ timeout: 10_000 });

  // ---- Cancel while it runs: the push stops; a click beside the window does not stop it ---------------------------------
  await openPush();
  command({
    failNext: {
      method: 'git.push',
      code: 'push-timeout',
      data: { afterMs: 300_000 },
      stream: ['Enumerating objects: 7, done.\n'],
      hang: true,
      pauseMs: 20,
    },
  });
  await settle();
  mark = logOf().length;
  await pushButton.click();
  await dialog.locator('[data-output]').filter({ hasText: 'Enumerating objects' }).waitFor({ timeout: 10_000 });
  await page.keyboard.press('Escape');
  await sleep(300);
  const stillOpen = await dialog.isVisible();
  await shots('push-running');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  const cancelled = await saidOf('cancelled');
  const cancelFrames = logOf()
    .slice(mark)
    .filter(r => r.event === 'in' && r.type === 'cancel').length;
  check(
    'push: while it runs Escape does not close the window; Cancel sends `cancel`, the push stops, said, what is to push read again',
    stillOpen && cancelFrames === 1 && cancelled.text.includes('The push was cancelled'),
    `${stillOpen}; ${cancelFrames} cancel frame(s); ${JSON.stringify(cancelled)}`,
  );

  // ---- the push that goes: output streamed, the upstream set --------------------------------------------------------------
  mark = logOf().length;
  const pushed = await pushAndSay('pushed');
  const pushedOutput = await dialog.locator('[data-output]').innerText();
  const closeShown = await dialog.getByRole('button', { name: 'Close', exact: true }).count();
  await shots('push-done');
  await closePush();
  await sleep(500);
  const pushLeft = await pushLine.count();
  const strip = await commit.locator('[data-last="pushed"]').innerText();
  check(
    'push: it goes — git’s output streamed in a live region, «Pushed 2 commits to origin (main)», the branch published; said in the strip, no push line left',
    pushed.tone === 'success' &&
      pushed.text === 'Pushed 2 commits to origin (main). The branch is published as origin/main.' &&
      strip.includes(pushed.text) &&
      pushedOutput.includes('[new branch]') &&
      closeShown >= 1 &&
      pushLeft === 0 &&
      calls(mark, 'git.push').length === 1,
    `${JSON.stringify(pushed)}; ${pushedOutput.replace(/\n/g, ' / ')}; push line ${pushLeft}; ${strip}`,
  );

  // ---- «Commit and Push…»: the commit, then the window with the new commit ------------------------------------------------
  await showCommit();
  await commit.getByRole('group', { name: 'Changes' }).waitFor({ timeout: 10_000 });
  await commit.getByPlaceholder('Commit message').fill('Push from the page');
  await commit.getByRole('button', { name: 'More ways to commit' }).click();
  await page.getByRole('menuitem', { name: 'Commit and Push…' }).click();
  // The window comes up over the view (which is then hidden from the accessibility tree): the strip by its attribute.
  await page
    .locator('[data-last="committed"]')
    .filter({ hasText: 'Committed “Push from the page” to main.' })
    .waitFor({ timeout: 15_000 });
  await dialog.locator('[data-push-target]').filter({ hasText: '→' }).waitFor({ timeout: 10_000 });
  const afterCommit = {
    commits: await dialog.locator('.kit-projects-commit-summary').allInnerTexts(),
    authors: await dialog.locator('.kit-projects-commit-row .kit-projects-item-meta').allInnerTexts(),
    upstream: await dialog.locator('[data-push="upstream"]').count(),
  };
  const second = await pushAndSay('pushed');
  check(
    'push: «Commit and Push…» (the menu by the commit button) commits, then opens the window with the new commit (the branch already published, «you» for its author) and pushes it',
    JSON.stringify(afterCommit.commits) === JSON.stringify(['Push from the page']) &&
      afterCommit.authors[0]?.startsWith('you · ') &&
      afterCommit.upstream === 0 &&
      second.text === 'Pushed 1 commit to origin (main).',
    `${JSON.stringify(afterCommit)}; ${second.text}`,
  );
  await closePush();

  // ---- the ordinary push: one click in the Commit view, no window, what came of it in the strip -----------------------------
  command({ changeOnDisk: { project: PROJECT, path: 'src/app.txt', text: 'Changed for one click.\n' } });
  await settle();
  await commit.getByRole('checkbox', { name: 'src/app.txt' }).waitFor({ timeout: 10_000 });
  await commit.getByPlaceholder('Commit message').fill('One click');
  await commit.locator('[data-commit]').click();
  await commit.getByText('Committed “One click” to main.').waitFor({ timeout: 15_000 });
  await pushLine.filter({ hasText: '↑ 1 commit to push to origin' }).waitFor({ timeout: 10_000 });
  await shots('push-line');
  mark = logOf().length;
  await pushLine.getByRole('button', { name: 'Push', exact: true }).click();
  const oneClick = commit.locator('[data-last="pushed"]');
  await oneClick.waitFor({ timeout: 15_000 });
  const ordinary = {
    strip: await oneClick.innerText(),
    window: await dialog.count(),
    pushes: calls(mark, 'git.push').length,
    outgoing: calls(mark, 'git.outgoing').length,
  };
  check(
    'push: the ordinary push (the branch on the remote, pushes allowed, not behind) is one click — no window, said in the strip',
    ordinary.strip.startsWith('Pushed 1 commit to origin (main).') && ordinary.window === 0 && ordinary.pushes === 1,
    JSON.stringify(ordinary),
  );

  // ---- fetch on the click only, then Pull — a fast-forward (D65 p. 7–8) ------------------------------------------------------
  const fetchLine = commit.locator('[data-fetch-line]');
  const behindRow = commit.locator('[data-said="behind"]');
  /** Clicks «Check for new commits» where it stands, and waits for a word made after the click. */
  const fetchAndSay = async where => {
    await commit.evaluate(c =>
      c.querySelectorAll('[data-fetched], [data-said]').forEach(n => n.setAttribute('data-old', '')),
    );
    await where.getByRole('button', { name: 'Check for new commits' }).click();
    const fresh = commit.locator('[data-fetched]:not([data-old]), [data-said^="fetch-"]:not([data-old])').first();
    await fresh.waitFor({ timeout: 15_000 });
    return (await fresh.locator('.kit-projects-said-text').count())
      ? fresh.locator('.kit-projects-said-text').innerText()
      : fresh.innerText();
  };
  await fetchLine.waitFor({ timeout: 10_000 });
  mark = logOf().length;
  const never = await fetchLine.locator('.kit-projects-push-line-text').innerText();
  command({
    pushElsewhere: {
      project: PROJECT,
      commits: [
        { message: 'Add the remote’s note', author: 'Someone Else', files: { 'remote.txt': 'from the remote\n' } },
      ],
    },
  });
  await settle();
  const asked = calls(mark, 'git.fetch').length;
  const came = await fetchAndSay(fetchLine);
  await behindRow.waitFor({ timeout: 10_000 });
  const behindText = await behindRow.locator('.kit-projects-said-text').innerText();
  await shots('fetch-behind');
  check(
    'fetch: nothing asked before the click («never fetched»); «Check for new commits» fetches once and says what came; the line counts it, as of that fetch',
    asked === 0 &&
      never === 'origin wasn’t checked for new commits yet.' &&
      came === 'Checked origin: 1 new commit on main.' &&
      /^↓ origin has 1 new commit on main \(as of your last fetch, [^)]+\)\.$/.test(behindText) &&
      calls(mark, 'git.fetch').length === 1,
    `${never}; ${came}; ${behindText}`,
  );
  mark = logOf().length;
  await behindRow.getByRole('button', { name: 'Pull', exact: true }).click();
  const pulledStrip = commit.locator('[data-last="pulled"]');
  await pulledStrip.waitFor({ timeout: 15_000 });
  await fetchLine.waitFor({ timeout: 10_000 });
  const pulled = {
    strip: await pulledStrip.innerText(),
    behind: await behindRow.count(),
    line: await fetchLine.locator('.kit-projects-push-line-text').innerText(),
    pulls: calls(mark, 'git.pull').length,
    params: calls(mark, 'git.pull')[0]?.params ?? null,
  };
  await shots('pull-done');
  check(
    'pull: «Pull» (nothing of its own to push) fast-forwards once, said in the strip; no line of new commits left, nothing new as of the fetch',
    pulled.strip.startsWith('Pulled 1 commit from origin into main.') &&
      pulled.behind === 0 &&
      /^Nothing new on origin as of your last fetch, .+\.$/.test(pulled.line) &&
      pulled.pulls === 1,
    JSON.stringify(pulled),
  );
  // A fetch that does not reach the remote: one line, «Check again» beside it.
  command({
    failNext: {
      method: 'git.fetch',
      code: 'fetch-failed',
      data: { reason: 'network', output: 'fatal: unable to access' },
    },
  });
  await settle();
  const unreached = await fetchAndSay(fetchLine);
  const again = await commit
    .locator('[data-said="fetch-fetch-failed"]')
    .getByRole('button', { name: 'Check again' })
    .count();
  await shots('fetch-failed');
  check(
    'fetch: the remote not reached — one line in the page’s words with git’s output, «Check again» beside it',
    unreached === 'origin could not be reached. Nothing was fetched.' && again === 1,
    `${unreached}; again ${again}`,
  );
  // A pull that would overwrite a changed file: refused with why and the command for the terminal.
  command({
    pushElsewhere: {
      project: PROJECT,
      commits: [
        { message: 'Change the app on the remote', author: 'Someone Else', files: { 'src/app.txt': 'remote\n' } },
      ],
    },
  });
  command({ changeOnDisk: { project: PROJECT, path: 'src/app.txt', text: 'Changed here, not committed.\n' } });
  await settle();
  await commit.getByRole('button', { name: 'Check again' }).click();
  await behindRow.waitFor({ timeout: 10_000 });
  await commit.evaluate(c => c.querySelectorAll('[data-said]').forEach(n => n.setAttribute('data-old', '')));
  await behindRow.getByRole('button', { name: 'Pull', exact: true }).click();
  const refused = commit.locator('[data-said="pull-pull-unavailable"]:not([data-old])');
  await refused.waitFor({ timeout: 15_000 });
  const overwrite = {
    text: await refused.locator('.kit-projects-said-text').innerText(),
    command: await refused.locator('[data-command]').innerText(),
  };
  await shots('pull-refused');
  check(
    'pull: changed files a fetched commit changes — refused, why and the command for the terminal (nothing changed)',
    overwrite.text ===
      'Pulling would overwrite your changes in src/app.txt. Commit or discard them first, or pull in the terminal:' &&
      overwrite.command === 'cd ~/fx/repo && git pull --ff-only',
    JSON.stringify(overwrite),
  );
  // A new file that holds secrets: a lock, not checked.
  command({ addFile: { project: PROJECT, path: '.env.local', text: 'TOKEN=dummy-value-for-tests\n' } });
  command({ event: { name: 'files.changed', project: PROJECT, data: { more: false, paths: ['.env.local'] } } });
  await settle();
  const secretBox = commit.getByRole('checkbox', { name: '.env.local' });
  await secretBox.waitFor({ timeout: 10_000 });
  const secret = {
    state: await secretBox.getAttribute('data-state'),
    mark: await commit.locator('[data-path=".env.local"] [data-mark="secret"]').innerText(),
  };
  check(
    'commit: a new file that holds secrets (StatusFile.secret) carries a lock and is not checked',
    secret.state === 'unchecked' && secret.mark === 'Secret',
    JSON.stringify(secret),
  );

  // ---- one push per project in the interval the companion announces --------------------------------------------------------
  await restart({ mode: 'normal' });
  await go(`#/projects/${PROJECT}`);
  command({ allowPush: true });
  command({
    failNext: {
      method: 'git.push',
      code: 'push-rejected',
      data: { remote: 'origin', branch: 'main' },
      stream: [],
      pauseMs: 20,
    },
  });
  await settle();
  await openPush();
  await pushAndSay('push-rejected');
  const tooSoon = await pushAndSay('rate-limited');
  check(
    'push: a second push within the companion’s interval (10 s) — «push again in N s», nothing run',
    /Push again in (9|10) s\./.test(tooSoon.text),
    tooSoon.text,
  );
  await closePush();

  // ---- a read-only project: nothing of push, nothing asked ------------------------------------------------------------------
  await page.getByRole('button', { name: 'Make read only' }).click();
  await page.locator('.kit-projects-class[data-class="view"]').waitFor({ timeout: 10_000 });
  mark = logOf().length;
  await showCommit();
  await commit.locator('[data-read-only]').waitFor({ timeout: 10_000 });
  await commit.getByRole('button', { name: 'Refresh' }).click();
  await sleep(500);
  const viewProject = {
    push: await commit.getByRole('button', { name: /Push/ }).count(),
    asked: calls(mark, 'git.outgoing').length + calls(mark, 'git.push').length,
  };
  check(
    'push: a read-only project shows no push and asks nothing about it (as its commit)',
    viewProject.push === 0 && viewProject.asked === 0,
    JSON.stringify(viewProject),
  );

  // ---- a companion without push (stage 7): one line, nothing asked ----------------------------------------------------------
  await restart({ mode: 'normal', methods: 'stage7' });
  await go(`#/projects/${PROJECT}`);
  mark = logOf().length;
  await showCommit();
  await commit.getByRole('group', { name: 'Changes' }).waitFor({ timeout: 10_000 });
  await sleep(300);
  await commit.getByRole('button', { name: 'More ways to commit' }).click();
  const andPush = page.getByRole('menuitem', { name: 'Commit and Push…' });
  await andPush.waitFor({ timeout: 5_000 });
  const disabled = (await andPush.getAttribute('data-disabled')) !== null;
  await page.keyboard.press('Escape');
  const older = {
    disabled,
    line: await commit.locator('[data-push-offered="no"]').innerText(),
    push: await pushLine.count(),
    asked: calls(mark, 'git.outgoing').length + calls(mark, 'git.push').length,
  };
  await shots('push-not-offered');
  check(
    'push: a companion without git.outgoing and git.push — «Commit and Push…» inactive with one line, no push line, nothing asked',
    older.disabled && older.line === 'This companion cannot push yet.' && older.push === 0 && older.asked === 0,
    JSON.stringify(older),
  );
  await restart({ mode: 'normal' });
  // The Files view back in its place, as the steps after this one expect.
  const files = page
    .locator('.kit-projects-switches')
    .getByRole('button', { name: /^Files/ })
    .and(page.locator('[aria-pressed]'));
  if ((await files.getAttribute('aria-pressed')) !== 'true') await files.click();
};
