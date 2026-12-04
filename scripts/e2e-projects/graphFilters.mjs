// The filters of the Git log's graph in «Projects» with a companion, in the built extension against the fake host (the
// scripted companion's G-REAL, filtered as ./graphFiltered.mjs says), run by scripts/e2e-projects.mjs after
// ./graphOrder.mjs (f1 chosen, the table at the top): «c0» in «Find in messages» and Enter → one `git.graph.open` with
// text "c0", 10 rows (c09 … c00), row 3's two down pieces dashed and saying why on hover, the note over the table; f1
// is not among them — let go quietly, still shown on the right; a text the companion refuses (201 characters) is said
// at the field with the table kept; «Clear» → 49 rows, no note. Screenshots: filtered in light and dark, the refusal.

/* global document -- page.evaluate callbacks run in the page */

import { nameSha } from './graphMethods.mjs';
import { themeMode } from '../e2e-theme.mjs';

export const runCompanionGraphFilters = async ({ ctx, base, page, check, shoot, sleep, logOf }) => {
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const log = page.getByRole('region', { name: 'Git log' });
  const grid = log.getByRole('grid', { name: 'Commits' });
  const field = log.getByRole('searchbox', { name: 'Find in messages' });
  const arrived = n => grid.locator(`[role="row"][data-row="${n}"][data-sha]`);
  const rows = async () => Number(await grid.getAttribute('aria-rowcount')) - 1;
  const rowsAre = async n => {
    for (let i = 0; i < 40; i++) {
      if ((await grid.count()) && (await rows()) === n) return true;
      await sleep(250);
    }
    return false;
  };
  const selected = () =>
    grid.locator('[role="row"][aria-selected="true"]').evaluateAll(list => list.map(r => Number(r.dataset.row)));
  const pieces = n =>
    arrived(n)
      .locator('g[data-piece]')
      .evaluateAll(list =>
        list.map(g => ({
          piece: g.dataset.piece,
          edge: g.dataset.edge,
          dash: g.querySelector('line')?.getAttribute('stroke-dasharray') ?? null,
          title: g.querySelector(':scope > title')?.textContent ?? null,
        })),
      );
  const note = log.locator('[data-log="filtered"]');
  const f1 = nameSha('f1');

  await log.waitFor({ timeout: 10_000 });
  await arrived(0).waitFor({ timeout: 10_000 });
  const chosenBefore = await selected();

  // The bottom panel made taller, so the ten rows are seen whole; back as it was at the end.
  const splitter = page.locator('.kit-projects-splitter[data-axis="y"]');
  const drag = async dy => {
    const at = await splitter.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
  };
  const splitterAt = async () => (await splitter.boundingBox()).y;
  const before = await splitterAt();
  await drag(-320);
  await sleep(300);
  const moved = (await splitterAt()) - before;

  // ---- «c0», Enter: the snapshot F ----------------------------------------------------------------------------------
  let from = logOf().length;
  await field.fill('c0');
  await field.press('Enter');
  const ten = await rowsAre(10);
  await arrived(9).waitFor({ timeout: 10_000 });
  await arrived(3).locator('[data-node]').waitFor({ timeout: 10_000 });
  await page.mouse.move(0, 0);
  await sleep(300);
  const three = await pieces(3);
  const filtered = {
    rows: await rows(),
    summaries: await grid
      .locator('[role="row"][data-sha] .kit-projects-log-graph-summary')
      .evaluateAll(list => list.map(s => s.textContent)),
    downs: three.filter(p => p.piece === 'down').map(p => [p.edge, p.dash, p.title]),
    upFromC07: three.find(p => p.piece === 'up' && p.edge === '2-3') ?? null,
    note: (await note.count()) ? await note.innerText() : null,
    opens: calls(from, 'git.graph.open').map(c => ({ text: c.params?.text ?? null, author: c.params?.author ?? null })),
    finds: calls(from, 'git.graph.find').map(c => c.params?.sha),
    chosen: await selected(),
    gone: await log.locator('[data-log="selected-gone"]').count(),
    shown: await log.locator(`[data-commit="${f1}"]`).count(),
  };
  const hidden = 'Commits in between are hidden by the filter.';
  check(
    'git graph filters: «c0» and Enter — one open with text c0, 10 rows c09 … c00, row 3’s two down pieces dashed with the filter’s tooltip, the up piece from c07 solid, the note; f1 let go quietly, still shown',
    ten &&
      filtered.rows === 10 &&
      JSON.stringify(filtered.summaries) ===
        JSON.stringify(Array.from({ length: 10 }, (_, r) => `Commit c0${9 - r}`)) &&
      filtered.downs.length === 2 &&
      filtered.downs.every(
        ([edge, dash, title]) => ['3-4', '3-6'].includes(edge) && dash === '3 3' && title === hidden,
      ) &&
      filtered.upFromC07?.dash === null &&
      filtered.upFromC07?.title === null &&
      filtered.note === 'Only matching commits; dashed lines skip the hidden ones.' &&
      // The host's log keeps a text by its length.
      JSON.stringify(filtered.opens) === JSON.stringify([{ text: 'c0'.length, author: null }]) &&
      // f1, chosen by ./graphOrder.mjs, looked for once in the new snapshot (not there).
      filtered.finds.length === 1 &&
      f1.startsWith(filtered.finds[0]) &&
      filtered.chosen.length === 0 &&
      filtered.gone === 0 &&
      filtered.shown === 1,
    JSON.stringify({ chosenBefore, ...filtered }),
  );
  await shoot(page, '10-graph-filtered-light.png');
  await themeMode(ctx, base, 'Dark');
  await page.locator('html[data-mode="dark"]').waitFor({ timeout: 5_000 });
  await sleep(600);
  await shoot(page, '10-graph-filtered-dark.png');
  await themeMode(ctx, base, 'System');
  await page.locator('html[data-mode="light"]').waitFor({ timeout: 5_000 });

  // ---- a text the companion refuses: said at the field, the table kept ----------------------------------------------
  from = logOf().length;
  await field.fill('x'.repeat(201));
  await field.press('Enter');
  const line = log.locator('[data-log-field="text"]');
  const said = await line.waitFor({ timeout: 10_000 }).then(
    () => true,
    () => false,
  );
  await sleep(300);
  const refused = {
    said,
    line: said ? await line.innerText() : null,
    invalid: await field.getAttribute('aria-invalid'),
    rows: await rows(),
    first: (await arrived(0).count()) ? await arrived(0).innerText() : '',
    opens: calls(from, 'git.graph.open').length,
  };
  await shoot(page, '10-graph-filter-refused-light.png');
  check(
    'git graph filters: a text of 201 characters — the companion’s refusal said at the field (aria-invalid), the table of c0 kept',
    refused.said &&
      refused.line?.length > 0 &&
      refused.invalid === 'true' &&
      refused.rows === 10 &&
      refused.first.includes('Commit c09') &&
      refused.opens === 1,
    JSON.stringify(refused),
  );

  // ---- «Clear»: the whole history again ------------------------------------------------------------------------------
  from = logOf().length;
  await log.getByRole('button', { name: 'Clear', exact: true }).click();
  const all = await rowsAre(49);
  await arrived(0).waitFor({ timeout: 10_000 });
  const cleared = {
    rows: await rows(),
    first: await arrived(0).innerText(),
    note: await note.count(),
    line: await log.locator('[data-log-field]').count(),
    field: await field.inputValue(),
    opens: calls(from, 'git.graph.open').map(c => ({ text: c.params?.text ?? null, author: c.params?.author ?? null })),
  };
  check(
    'git graph filters: «Clear» — one open without text or author, 49 rows from M2, no note, no error line, the field empty',
    all &&
      cleared.rows === 49 &&
      cleared.first.includes('Commit M2') &&
      cleared.note === 0 &&
      cleared.line === 0 &&
      cleared.field === '' &&
      JSON.stringify(cleared.opens) === JSON.stringify([{ text: null, author: null }]),
    JSON.stringify(cleared),
  );

  // Left at the top, as found.
  await page.evaluate(() => {
    const scroller = document.querySelector('.kit-projects-log-graph-scroll');
    scroller.scrollTop = 0;
    scroller.dispatchEvent(new Event('scroll'));
  });
  await arrived(0).waitFor({ timeout: 10_000 });
  await drag(-moved);
};
