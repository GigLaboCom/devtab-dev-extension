// «Projects»: push (the companion's specification §6.9, §12 row 6а.3), in the built extension against the fake host
// (./fake-host.mjs, the scripted companion of ./companion.mjs), run by scripts/e2e-projects.mjs: the push window on the
// companion's data — the branch and where it goes, «the upstream will be set», the commits that go —; the first push
// without the person's permission (the companion's command for the terminal; its window that cannot show the address;
// its window answered yes and no); every refusal of §6.9 in the page's words, with the command only where the
// companion names one; Cancel while it runs; the push that goes, its output streamed; «Commit and Push…»; a read-only
// project and a companion without push (one line, nothing asked). The remote is the scripted companion's: nothing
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
  const dialog = page.getByRole('dialog', { name: 'Push' });
  const pushButton = dialog.getByRole('button', { name: 'Push', exact: true });
  /** The push window, opened from the Commit view's «Push…», once it shows where the branch goes. */
  const openPush = async () => {
    await showCommit();
    await commit.getByRole('button', { name: 'Push…', exact: true }).click();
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
        const b = [...(d?.querySelectorAll('button') ?? [])].find(x => x.textContent.trim() === 'Push');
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

  // A companion of its own for push: pushes without waiting between them (the interval is checked once, below).
  await restart({ mode: 'normal', limits: { minPushIntervalMs: 0 } });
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
    'push: the window shows the branch → remote/branch, «the upstream will be set», the first push’s permission, the commits that go (git.outgoing)',
    shown.target === 'main → origin/main' &&
      shown.upstream === 'The upstream will be set.' &&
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

  // ---- the window cannot show the remote's address: push in the terminal, the companion's command ---------------------
  command({ confirm: 'not-shown' });
  await settle();
  const notShown = await pushAndSay('confirmation-unavailable');
  check(
    'push: the companion’s window cannot show the address (`not-shown`) — the page says so and shows only the companion’s command',
    notShown.text.includes('cannot show plainly') &&
      notShown.command === 'cd ~/fx/repo && git push --set-upstream origin main',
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

  // ---- no branch to push, no remote: what git.outgoing answers, Push inactive -------------------------------------------
  const outgoingRefusals = [];
  for (const [code, data, words, wantedCommand] of [
    ['push-detached', undefined, 'HEAD is detached', null],
    [
      'push-remote-ambiguous',
      { remotes: ['origin', 'mirror'], command: 'cd ~/fx/repo && git push --set-upstream REMOTE main' },
      'nothing chooses one of the remotes (origin, mirror)',
      'cd ~/fx/repo && git push --set-upstream REMOTE main',
    ],
  ]) {
    await closePush();
    command({ failNext: { method: 'git.outgoing', code, data } });
    await settle();
    await showCommit();
    await commit.getByRole('button', { name: 'Push…', exact: true }).click();
    const said = await saidOf('read');
    outgoingRefusals.push([
      code,
      said.text.includes(words) && said.command === wantedCommand && (await pushButton.isDisabled()),
      said,
    ]);
  }
  check(
    'push: a detached HEAD and a remote no rule chooses, as git.outgoing answers — said, with the companion’s command, Push inactive',
    outgoingRefusals.every(([, ok]) => ok),
    JSON.stringify(outgoingRefusals),
  );
  await closePush();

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
  const pushLeft = await commit.getByRole('button', { name: 'Push…', exact: true }).count();
  check(
    'push: it goes — git’s output streamed in a live region, «Pushed 2 commits to origin/main», the upstream set; Push… gone from the Commit view',
    pushed.tone === 'success' &&
      pushed.text === 'Pushed 2 commits to origin/main. The upstream is now origin/main.' &&
      pushedOutput.includes('[new branch]') &&
      closeShown >= 1 &&
      pushLeft === 0 &&
      calls(mark, 'git.push').length === 1,
    `${JSON.stringify(pushed)}; ${pushedOutput.replace(/\n/g, ' / ')}; Push… ${pushLeft}`,
  );

  // ---- «Commit and Push…»: the commit, then the window with the new commit ------------------------------------------------
  await showCommit();
  await commit.getByRole('group', { name: 'Changes' }).waitFor({ timeout: 10_000 });
  await commit.getByPlaceholder('Commit message').fill('Push from the page');
  await commit.getByRole('button', { name: 'Commit and Push…' }).click();
  await commit.getByText(/^Committed \d+ files? as [0-9a-f]{7}\./).waitFor({ timeout: 15_000 });
  await dialog.locator('[data-push-target]').filter({ hasText: '→' }).waitFor({ timeout: 10_000 });
  const afterCommit = {
    commits: await dialog.locator('.kit-projects-commit-summary').allInnerTexts(),
    upstream: await dialog.locator('[data-push="upstream"]').count(),
  };
  const second = await pushAndSay('pushed');
  check(
    'push: «Commit and Push…» commits, then opens the window with the new commit (the upstream already set) and pushes it',
    JSON.stringify(afterCommit.commits) === JSON.stringify(['Push from the page']) &&
      afterCommit.upstream === 0 &&
      second.text === 'Pushed 1 commit to origin/main.',
    `${JSON.stringify(afterCommit)}; ${second.text}`,
  );
  await closePush();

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
  const older = {
    disabled: await commit.getByRole('button', { name: 'Commit and Push…' }).isDisabled(),
    line: await commit.locator('[data-push-offered="no"]').innerText(),
    push: await commit.getByRole('button', { name: 'Push…', exact: true }).count(),
    asked: calls(mark, 'git.outgoing').length + calls(mark, 'git.push').length,
  };
  await shots('push-not-offered');
  check(
    'push: a companion without git.outgoing and git.push — «Commit and Push…» inactive with one line, no Push…, nothing asked',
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
