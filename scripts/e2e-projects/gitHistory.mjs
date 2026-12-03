// The git history (D71) in «Projects» with a companion, in the built extension against the fake host (./fake-host.mjs,
// the scripted companion of ./companion.mjs and its ./gitHistoryMethods.mjs), run by scripts/e2e-projects.mjs: the Git
// log view lists the repository's commits (`git.log`, `git.refs`); a commit shows its files (`git.show`) and a file its
// two sides in the editor (`git.diff`); «Show changes since this commit» compares it with the disk (`git.changes`);
// Blame draws the column beside the file in the editor module (`git.blame`) and a click on its first line shows that
// line's commit in the Git log — the module's column itself, from the page's words; «History of these lines» lists
// the commits that changed the line under the caret (`git.blockHistory`); a companion without the methods asks nothing
// and says so in one line, with no Blame. Screenshots: the log with a commit, the comparison, blame, a block's history.

/* global document, location -- page.evaluate callbacks run in the page */

const PROJECT = 'p_abcdefgh23';
const FIRST = '0c7a861fca255928ca618426f5393578e9d2d984';
const SECOND = 'a5c8a8f38f555426b8634a56dac2a7423e9f3902';

export const runCompanionGitHistory = async ({ page, check, shoot, sleep, command, logOf, setMode, waitState }) => {
  const calls = (from, prefix) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method?.startsWith(prefix));
  const frame = page.locator('iframe.kit-projects-frame');
  const log = page.getByRole('region', { name: 'Git log' });
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  const freshHost = async mode => {
    setMode(mode);
    command({ exit: true });
    await page.waitForFunction(
      () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'reconnecting',
      null,
      { timeout: 10_000 },
    );
    await waitState(page, 'ready');
  };
  const openLog = async () => {
    const tab = page.getByRole('button', { name: 'Git log', exact: true });
    if ((await tab.getAttribute('aria-pressed')) !== 'true') await tab.click();
    await log.waitFor({ timeout: 10_000 });
  };
  const openFile = async path => {
    await go(`#/projects/${PROJECT}`);
    await go(`#/projects/${PROJECT}/${encodeURIComponent(path)}`);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.locator('.kit-projects-save[data-state="saved"]').waitFor({ timeout: 15_000 });
  };
  const summaries = () => log.locator('.kit-projects-log-commits .kit-projects-log-summary').allInnerTexts();

  await freshHost({ mode: 'normal' });

  // ---- the log, a commit, a file's two sides ----------------------------------------------------------------------
  let from = logOf().length;
  await go(`#/projects/${PROJECT}`);
  await openLog();
  await log.locator('.kit-projects-log-commit').first().waitFor({ timeout: 10_000 });
  const listed = await summaries();
  const asked = calls(from, 'git.');
  check(
    'git history: the Git log lists the repository’s commits newest first (git.log, git.refs), in the bottom panel',
    JSON.stringify(listed) === JSON.stringify(['Second commit', 'First commit']) &&
      asked.some(c => c.method === 'git.log') &&
      asked.some(c => c.method === 'git.refs'),
    `${JSON.stringify(listed)} · ${asked.map(c => c.method).join(', ')}`,
  );
  from = logOf().length;
  await log.locator(`[data-sha="${SECOND}"] button`).first().click();
  const shown = log.locator(`[data-commit="${SECOND}"]`);
  await shown.locator('.kit-projects-log-file').first().waitFor({ timeout: 10_000 });
  const files = await shown.locator('.kit-projects-log-file-path').allInnerTexts();
  await shoot(page, 'projects-git-log-commit.png');
  await shown.locator('.kit-projects-log-file', { hasText: 'src/app.txt' }).click();
  await page.locator('iframe.kit-projects-frame[data-mode="diff"]').waitFor({ timeout: 15_000 });
  const title = await page.locator('.kit-projects-editor-title').innerText();
  const diffs = calls(from, 'git.diff');
  check(
    'git history: a commit shows its files (git.show); a file opens its two sides in the editor (git.diff)',
    JSON.stringify(files) === JSON.stringify(['src/app.txt']) &&
      diffs.some(c => c.params?.to === SECOND && c.params?.path === 'src/app.txt') &&
      title === 'before a5c8a8f ↔ a5c8a8f',
    `${JSON.stringify(files)} · ${title} · ${JSON.stringify(diffs.map(c => c.params))}`,
  );

  // ---- since a commit, up to now -----------------------------------------------------------------------------------
  from = logOf().length;
  await log.locator(`[data-sha="${FIRST}"]`).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Show changes since this commit' }).click();
  const since = log.locator('[data-compare]');
  await since.locator('.kit-projects-log-file').first().waitFor({ timeout: 10_000 });
  const sinceFiles = await since.locator('.kit-projects-log-file-path').allInnerTexts();
  const changes = calls(from, 'git.changes');
  await shoot(page, 'projects-git-log-since.png');
  check(
    'git history: «Show changes since this commit» from the commit’s menu compares it with the disk (git.changes, to: now)',
    changes.some(c => c.params?.from === FIRST && c.params?.to === 'now') && sinceFiles.includes('src/app.txt'),
    `${JSON.stringify(sinceFiles)} · ${JSON.stringify(changes.map(c => c.params))}`,
  );

  // ---- blame: the module's column, and a click on its first line ------------------------------------------------------
  await openFile('src/app.txt');
  from = logOf().length;
  await page.getByRole('button', { name: 'Blame', exact: true }).click();
  await page.locator('[data-blame="on"]').waitFor({ timeout: 10_000 });
  // Waited for only against a hang: the call is what is checked.
  for (let i = 0; i < 200 && !calls(from, 'git.blame').length; i++) await sleep(50);
  const blamed = calls(from, 'git.blame');
  await sleep(400);
  await shoot(page, 'projects-git-blame.png');
  // The first line of the file belongs to the first commit (the scripted repository's): a click on it in the column.
  const box = await frame.boundingBox();
  await page.mouse.move(box.x + 60, box.y + 20);
  await sleep(300);
  await shoot(page, 'projects-git-blame-card.png');
  await page.mouse.click(box.x + 60, box.y + 20);
  const chosen = await log
    .locator(`[data-commit="${FIRST}"]`)
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  check(
    'git history: Blame asks git.blame and the editor draws its column; a click on a line shows its commit in the Git log',
    blamed.some(c => c.params?.path === 'src/app.txt') && chosen,
    `blame calls ${blamed.length} · the first commit shown: ${chosen}`,
  );

  // ---- a block's history: the line under the caret ----------------------------------------------------------------
  await page.mouse.click(box.x + box.width / 2, box.y + 20);
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowDown');
  from = logOf().length;
  await page.getByRole('button', { name: 'History of these lines', exact: true }).click();
  const block = log.locator('[data-block]');
  await block.locator('.kit-projects-log-commit').first().waitFor({ timeout: 10_000 });
  const blockCommits = await block.locator('.kit-projects-log-summary').allInnerTexts();
  const blockCalls = calls(from, 'git.blockHistory');
  await shoot(page, 'projects-git-block-history.png');
  check(
    'git history: «History of these lines» asks git.blockHistory for the caret’s line and lists the commits that changed it',
    blockCalls.some(c => c.params?.path === 'src/app.txt' && c.params?.start === 9 && c.params?.end === 9) &&
      JSON.stringify(blockCommits) === JSON.stringify(['Second commit']),
    `${JSON.stringify(blockCommits)} · ${JSON.stringify(blockCalls.map(c => c.params))}`,
  );

  // ---- a companion before the git history ------------------------------------------------------------------------
  await freshHost({ mode: 'normal', gitHistory: false });
  from = logOf().length;
  await openFile('src/app.txt');
  await openLog();
  const said = await log.locator('[data-log="not-offered"]').innerText();
  const blameButtons = await page.getByRole('button', { name: 'Blame', exact: true }).count();
  check(
    'git history: a companion without the methods — one sentence in the Git log, no Blame, no git history call',
    said === 'This companion doesn’t show the git history yet.' &&
      blameButtons === 0 &&
      calls(from, 'git.').every(c => !['git.log', 'git.refs', 'git.blame', 'git.show'].includes(c.method)),
    `${said} · Blame buttons ${blameButtons}`,
  );
  await freshHost({ mode: 'normal' });
};
