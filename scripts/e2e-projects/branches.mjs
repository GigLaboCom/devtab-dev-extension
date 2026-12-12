// Branches (D73) in «Projects» with a companion, in the built extension against the fake host (./fake-host.mjs, the
// scripted companion of ./companion.mjs and its ./branchMethods.mjs), run by scripts/e2e-projects.mjs: the branch's
// name in the project's bar opens the branches popup — the search has the keyboard, Local and Remote listed (`git.refs`);
// ↓ and Enter open a remote's branch's actions beside it; Checkout of `origin/readme-fix` with `docs/readme.md` changed
// on disk asks what to do (D78: the file, Smart / Force / Don't Checkout) — Don't Checkout leaves it on main; Checkout of
// `origin/side-topic` makes a local branch that tracks it (`git.checkout` with `remote`) — held by the host, the switch
// is seen going on (D77: «Switching to side-topic…», the project dimmed, no write) and, answered, the tree is the new
// branch's; New Branch… makes one and switches to it (`git.createBranch`); back to main from Recent; the new branch,
// with a commit main does not have, is deleted after the question (`git.deleteBranch` with `unmerged`) and «Restore»
// makes it again; «Compare with Current» shows the files between the two in the Git log (a companion without the
// graph); Smart Checkout of `origin/readme-fix` brings the change back with conflicts and says the command, Force
// Checkout back to main discards it; a companion without the methods shows the writes inactive. Screenshots: the popup,
// a branch's actions, the question, the switch going on, the conflicts.

/* global document, location -- page.evaluate callbacks run in the page */

const PROJECT = 'p_abcdefgh23';

