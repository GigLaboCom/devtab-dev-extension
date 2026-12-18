/**
 * Seam `ProjectPartHandlers` (./projectParts.ts, project-parts §4.14): a merge and a removal walk every part in its
 * order; a part that fails stops none of the others; «Undo» puts every kept part back.
 */
import { describeProjectParts, forgetProjectParts, keepProjectParts, mergeProjectParts } from './projectParts';
import { expect, it } from 'vitest';
import type { ProjectPartHandler } from './projectParts';

const part = (id: string, heard: string[], fails = false): ProjectPartHandler => ({
  id,
  describe: (into, from) => Promise.resolve(fails ? null : `${id}: ${from} into ${into}`),
  merge: (from, into) => {
    heard.push(`${id} merge ${from}→${into}`);
    return fails ? Promise.reject(new Error('no')) : Promise.resolve();
  },
  forget: id_ => {
    heard.push(`${id} forget ${id_}`);
    return fails ? Promise.reject(new Error('no')) : Promise.resolve();
  },
  keep: id_ => {
    heard.push(`${id} keep ${id_}`);
    return Promise.resolve(async () => void heard.push(`${id} back ${id_}`));
  },
});

// project-parts §12.1, 14
it('merge and forget walk every registered part', async () => {
  const heard: string[] = [];
  const parts = [part('links', heard), part('broken', heard, true), part('mark', heard)];
  expect(await describeProjectParts(parts, 'e_a', 'e_b')).toEqual(['links: e_b into e_a', 'mark: e_b into e_a']);
  const back = await keepProjectParts(parts, ['e_a', 'e_b']);
  await mergeProjectParts(parts, 'e_b', 'e_a');
  await forgetProjectParts(parts, ['e_b']);
  await back();
  expect(heard).toEqual([
    'links keep e_a',
    'broken keep e_a',
    'mark keep e_a',
    'links keep e_b',
    'broken keep e_b',
    'mark keep e_b',
    'links merge e_b→e_a',
    'broken merge e_b→e_a',
    'mark merge e_b→e_a',
    'links forget e_b',
    'broken forget e_b',
    'mark forget e_b',
    'links back e_a',
    'broken back e_a',
    'mark back e_a',
    'links back e_b',
    'broken back e_b',
    'mark back e_b',
  ]);
});
