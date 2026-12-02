// Scratches on disk by the companion (D58) in the built extension, against the fake host (`scratches` in mode.json:
// the companion's methods `scratch.*` as its contract has them, ./scratchMethods.mjs): with the default place, a
// companion that keeps scratches is where the group says they are; «New scratch…» makes one there by `scratch.write`
// with no path, it opens at its address, and the group lists it from the companion; the scratch its shortcut made
// before the page opened (empty, plain text: `scratchesAtStart`) opens at `#/projects/scratches/<id>` from
// `scratch.read`, and a rename typed with a character the companion refuses reaches it as a name it keeps. A companion
// that does not keep them gets no `scratch.*` call at all. Run by scripts/e2e-projects.mjs on a connected page; it
// opens pages of its own and leaves the host as it found it.

/* global document, location -- page.evaluate callbacks run in the page */

const calls = (logOf, method) => logOf().filter(r => r.event === 'in' && r.method === method);

export const runScratchesOnDisk = async ({ ctx, base, check, logOf, setMode }) => {
  check(
    'projects: a companion that does not keep scratches gets no scratch.* call',
    logOf().filter(r => r.event === 'in' && String(r.method).startsWith('scratch.')).length === 0,
    `${logOf().filter(r => String(r.method).startsWith('scratch.')).length} call(s)`,
  );

  setMode({ mode: 'normal', scratches: true });
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}#/projects`);
    await page.waitForFunction(
      () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'ready',
      null,
      { timeout: 20_000 },
    );
    const group = page.locator('section[aria-labelledby="scratches-title"]');
    const place = await page
      .locator('section[aria-labelledby="scratches-title"][data-scratch-place="disk"]')
      .waitFor({ timeout: 15_000 })
      .then(() => 'disk')
      .catch(() => group.getAttribute('data-scratch-place'));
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
    const written = calls(logOf, 'scratch.write').slice(before);
    await page.goto(`${base}#/projects`);
    const listed = await group
      .getByText('scratch.rs')
      .first()
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    check(
      'projects: scratches on disk by a companion that keeps them — made by scratch.write (no path), opened, listed',
      place === 'disk' &&
        opened &&
        heading &&
        written.length === 1 &&
        written[0].params?.name === 'scratch' &&
        written[0].params?.language === 'rust' &&
        !('path' in (written[0].params ?? {})) &&
        !('id' in (written[0].params ?? {})) &&
        listed,
      JSON.stringify({ place, opened, heading, written, listed }),
    );
  } finally {
    await page.close();
  }

  // What the companion's shortcut made before the page opened: a new tab at its address.
  const shortcut = 's_shortcut22';
  setMode({ mode: 'normal', scratches: true, scratchesAtStart: [{ id: shortcut }] });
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
      'projects: the scratch the companion’s shortcut made opens at its address, read from disk',
      shown && read,
      JSON.stringify({ shown, read }),
    );
    // A name with what the companion refuses (a direction override, `:`, a dot at the end) reaches it as one it keeps.
    await tab.getByRole('button', { name: 'Rename…' }).click();
    const field = tab.getByRole('textbox', { name: 'Scratch name' });
    await field.waitFor({ timeout: 5_000 });
    await field.fill('my\u202Enotes: draft..md');
    await field.press('Enter');
    const renamedShown = await tab
      .getByRole('heading', { name: 'mynotes_ draft.md', level: 1 })
      .waitFor({ timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    const renamed = calls(logOf, 'scratch.rename').at(-1)?.params;
    check(
      'projects: a rename on disk sends a name the companion keeps (scratch.rename, no character it refuses)',
      renamedShown &&
        renamed?.id === shortcut &&
        renamed?.name === 'mynotes_ draft' &&
        renamed?.language === 'markdown',
      JSON.stringify({ renamedShown, renamed }),
    );
  } finally {
    await tab.close();
    setMode({ mode: 'normal' });
  }
};
