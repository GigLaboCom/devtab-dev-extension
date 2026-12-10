import { splitPath } from './EditorPath';
import { describe, expect, it } from 'vitest';

describe('splitPath', () => {
  it('keeps the file name apart from its folders', () => {
    expect(splitPath('src/app/server.ts')).toEqual(['src/app/', 'server.ts']);
    expect(splitPath('server.ts')).toEqual(['', 'server.ts']);
    expect(splitPath('~/work/a/')).toEqual(['~/work/', 'a/']);
  });
});
