// The copy of the scratches and its sync with the disk (D59) in the built extension, against the fake host
// (`scratches` in mode.json: the companion's methods `scratch.*` as its contract has them, ./scratchMethods.mjs): with the
// default providers, a companion that keeps scratches is what the group says it is synced with; «New scratch…» makes
// one in the copy in this browser, it opens at its address, and the sync engine makes it on disk by one
// `scratch.write` with no path and no id; the scratch the companion's shortcut made before the page opened (empty,
// plain text: `scratchesAtStart`) comes into the copy and opens at `#/projects/scratches/<id>`, read by `scratch.read`;
// a rename typed with a character the companion refuses reaches it as `scratch.rename` with a name it keeps. A
// companion that does not keep them gets no `scratch.*` call at all. Run by scripts/e2e-projects.mjs on a connected
// page; it opens pages of its own, and leaves the host — and the copy in this browser — as it found them.

/* global chrome, document, location -- page.evaluate callbacks run in the page */

const calls = (logOf, method) => logOf().filter(r => r.event === 'in' && r.method === method);

/** Waits until `count()` calls of a method have come, at most `ms`; the calls since `from`. */
const awaitCalls = async (logOf, method, from, ok, ms = 15_000) => {
  for (const until = Date.now() + ms; Date.now() < until; await new Promise(r => setTimeout(r, 100))) {
    const since = calls(logOf, method).slice(from);
    if (ok(since)) return since;
  }
  return calls(logOf, method).slice(from);
};

/** The copy of the scratches in this browser emptied (extension/src/projects/scratch/storage.ts): what other steps meet. */
const forgetCopy = page =>
  page.evaluate(async () => {
    const all = await chrome.storage.local.get(null);
    await chrome.storage.local.remove(Object.keys(all).filter(k => k === 'scratches' || k.startsWith('scratch:')));
  });

export const runScratchesOnDisk = async ({ ctx, base, check, logOf, setMode }) => {
  check(
    'projects: a companion that does not keep scratches gets no scratch.* call',
    logOf().filter(r => r.event === 'in' && String(r.method).startsWith('scratch.')).length === 0,
    `${logOf().filter(r => String(r.method).startsWith('scratch.')).length} call(s)`,
  );

  await setMode({ mode: 'normal', scratches: true });
  const page = await ctx.newPage();
  try {
    // Away from Projects (no engine there), the copy emptied of what earlier steps left.
    await page.goto(`${base}#/settings`);
    await forgetCopy(page);
    await page.goto(`${base}#/projects`);
    await page.waitForFunction(
      () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'ready',
      null,
      { timeout: 20_000 },
    );
    const group = page.locator('section[aria-labelledby="scratches-title"]');
    const synced = await group
      .locator('[data-scratch-sync="disk"][data-state="synced"]')
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    const said = synced
      ? await group.locator('[data-scratch-sync="disk"]').innerText()
      : await group.innerText().catch(() => '');
    const before = calls(logOf, 'scratch.write').length;
    await group.getByRole('button', { name: 'New scratch…' }).click();
    const popup = page.getByRole('dialog', { name: 'New scratch file' });
    await popup.getByRole('combobox', { name: 'Filter languages' }).fill('Rust');
    await popup.getByRole('option', { name: 'Rust' }).first().waitFor({ timeout: 5_000 });
    await page.keyboard.press('Enter');
    const opened = await page
      .waitForFunction(() => /^#\/projects\/scratches\/s_[a-z2-7]{10}$/.test(location.hash), null, { timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    const heading = await page
      .getByRole('heading', { name: 'scratch.rs', level: 1 })
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    // The engine makes it on disk a moment after the change here.
    const written = (await awaitCalls(logOf, 'scratch.write', before, w => w.some(r => r.params?.language === 'rust')))
      .map(r => r.params ?? {})
      .filter(p => p.language === 'rust');
    await page.goto(`${base}#/projects`);
    const listed = await group
      .getByText('scratch.rs')
      .first()
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    check(
      'projects: scratches synced with the disk by a companion that keeps them — made here, opened, then made on disk by scratch.write (no path, no id), listed',
      synced &&
        said === 'Synced with the disk: the companion keeps them on this computer too.' &&
        opened &&
        heading &&
        written.length === 1 &&
        written[0].name === 'scratch' &&
        // The fake host's journal gives a text as its length.
        (written[0].text === '' || written[0].text === 0) &&
        !('path' in written[0]) &&
        !('id' in written[0]) &&
        listed,
      JSON.stringify({ synced, said, opened, heading, written, listed }),
    );
  } finally {
    await forgetCopy(page).catch(() => undefined);
    await page.close();
  }

  // What the companion's shortcut made before the page opened: a new tab at its address.
  const shortcut = 's_shortcut22';
  await setMode({ mode: 'normal', scratches: true, scratchesAtStart: [{ id: shortcut }] });
  const tab = await ctx.newPage();
  try {
    await tab.goto(`${base}#/projects/scratches/${shortcut}`);
    const shown = await tab
      .getByRole('heading', { name: 'scratch.txt', level: 1 })
      .waitFor({ timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    const read = calls(logOf, 'scratch.read').some(r => r.params?.id === shortcut);
    check(
      'projects: the scratch the companion’s shortcut made comes into the copy and opens at its address, read from disk',
      shown && read,
      JSON.stringify({ shown, read }),
    );
    // A name with what the companion refuses (a direction override, `:`, a dot at the end) reaches it as one it keeps.
    // Renamed at once, as the name shows, maybe before the editor has started: its start must not take the keyboard
    // from the field (it used to, and the rename ended — viewer/focusGuard.ts); once the editor has drawn, the field is
    // still there with the keyboard.
    const editorBefore = (await tab.locator('iframe.kit-projects-frame').getAttribute('data-ready')) !== null;
    await tab.getByRole('button', { name: 'Rename…' }).click();
    const field = tab.getByRole('textbox', { name: 'Scratch name' });
    await field.waitFor({ timeout: 5_000 });
    await tab.locator('iframe.kit-projects-frame[data-ready]').waitFor({ timeout: 30_000 });
    const fieldAfterEditor = (await field.count()) === 1 && (await field.evaluate(f => f === document.activeElement));
    if (fieldAfterEditor) {
      await field.fill('my\u202Enotes: draft..md');
      await field.press('Enter');
    }
    const renamedShown = await tab
      .getByRole('heading', { name: 'mynotes_ draft.md', level: 1 })
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    // The engine takes the new name to the disk a moment after.
    const renamed = (await awaitCalls(logOf, 'scratch.rename', 0, r => r.some(c => c.params?.id === shortcut)))
      .filter(c => c.params?.id === shortcut)
      .at(-1)?.params;
    check(
      'projects: a rename goes to the disk as a name the companion keeps (scratch.rename, no character it refuses); the field keeps the keyboard while the editor starts',
      fieldAfterEditor &&
        renamedShown &&
        renamed?.id === shortcut &&
        renamed?.name === 'mynotes_ draft' &&
        renamed?.language === 'markdown',
      JSON.stringify({ editorBefore, fieldAfterEditor, renamedShown, renamed }),
    );
  } finally {
    await forgetCopy(tab).catch(() => undefined);
    await tab.close();
    await setMode({ mode: 'normal' });
  }
};
