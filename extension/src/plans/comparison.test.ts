import { COMPARISON, FAQ } from './comparison';
import en from '../i18n/locales/en/plans.json';
import { PRO_FEATURES } from '../proNotice/features';
import { describe, expect, it } from 'vitest';

describe('the Pro page’s table of Free and Pro', () => {
  const rows = COMPARISON.flatMap(g => g.rows);

  it('has a row for every feature the edition can leave out', () => {
    const shown = new Set(rows.map(r => r.feature).filter(Boolean));
    for (const feature of Object.keys(PRO_FEATURES)) expect(shown, feature).toContain(feature);
  });

  it('says every row and cell in words of the catalogue', () => {
    for (const group of COMPARISON) expect(en.compare.groups).toHaveProperty(group.id);
    for (const row of rows) {
      expect(en.compare.rows).toHaveProperty(row.text);
      for (const cell of [row.free, row.pro])
        if (typeof cell === 'object') expect(en.compare.rows).toHaveProperty(cell.text);
    }
  });

  it('gives Pro everything, and Free never a Pro feature in full', () => {
    for (const row of rows) {
      expect(row.pro).toBe(true);
      if (row.feature) expect(row.free).not.toBe(true);
    }
  });

  it('asks only questions the catalogue answers', () => {
    for (const key of FAQ) {
      expect(en.faq[key].q).toBeTruthy();
      expect(en.faq[key].a).toBeTruthy();
    }
  });
});
