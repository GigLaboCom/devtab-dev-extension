// Completion's level 2 (D66) in «Projects» with a companion, in the built extension against the fake host
// (./fake-host.mjs, the scripted companion of ./companion.mjs: its names index is the contract's vectors'), run by
// scripts/e2e-projects.mjs: in a project's file, a word typed and a pause → `completion.names` with the word, the file
// and its project → the companion's names in the editor's list, taken with Tab; a path typed in a string → its folder's
// entries (`completion.paths`), a folder taken with its `/`; the companion's `rate-limited` → no error on the page,
// and the next question after its wait is answered again. How long level 2 takes is measured and reported, never held
// to a number (D61): the page's own time from the editor's question to the companion's answer (`data-completion-ms` of
// the editor's frame), and from the last key to the answer in the page (the pause before the question included).

/* global document, location, addEventListener, removeEventListener -- page.evaluate callbacks run in the page */

const PROJECT = 'p_abcdefgh23';
const FILE = 'src/app.txt';

export const runCompanionCompletion = async ({
  page,
  check,
  shoot,
  sleep,
  command,
  logOf,
  setMode,
  waitState,
  report,
}) => {
  const frame = page.locator('iframe.kit-projects-frame');
  const calls = (from, method) =>
    logOf()
      .slice(from)
      .filter(r => r.event === 'in' && r.type === 'call' && r.method === method);
  const go = async hash => {
    await page.evaluate(h => (location.hash = h), hash);
    await page.locator('.kit-projects').waitFor({ timeout: 15_000 });
    await waitState(page, 'ready');
  };
  /** The editor's text, as the editor holds it now (`viewer/read`, answered to the section's page). */
  const editorText = () =>
    page.evaluate(
      () =>
        new Promise(resolve => {
          const el = document.querySelector('iframe.kit-projects-frame');
          const id = 9_000_000 + Math.floor(Math.random() * 1000);
          const onMessage = e => {
            if (e.data?.id === id) {
              removeEventListener('message', onMessage);
              resolve(e.data.text ?? e.data.message);
            }
          };
          addEventListener('message', onMessage);
          el.contentWindow.postMessage({ type: 'viewer/read', id, side: 'new' }, location.origin);
        }),
    );
  const answers = () => frame.evaluate(el => Number(el.dataset.completionAnswers ?? 0));
  /**
   * Types as a person does — keys closer together than the editor's pause before a question (150 ms), so only the last
   * one asks —, then waits for the page to have answered the editor once more (only against a hang). The times: the
   * companion's (the page's measure) and from the last key to the answer in the page.
   */
  const typeAndWait = async text => {
    const before = await answers();
    let typed = 0;
    for (const [at, key] of [...text].entries()) {
      if (at) await sleep(40);
      await page.keyboard.type(key);
      typed = Date.now();
    }
    await page.waitForFunction(
      n => Number(document.querySelector('iframe.kit-projects-frame')?.dataset.completionAnswers ?? 0) > n,
      before,
      { timeout: 15_000, polling: 10 },
    );
    const keyToAnswerMs = Date.now() - typed;
    const pageMs = await frame.evaluate(el => Number(el.dataset.completionMs));
    // The list is drawn on the next frames of the canvas.
    await sleep(200);
    return { keyToAnswerMs, pageMs };
  };

  // A fresh companion (its repository as the vectors saw it, the project writable), as a lost port brings.
  setMode({ mode: 'normal' });
  command({ exit: true });
  await page.waitForFunction(
    () => document.querySelector('.kit-projects')?.getAttribute('data-connection') === 'reconnecting',
    null,
    { timeout: 10_000 },
  );
  await waitState(page, 'ready');
  await go(`#/projects/${PROJECT}`);
  await go(`#/projects/${PROJECT}/${encodeURIComponent(FILE)}`);
  await frame.and(page.locator('[data-ready]')).waitFor({ timeout: 45_000 });
  await page.locator('.kit-projects-save[data-state="saved"]').waitFor({ timeout: 15_000 });
  const box = await frame.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 20);
  await page.keyboard.press('End');
  const firstLine = async () => (await editorText()).split('\n')[0];
  const start = await firstLine();

  // ---- names: «comp» — no word of the file starts with it; the index has compute, completeAll, complete_word, Completer,
  // in the server's order (kept in the list; the case of «comp» first)
  let mark = logOf().length;
  const names = await typeAndWait(' comp');
  const namesAsked = calls(mark, 'completion.names');
  await shoot(page, 'projects-completion-names-light.png');
  await page.keyboard.press('Tab');
  await sleep(200);
  const afterNames = await firstLine();
  check(
    'projects: completion — a word typed in a project’s file asks the companion once after the pause (`completion.names` with the file and its project); its names join the list in its order, Tab takes the first',
    namesAsked.length === 1 &&
      namesAsked[0].params?.prefix === 'comp' &&
      namesAsked[0].params?.path === FILE &&
      namesAsked[0].params?.project === PROJECT &&
      afterNames === `${start} compute`,
    `${JSON.stringify(namesAsked.map(c => c.params))}; line ${JSON.stringify(afterNames)}; ${JSON.stringify(names)}`,
  );

  // ---- paths: «'../d» in a string — the root's entries that start with «d»: docs/ ---------------------------------------
  mark = logOf().length;
  const paths = await typeAndWait(" '../d");
  const pathsAsked = calls(mark, 'completion.paths');
  await shoot(page, 'projects-completion-paths-light.png');
  await page.keyboard.press('Tab');
  await sleep(200);
  const afterPaths = await firstLine();
  check(
    'projects: completion — a path typed in a string asks for its folder’s entries (`completion.paths` from the open file); a folder is taken with its `/`',
    pathsAsked.length === 1 &&
      pathsAsked[0].params?.from === FILE &&
      pathsAsked[0].params?.prefix === '../d' &&
      afterPaths.startsWith(`${afterNames} '../docs/`),
    `${JSON.stringify(pathsAsked.map(c => c.params))}; line ${JSON.stringify(afterPaths)}; ${JSON.stringify(paths)}`,
  );

  // ---- `rate-limited`: no error on the page, the list without the project's names; asked again after the wait --------
  command({ failNext: { method: 'completion.names', code: 'rate-limited', data: { retryAfterMs: 300 } } });
  await sleep(300);
  mark = logOf().length;
  // The quote closes the string first: «sav» is a word again, not a path.
  await typeAndWait("' sav");
  const limited = {
    asked: calls(mark, 'completion.names').length,
    error: await page.locator('.kit-projects-note[data-tone="error"]').count(),
  };
  // Past the wait the companion named: the next word asks again and is answered.
  await sleep(400);
  mark = logOf().length;
  await typeAndWait('e');
  const again = calls(mark, 'completion.names');
  await page.keyboard.press('Tab');
  await sleep(200);
  const afterLimit = await firstLine();
  check(
    'projects: completion — the companion’s `rate-limited` shows no error and offers no project names; after the wait it names, the next question is answered again',
    limited.asked === 1 &&
      limited.error === 0 &&
      again.length === 1 &&
      again[0].params?.prefix === 'save' &&
      afterLimit.endsWith(' saveAll'),
    `${JSON.stringify(limited)}; then ${JSON.stringify(again.map(c => c.params))}; line ${JSON.stringify(afterLimit)}`,
  );

  // The time of level 2, as a number (D61): never a check.
  report.projects.completion = { names, paths };
  console.log(
    `    completion level 2: names ${names.pageMs} ms in the page (key → answer ${names.keyToAnswerMs} ms), paths ${paths.pageMs} ms (key → answer ${paths.keyToAnswerMs} ms)`,
  );
};