export const runCompanionBranches = async ({ page, check, shoot, command, logOf, setMode, waitState, sleep }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  /** Waits for a record of the host's log after `from` (a command taken, a call held). */
  const waitLog = async (from, test) => {
    for (let i = 0; i < 200 && !logOf().slice(from).some(test); i++) await sleep(50);
    if (!logOf().slice(from).some(test)) throw new Error('the host never logged what was waited for');
  };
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
  const trigger = page.locator('[data-branch-menu]');
  const popup = page.locator('[data-branch-popup]');
  const menu = page.getByRole('menu');
  const search = popup.getByRole('combobox');
  const open = async () => {
    await trigger.click();
    await popup.locator('[role="listbox"]').waitFor({ timeout: 10_000 });
  };
  const group = name =>
    popup.locator(`[data-group="${name}"] [data-branch]`).evaluateAll(rows => rows.map(r => r.dataset.branch));
  const activeRow = () =>
    page.evaluate(() => {
      const id = document.querySelector('[data-branch-popup] [role="combobox"]')?.getAttribute('aria-activedescendant');
      return id ? (document.getElementById(id)?.dataset.branch ?? document.getElementById(id)?.dataset.action) : null;
    });
  const items = () =>
    menu.evaluate(m =>
      [...m.querySelectorAll('[role="menuitem"]')].map(
        i => `${i.dataset.item}${i.hasAttribute('data-disabled') ? ' (off)' : ''}`,
      ),
    );
  /** A branch's actions, opened with a click on its row, and one chosen. */
  const choose = async (branch, item, inGroup = '') => {
    await popup.locator(`${inGroup ? `[data-group="${inGroup}"] ` : ''}[data-branch="${branch}"]`).click();
    await menu.waitFor({ timeout: 10_000 });
    await menu.locator(`[data-item="${item}"]`).click();
    await menu.waitFor({ state: 'detached', timeout: 10_000 });
  };
  const note = kind => page.locator(`[data-said="${kind}"]`);
  const branchShown = name =>
    page.waitForFunction(n => document.querySelector('[data-branch-menu]')?.textContent?.includes(n), name, {
      timeout: 10_000,
    });

  // Without the commit graph: «Compare with Current» then shows the files between the two branches' commits (with it,
  // the graph's two lists of commits — the scripted graph is a history of its own, without these branches; the unit
  // tests check that path on the demo).
  await freshHost({ mode: 'normal', graph: false });
  await go(`#/projects/${PROJECT}`);

  // ---- the popup, its groups and keys -----------------------------------------------------------------------------
  let from = logOf().length;
  await open();
  const listed = {
    focused: await search.evaluate(el => el === document.activeElement),
    local: await group('local'),
    remote: await group('remote'),
    active: await activeRow(),
    refs: calls(from, 'git.refs').length,
  };
  await shoot(page, 'projects-branches.png');
  check(
    'branches: the branch’s name opens the popup — the search has the keyboard, Local and Remote (git.refs), the current branch chosen',
    listed.focused &&
      listed.local.join() === 'main' &&
      listed.remote.join() === 'origin/readme-fix,origin/side-topic' &&
      listed.active === 'main' &&
      listed.refs > 0,
    JSON.stringify(listed),
  );
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const moved = await activeRow();
  await page.keyboard.press('Enter');
  await menu.waitFor({ timeout: 10_000 });
  const remoteItems = await items();
  const firstFocused = await page.evaluate(() => document.activeElement?.getAttribute('data-item'));
  await shoot(page, 'projects-branches-actions.png');
  await page.keyboard.press('ArrowLeft');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  const backInSearch = await page
    .waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox', null, { timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  check(
    'branches: ↓ ↓ Enter opens a remote branch’s actions beside it, the first focused; ← closes them, back in the search',
    moved === 'origin/side-topic' &&
      remoteItems.join() === 'checkout,new-from,compare,merge,rebase,delete-remote' &&
      firstFocused === 'checkout' &&
      backInSearch,
    `${moved}: ${remoteItems.join(', ')}; focused ${firstFocused}; back ${backInSearch}`,
  );

  // ---- changes on disk in the way of a switch: the question (D78), Don't Checkout -------------------------------------
  const overwrite = page.locator('[data-checkout-overwrite]');
  from = logOf().length;
  await choose('origin/readme-fix', 'checkout');
  await overwrite.waitFor({ timeout: 10_000 });
  const asking = {
    files: await overwrite.locator('[data-overwrite-files] li').allInnerTexts(),
    warning: await overwrite.locator('[data-force-warning]').innerText(),
    buttons: await overwrite.getByRole('button').allInnerTexts(),
  };
  await shoot(page, 'projects-branches-overwrite.png');
  await overwrite.getByRole('button', { name: 'Don’t Checkout', exact: true }).click();
  await overwrite.waitFor({ state: 'detached', timeout: 10_000 });
  const refused = {
    ...asking,
    asked: calls(from, 'git.checkout').map(c => c.params),
    branch: await trigger.innerText(),
    noted: await page.locator('[data-said^="branch-"]').count(),
  };
  check(
    'branches: Checkout of a remote branch that would overwrite a changed file — the question with the file, Smart / Force / Don’t Checkout; Don’t leaves it on main',
    refused.files.join() === 'docs/readme.md' &&
      refused.warning === 'Your changes to 1 file will be discarded; they stay in Local History.' &&
      ['Smart Checkout', 'Force Checkout', 'Don’t Checkout'].every(b => refused.buttons.includes(b)) &&
      refused.asked.length === 1 &&
      refused.asked[0].remote === true &&
      !refused.asked[0].mode &&
      refused.branch.includes('main') &&
      refused.noted === 0,
    JSON.stringify(refused),
  );

  // ---- a remote's branch checked out as a local branch that tracks it — while the answer is held, the switch is seen
  // going on (D77): «Switching to side-topic…» on the branch's button and in the bar, the project dimmed and taking no
  // write; once answered, the tree is the new branch's -------------------------------------------------------------------
  const tree = page.getByRole('tree', { name: 'Files' });
  // The side panel may show another view (the Commit view, after the steps before): the Files view, with the tree.
  if ((await tree.count()) === 0) await page.locator('.kit-projects-switch[data-view="files"]').click();
  await tree.waitFor({ timeout: 10_000 });
  const srcRow = tree.locator('[data-path="src"]');
  // The folder's state is on its item (the tree keeps it per project, specs/project-switching.md): opened only if shut.
  if ((await srcRow.evaluate(b => b.closest('li')?.getAttribute('aria-expanded'))) !== 'true') await srcRow.click();
  await tree.locator('[data-path="src/app.txt"]').waitFor({ timeout: 10_000 });
  const sideBefore = await tree.locator('[data-path="src/side.txt"]').count();
  from = logOf().length;
  command({ hold: { method: 'git.checkout' } });
  await waitLog(from, r => r.event === 'command' && r.command?.includes('hold'));
  await open();
  await choose('origin/side-topic', 'checkout');
  const strip = page.locator('[data-git-progress="git.checkout"]');
  await strip.waitFor({ timeout: 10_000 });
  await waitLog(from, r => r.event === 'held' && r.method === 'git.checkout');
  const going = {
    label: await strip.locator('[data-progress-label]').innerText(),
    button: await trigger.innerText(),
    spinner: await trigger.locator('.kit-projects-spinner').count(),
    busy: await page.locator('.kit-projects-git-frame').getAttribute('data-git-busy'),
    newFileOff: await page.getByRole('button', { name: 'New file…' }).isDisabled(),
    sideMeanwhile: await tree.locator('[data-path="src/side.txt"]').count(),
  };
  await shoot(page, 'projects-branches-switching.png');
  check(
    'progress: while git.checkout is held — «Switching to side-topic…» on the branch’s button (a spinner) and in the bar, the project dimmed, New file inactive, the tree still main’s',
    going.label === 'Switching to side-topic…' &&
      going.button.includes('Switching to side-topic…') &&
      going.spinner === 1 &&
      going.busy === '' &&
      going.newFileOff &&
      sideBefore === 0 &&
      going.sideMeanwhile === 0,
    JSON.stringify({ ...going, sideBefore }),
  );
  command({ release: true });
  await strip.waitFor({ state: 'detached', timeout: 10_000 });
  await note('branch-checked-out').waitFor({ timeout: 10_000 });
  await branchShown('side-topic');
  await tree.locator('[data-path="src/side.txt"]').waitFor({ timeout: 10_000 });
  const switched = await note('branch-checked-out').innerText();
  check(
    'branches: Checkout of origin/side-topic makes a local side-topic that tracks it (git.checkout with remote), one file changed',
    switched.includes('Checked out new branch side-topic, tracking origin/side-topic.') &&
      switched.includes('1 file changed on disk.') &&
      calls(from, 'git.checkout').some(c => c.params?.branch === 'origin/side-topic' && c.params?.remote === true),
    switched,
  );
  check(
    'progress: once answered — the strip gone, the project not dimmed, the tree read again with side-topic’s src/side.txt',
    (await page.locator('.kit-projects-git-frame[data-git-busy]').count()) === 0 &&
      !(await page.getByRole('button', { name: 'New file…' }).isDisabled()),
    'side.txt listed',
  );

  // ---- New Branch…, switched to ----------------------------------------------------------------------------------
  from = logOf().length;
  await open();
  await search.fill('new');
  await page.keyboard.press('Enter');
  const dialog = page.locator('[data-branch-dialog]');
  await dialog.waitFor({ timeout: 10_000 });
  await page.keyboard.type('e2e try');
  const typed = await dialog.getByRole('textbox').inputValue();
  await dialog.getByRole('button', { name: 'Create', exact: true }).click();
  await note('branch-created').waitFor({ timeout: 10_000 });
  await branchShown('e2e_try');
  const made = calls(from, 'git.createBranch').map(c => c.params);
  check(
    'branches: New Branch… — the name typed (a space made _), made at HEAD and checked out (git.createBranch)',
    typed === 'e2e_try' &&
      made.length === 1 &&
      made[0].name === 'e2e_try' &&
      made[0].from === 'HEAD' &&
      made[0].checkout === true,
    `${typed}; ${JSON.stringify(made)}`,
  );

  // ---- back to main, from Recent; the new branch deleted after the question and restored ------------------------------
  await open();
  const recent = await group('recent');
  await choose('main', 'checkout');
  await note('branch-checked-out').waitFor({ timeout: 10_000 });
  await branchShown('main');
  from = logOf().length;
  await open();
  await choose('e2e_try', 'delete');
  const asked = page.locator('[data-branch-delete]');
  await asked.waitFor({ timeout: 10_000 });
  const question = await asked.innerText();
  await asked.getByRole('button', { name: 'Delete', exact: true }).click();
  await note('branch-deleted').waitFor({ timeout: 10_000 });
  await note('branch-deleted').getByRole('button', { name: 'Restore', exact: true }).click();
  await note('branch-restored').waitFor({ timeout: 10_000 });
  const deletes = calls(from, 'git.deleteBranch').map(c => c.params);
  const restores = calls(from, 'git.createBranch').map(c => c.params);
  check(
    'branches: back to main from Recent; e2e_try, with a commit main lacks, deleted after the question (unmerged) and restored on its commit',
    recent.join() === 'e2e_try,side-topic' &&
      question.includes('1 commit') &&
      deletes.length === 2 &&
      !deletes[0].unmerged &&
      deletes[1].unmerged === true &&
      restores.length === 1 &&
      restores[0].name === 'e2e_try' &&
      restores[0].checkout === false &&
      /^[0-9a-f]{40}$/.test(restores[0].from),
    `recent ${recent.join()}; ${JSON.stringify({ deletes, restores })}`,
  );

  // ---- Compare with Current: the git history ------------------------------------------------------------------------
  await open();
  await choose('side-topic', 'compare');
  const log = page.getByRole('region', { name: 'Git log' });
  const compared = log.locator('[data-compare]');
  await compared.waitFor({ timeout: 10_000 });
  await compared.getByText('src/side.txt').waitFor({ timeout: 10_000 });
  check(
    'branches: Compare with Current shows side-topic against main in the Git log (git.changes)',
    (await compared.innerText()).includes('Changes between side-topic and main'),
    (await compared.innerText()).slice(0, 200),
  );

  // ---- Smart and Force Checkout (D78) --------------------------------------------------------------------------------
  // Smart: docs/readme.md is changed on disk and on origin/readme-fix in the same place — it comes back with conflict
  // marks, said with the command for afterwards. Force: back to main over the marked file, its change discarded.
  from = logOf().length;
  await open();
  await choose('origin/readme-fix', 'checkout', 'remote');
  await overwrite.waitFor({ timeout: 10_000 });
  await overwrite.getByRole('button', { name: 'Smart Checkout', exact: true }).click();
  await note('branch-smart-conflicts').waitFor({ timeout: 10_000 });
  await branchShown('readme-fix');
  const smart = {
    text: await note('branch-smart-conflicts').locator('.kit-projects-said-text').innerText(),
    command: await note('branch-smart-conflicts').locator('[data-command]').innerText(),
    asked: calls(from, 'git.checkout').map(c => c.params),
  };
  await shoot(page, 'projects-branches-smart-conflicts.png');
  check(
    'branches: Smart Checkout of origin/readme-fix — switched (mode smart), docs/readme.md came back with conflicts, the command to see them said',
    smart.text.includes('Checked out new branch readme-fix, tracking origin/readme-fix.') &&
      smart.text.includes('Your changes to docs/readme.md came back with conflicts.') &&
      smart.command === 'cd ~/fx/repo && git status' &&
      smart.asked.at(-1)?.mode === 'smart',
    JSON.stringify(smart),
  );
  from = logOf().length;
  await open();
  await choose('main', 'checkout');
  await overwrite.waitFor({ timeout: 10_000 });
  await overwrite.getByRole('button', { name: 'Force Checkout', exact: true }).click();
  await note('branch-checked-out').waitFor({ timeout: 10_000 });
  await branchShown('main');
  const forced = {
    text: await note('branch-checked-out').innerText(),
    asked: calls(from, 'git.checkout').map(c => c.params),
  };
  check(
    'branches: Force Checkout back to main over the marked file — switched (mode force), its change discarded and said kept in Local History',
    forced.text.includes('Checked out main.') &&
      forced.text.includes('Your changes to 1 file were discarded; they’re in Local History.') &&
      forced.asked.at(-1)?.mode === 'force',
    JSON.stringify(forced),
  );

  // ---- a companion before the branches' writes ----------------------------------------------------------------------
  await freshHost({ mode: 'normal', graph: false, branches: false });
  await go(`#/projects/${PROJECT}`);
  await open();
  const newBranch = await popup.locator('[data-action="new-branch"]').getAttribute('aria-disabled');
  await popup.locator('[data-branch="origin/side-topic"]').click();
  await menu.waitFor({ timeout: 10_000 });
  const inactive = await items();
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached', timeout: 10_000 });
  await page.keyboard.press('Escape');
  check(
    'branches: a companion without the methods — New Branch… and Checkout inactive, the comparison still offered',
    newBranch === 'true' && inactive.includes('checkout (off)') && inactive.includes('compare'),
    `${newBranch}; ${inactive.join(', ')}`,
  );
  await freshHost({ mode: 'normal' });
};
