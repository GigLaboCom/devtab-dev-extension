/**
 * The rules a branch's name follows (D73): git's own (`git check-ref-format --branch`), as the companion checks them
 * before it runs anything — the page says the problem while the name is typed, the companion has the last word. A name
 * never becomes an option: none starts with `-`.
 */

/** What is wrong with a name, in a word: the page's sentence for it is chosen by it. */
export type BranchNameProblem =
  'empty' | 'too-long' | 'reserved' | 'dash' | 'space' | 'character' | 'sequence' | 'slash' | 'dot' | 'lock';

const MAX_BYTES = 255;
const encoder = new TextEncoder();

/** The problem of a name, or null when git takes it. */
export const branchNameProblem = (name: string): BranchNameProblem | null => {
  if (name.length === 0) return 'empty';
  if (encoder.encode(name).length > MAX_BYTES) return 'too-long';
  if (name === 'HEAD' || name === '@') return 'reserved';
  if (name.startsWith('-')) return 'dash';
  if (/\s/.test(name)) return 'space';
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f~^:?*[\\]/.test(name)) return 'character';
  if (name.includes('..') || name.includes('@{') || name.includes('//')) return 'sequence';
  if (name.startsWith('/') || name.endsWith('/')) return 'slash';
  if (name.endsWith('.') || name.split('/').some(part => part.startsWith('.'))) return 'dot';
  if (name.split('/').some(part => part.endsWith('.lock'))) return 'lock';
  return null;
};

/** A name as it is typed: a space becomes `_`, as an IDE's dialog for a new branch does. */
export const typedBranchName = (typed: string): string => typed.replace(/ /g, '_');
