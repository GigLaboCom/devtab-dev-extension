// The diff of a project's file in the real editor module, on the demo (run by ../e2e-projects-demo.mjs on a page of its
// own: the demo's files live in the page): an edit typed on the right side saves itself and is there in File and in Diff
// again; one followed by File at once, before the pause ends, is kept and written; the left side, and both sides of two
// old versions, take no typing.

/* global document, location, window -- page.evaluate callbacks run in the pages */

export const runDiffEdits = async ({ ctx, id, check, shoot, sleep, errors }) => {
  const page = await ctx.newPage();
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', e => errors.push(String(e)));
  const frame = page.locator('iframe.kit-projects-frame');
  const shownCount = () => frame.evaluate(el => Number(el.dataset.shown ?? 0));
  const showAs = async (name, mode) => {
    const before = await shownCount();
    await page.getByRole('radio', { name, exact: true }).click();
    await page.waitForFunction(
      ([n, mode]) => {
        const el = document.querySelector('iframe.kit-projects-frame');
        return Number(el.dataset.shown) > n && el.dataset.mode === mode;
      },
      [before, mode],
      { timeout: 20_000 },
    );
    await sleep(400);
  };
  /** A side's text, asked of the editor's page as the section asks it. */
  const textOf = (side = 'new') =>
    page.evaluate(
      side =>
        new Promise(resolve => {
          const el = document.querySelector('iframe.kit-projects-frame');
          const id = 900_000_000 + Math.round(performance.now());
          const answer = event => {
            if (event.data?.type !== 'viewer/text' || event.data.id !== id) return;
            window.removeEventListener('message', answer);
            resolve(event.data.text);
          };
          window.addEventListener('message', answer);
          el.contentWindow.postMessage({ type: 'viewer/read', id, side }, location.origin);
        }),
      side,
    );
  const saveState = wanted =>
    page.waitForFunction(
      wanted => document.querySelector('.kit-projects-save')?.getAttribute('data-state') === wanted,
      wanted,
      { timeout: 10_000 },
    );
  const open = async path => {
    await page.evaluate(path => (location.hash = `#/projects/p_demo0ledgr/${encodeURIComponent(path)}`), path);
    await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
    await page.waitForFunction(() => Number(document.querySelector('iframe.kit-projects-frame').dataset.shown) > 0);
    await sleep(1000);
  };
  const clickAt = async (part, y) => {
    const box = await frame.boundingBox();
    await page.mouse.click(box.x + box.width * part, box.y + y);
    await sleep(300);
  };

  await page.goto(`chrome-extension://${id}/src/app/index.html#/projects/p_demo0ledgr`);
  await page.getByRole('tree', { name: 'Files' }).waitFor({ timeout: 15_000 });
  await open('src/server.ts');
  const plain = await textOf();

  // ---- the first change, and «Next change» in the diff's bar (docs: tasks/diff-nav.done.md) ---------------------------
  // The caret has not been put anywhere: the diff opens at its first change (the demo's third line), not at the top.
  const position = () => page.evaluate(() => document.querySelector('[data-status="position"]')?.textContent ?? null);
  await showAs('Diff', 'diff');
  await page
    .waitForFunction(() => document.querySelector('[data-status="position"]')?.textContent === 'Ln 3, Col 1', null, {
      timeout: 5_000,
    })
    .catch(() => undefined);
  const atFirst = await position();
  const counted = await page.locator('.kit-change-nav-count').innerText();
  await page.getByRole('button', { name: 'Next change', exact: true }).click();
  await sleep(400);
  const atNext = await position();
  check(
    'projects: a diff opens at its first change; its bar counts the changes, and «Next change» goes to the next',
    atFirst === 'Ln 3, Col 1' && counted === '3 changes' && atNext !== atFirst && /^Ln \d+/.test(atNext ?? ''),
    `${atFirst} → ${atNext}; ${counted}`,
  );
  await showAs('File', 'file');

  // ---- the status bar under a diff (docs: tasks/diff-status-bar.md) ---------------------------------------------------
  const bar = () =>
    page.evaluate(() => {
      const said = name => document.querySelector(`[data-status="${name}"]`)?.textContent ?? null;
      return {
        position: said('position'),
        ends: said('line-ending'),
        encoding: said('encoding'),
        save: document.querySelector('.kit-projects-save')?.textContent ?? null,
      };
    });
  await clickAt(0.5, 90);
  const fileBar = await bar();
  await showAs('Diff', 'diff');
  const diffBar = await bar();
  await clickAt(0.2, 50);
  const leftBar = await bar();
  await clickAt(0.75, 130);
  const rightBar = await bar();
  await showAs('File', 'file');
  const backBar = await bar();
  check(
    'projects: the status bar in a diff: the caret’s place kept from File and back, LF, UTF-8, Saved; of the side pressed',
    !/Ln 1,/.test(fileBar.position) &&
      JSON.stringify(diffBar) === JSON.stringify(fileBar) &&
      diffBar.ends === 'LF' &&
      diffBar.encoding === 'UTF-8' &&
      diffBar.save === 'Saved' &&
      leftBar.position !== diffBar.position &&
      rightBar.position !== leftBar.position &&
      backBar.position === rightBar.position,
    [fileBar, diffBar, leftBar, rightBar, backBar].map(b => b.position).join(' → '),
  );

  // ---- an edit that waits for the pause ------------------------------------------------------------------------------
  await showAs('Diff', 'diff');
  await clickAt(0.75, 90);
  await page.keyboard.type('zzz');
  await saveState('pending');
  await saveState('saved');
  await shoot(page, 'projects-diff-edit-light.png');
  const typed = await textOf();
  await showAs('File', 'file');
  const inFile = await textOf();
  await showAs('Diff', 'diff');
  const inDiff = await textOf();
  check(
    'projects: an edit on the right side of a diff saves itself, and is there in File and in Diff again',
    typed !== plain && typed.replace('zzz', '') === plain && inFile === typed && inDiff === typed,
    `typed ${typed.includes('zzz')}, in File ${inFile.includes('zzz')}, in Diff again ${inDiff.includes('zzz')}`,
  );

  // ---- an edit left at once --------------------------------------------------------------------------------------------
  await clickAt(0.75, 90);
  await page.keyboard.type('qqq');
  await showAs('File', 'file');
  const atOnce = await textOf();
  await saveState('saved');
  await showAs('Diff', 'diff');
  await clickAt(0.75, 90);
  await page.keyboard.type('www');
  // Another file at once, and back: what is read now is what was written.
  await open('src/index.ts');
  const other = await textOf();
  await open('src/server.ts');
  const again = await textOf();
  check(
    'projects: an edit in a diff followed at once by File, or by another file, is kept and written',
    atOnce.includes('qqq') && again.includes('qqq') && again.includes('www') && !/zzz|qqq|www/.test(other),
    `in File ${atOnce.includes('qqq')}, from the disk ${again.includes('qqq')} ${again.includes('www')}`,
  );

  // ---- what takes no typing --------------------------------------------------------------------------------------------
  await showAs('Diff', 'diff');
  const left = await textOf('old');
  await clickAt(0.25, 90);
  await page.keyboard.type('xxx');
  await sleep(300);
  const leftAfter = await textOf('old');
  const rightAfter = await textOf();
  await page.getByRole('button', { name: 'Show history' }).click();
  const history = page.getByRole('region', { name: 'History' });
  const boxes = history.getByRole('checkbox');
  await boxes.first().waitFor({ timeout: 10_000 });
  await boxes.first().click();
  await boxes.last().click();
  const before = await shownCount();
  await history.getByRole('button', { name: 'Compare the two selected' }).click();
  await page.waitForFunction(
    n => Number(document.querySelector('iframe.kit-projects-frame').dataset.shown) > n,
    before,
    { timeout: 20_000 },
  );
  await sleep(400);
  const versions = await textOf();
  await clickAt(0.75, 90);
  await page.keyboard.type('yyy');
  await sleep(300);
  const versionsAfter = await textOf();
  const said = await page.locator('.kit-projects-save').count();
  check(
    'projects: the left side of a diff, and both sides of two old versions, take no typing and claim no save',
    left === leftAfter && rightAfter === again && versions === versionsAfter && said === 0,
    `left ${left === leftAfter}, right ${rightAfter === again}, versions ${versions === versionsAfter}, said ${said}`,
  );

  // ---- a reload with an edit not written yet (docs: tasks/diff-edits.done.md) -----------------------------------------
  await page.getByRole('button', { name: 'Back to the file' }).click();
  await saveState('saved');
  const asked = [];
  page.on('dialog', dialog => {
    asked.push(dialog.type());
    void dialog.dismiss();
  });
  await clickAt(0.5, 90);
  await page.keyboard.type('rrr');
  await page.reload({ timeout: 3_000 }).catch(() => undefined);
  await saveState('saved');
  const stayed = await textOf();
  check(
    'projects: a reload with an edit not saved yet asks first; stayed, the edit is there and saves itself',
    asked.join() === 'beforeunload' && stayed.includes('rrr'),
    `${asked.join() || 'not asked'}, ${stayed.includes('rrr')}`,
  );
  page.removeAllListeners('dialog');
  await page.goto('about:blank');
  await page.close();
};
