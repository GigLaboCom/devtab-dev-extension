import { defineArea, fill, getLocale, isPlural, onLocaleChange, setLocale, textOf, whenTextReady } from './text';
import { isTextReady, wordsOf } from './words';
import { afterEach, describe, expect, it } from 'vitest';
import type { Message } from './text';

const EN = {
  title: 'Projects',
  retryIn: 'Trying again in {seconds} s.',
  projects: { one: '{count} project', other: '{count} projects' },
  group: { inner: 'Inner', named: 'Hello, {name}' },
  variant: { a: 'A {x}', b: 'B {x}' },
};
const RU = {
  title: 'Проекты',
  retryIn: 'Новая попытка через {seconds} с.',
  projects: { one: '{count} проект', few: '{count} проекта', many: '{count} проектов', other: '{count} проекта' },
  group: { inner: 'Внутри', named: 'Привет, {name}' },
  variant: { a: 'А {x}' },
};

let loads = 0;
const area = defineArea('test', EN, async code => {
  loads += 1;
  if (code === 'ru') return { default: RU };
  throw new Error(`no ${code}`);
});
const TEXT = textOf(area, {
  retryIn: (m: Message, seconds: number) => m({ seconds }),
  group: { named: (m: Message, name: string) => m({ name }) },
  variant: (m: Message, which: 'a' | 'b', x: string) => m.sub(which, { x }),
});

afterEach(() => setLocale('en'));

describe('a text object', () => {
  it('reads English before any language is set', () => {
    expect(getLocale()).toBe('en');
    expect(TEXT.title).toBe('Projects');
    expect(TEXT.retryIn(5)).toBe('Trying again in 5 s.');
    expect(TEXT.projects(1)).toBe('1 project');
    expect(TEXT.projects(1234)).toBe('1,234 projects');
    expect(TEXT.group.inner).toBe('Inner');
    expect(TEXT.group.named('Ann')).toBe('Hello, Ann');
    expect(TEXT.variant('b', 'x')).toBe('B x');
  });

  it('switches language with its words loaded first; a missing message is read from English', async () => {
    const root = { lang: '', dir: '' };
    const seen: string[] = [];
    const stop = onLocaleChange(code => seen.push(code));
    await setLocale('ru', root);
    stop();
    expect(seen).toEqual(['ru']);
    expect(root).toEqual({ lang: 'ru', dir: 'ltr' });
    expect(TEXT.title).toBe('Проекты');
    expect(TEXT.retryIn(3)).toBe('Новая попытка через 3 с.');
    expect([1, 2, 5, 21, 1234].map(n => TEXT.projects(n))).toEqual([
      '1 проект',
      '2 проекта',
      '5 проектов',
      '21 проект',
      '1 234 проекта',
    ]);
    expect(TEXT.variant('a', '1')).toBe('А 1');
    expect(TEXT.variant('b', '1')).toBe('B 1');
  });

  it('an unknown or failing language is English; loads happen once', async () => {
    await setLocale('xx');
    expect(getLocale()).toBe('en');
    await setLocale('de');
    expect(getLocale()).toBe('de');
    expect(TEXT.title).toBe('Projects');
    const before = loads;
    await setLocale('ru');
    await whenTextReady();
    expect(loads).toBe(before);
  });

  it('keeps what is fixed out of the catalogues', async () => {
    const small = defineArea('small', { title: 'Projects' }, async () => ({ default: { title: 'Проекты' } }));
    const withFixed = textOf(small, {}, { command: 'devtab doctor' });
    await setLocale('ru');
    expect(withFixed.command).toBe('devtab doctor');
    expect(withFixed.title).toBe('Проекты');
    expect(() => textOf(small, {}, { title: 'x' })).toThrow(/both fixed/);
  });

  it('refuses a template for a key the catalogue lacks, and a message with parameters but no template', () => {
    expect(() => textOf(area, { nope: (m: Message) => m() })).toThrow(/nope/);
    expect(() => textOf(area)).toThrow(/retryIn takes parameters/);
  });
});

describe('the words of a package that is not the page’s (D55: wordsOf)', () => {
  const WORDS = wordsOf(area, {
    retryIn: (m: Message, seconds: number) => m({ seconds }),
    group: { named: (m: Message, name: string) => m({ name }) },
    variant: (m: Message, which: 'a' | 'b', x: string) => m.sub(which, { x }),
  });

  it('reads the language it is asked for, whatever the page’s; an unknown code is English', async () => {
    await whenTextReady('ru');
    expect(isTextReady('ru')).toBe(true);
    expect(getLocale()).toBe('en');
    const ru = WORDS.in('ru');
    expect(ru.title).toBe('Проекты');
    expect(ru.retryIn(5)).toBe('Новая попытка через 5 с.');
    expect(ru.projects(1234)).toBe('1 234 проекта');
    expect(ru.group.named('Аня')).toBe('Привет, Аня');
    expect(ru.variant('b', '1')).toBe('B 1');
    expect(WORDS.in('en').title).toBe('Projects');
    expect(WORDS.in('xx').title).toBe('Projects');
    expect(TEXT.title).toBe('Projects');
    expect(WORDS.in('ru')).toBe(ru);
  });
});

describe('fill', () => {
  it('leaves unknown parameters and plain braces as they are', () => {
    expect(fill('{a} and {b} and { }', { a: 'x' })).toBe('x and {b} and { }');
    expect(isPlural({ one: 'a', other: 'b' })).toBe(true);
    expect(isPlural({ inner: 'a', other: 'b' })).toBe(false);
  });
});
