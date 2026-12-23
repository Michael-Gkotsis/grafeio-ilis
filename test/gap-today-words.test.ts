// B1 «Σήμερα»: the title by office level, the heading of the office column, the words «με στελέχη», the roster step
// and the tile tip line (H1, M7a, M3, L3; Michael 17/12).
import { describe, expect, it } from 'vitest';
import { WITH_CADRE } from '../src/core/analytics/withCadre';
import { hkaiStrip } from '../src/renderer/pages/hkai/ui/HkaiStrip';
import { officeColHead, nowTitle } from '../src/renderer/shared/lib/officeWords';
import { startSteps } from '../src/renderer/pages/settings/model/startView';
import { nowBoxes, hkNote } from '../src/renderer/pages/today/model/nowBoxes';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { DoNowTiles } from '../src/renderer/pages/today/ui/TodayTiles';
import type { Nav } from '../src/renderer/shared/model';

const company = { level: 'company' as const };
const at = (tier: number, level: 'company' | 'unit' | 'brigade') => ({ level, tier }) as never;

describe('M7a: the title follows the office level', () => {
  it('a company keeps the word of its unit kind, a πυροβολαρχία no longer says «Ίλη»', () => {
    expect(nowTitle('Ίλη')).toBe('Η Ίλη τώρα');
    expect(nowTitle('Λόχος', company)).toBe('Ο Λόχος τώρα');
    expect(nowTitle('Πυροβολαρχία', company)).toBe('Η Πυροβολαρχία τώρα');
  });
  it('another tier says its own noun', () => {
    expect(nowTitle('Ίλη', { level: 'brigade' })).toBe('Η Ταξιαρχία τώρα');
    expect(nowTitle('Ίλη', { level: 'unit' })).toBe('Η Μονάδα τώρα');
    expect(nowTitle('Λόχος', at(20, 'company'))).toBe('Η Διμοιρία τώρα');
    expect(nowTitle('Λόχος', at(10, 'company'))).toBe('Το Φυλάκιο τώρα');
    expect(nowTitle('Λόχος', at(60, 'brigade'))).toBe('Η Μεραρχία τώρα');
  });
});

describe('M7a: the office column names the tier below', () => {
  it('no tree and a unit keep «Λόχος/Ίλη»; a brigade says «Μονάδα», a company «Διμοιρία»', () => {
    expect(officeColHead()).toBe('Λόχος/Ίλη');
    expect(officeColHead(company)).toBe('Διμοιρία');
    expect(officeColHead({ level: 'unit' })).toBe('Λόχος/Ίλη');
    expect(officeColHead({ level: 'brigade' })).toBe('Μονάδα');
    expect(officeColHead(at(60, 'brigade'))).toBe('Ταξιαρχία');
    expect(officeColHead(at(10, 'company'))).toBe('Λόχος/Ίλη'); // the lowest tier has nothing below: the default
  });
});

describe('H1: the same names, other people counted', () => {
  it('the ΗΚΑΙ numbers of the strip say «με στελέχη»', () => {
    const h = { total: 12, kol: 1, apo: 2, avail: 10, soldiers: 9, cadreN: 3 };
    const html = renderToStaticMarkup(hkaiStrip({ state: { rules: {} }, h } as never));
    for (const n of ['Δύναμη', 'Διαθέσιμοι', 'Κωλυόμενοι', 'Απόντες']) expect(html).toContain(n + WITH_CADRE);
  });
  it('the tips of the boxes say that the ΗΚΑΙ counts the cadre and the men on duty', () => {
    const nav = { go: () => {} } as unknown as Nav;
    const boxes = nowBoxes({
      settings: DEFAULT_SETTINGS,
      today: '2026-12-17',
      nav,
      c: { total: 10, present: 8, absent: 2, away: {}, awaySvc: [] } as never,
      kol: { man: [], minus: [] },
      wOut: 0,
      nRec: 0,
    });
    for (const b of boxes) expect(b.tip, b.key).toContain(hkNote());
    expect(hkNote()).toContain('στελέχη');
  });
});

describe('M3: the roster step', () => {
  const st = { ...DEFAULT_SETTINGS };
  const step = (soldiers: number) => startSteps(st, soldiers > 0, soldiers).find((x) => x.key === 'import')!;
  it('is done with soldiers and no Excel linked, and offers the link as an option', () => {
    expect(step(0)).toMatchObject({ done: false });
    expect(step(52)).toMatchObject({ done: true });
    expect(step(52).now).toContain('Μπορείς να συνδέσεις και Excel');
  });
  it('a linked Excel still says so', () => {
    const s = startSteps({ ...st, sources: { people: { file: 'x.xlsx' } } as never }, true, 3);
    expect(s.find((x) => x.key === 'import')).toMatchObject({ done: true, now: 'Έχει δεθεί αρχείο Excel' });
  });
});

describe('L3: the tip of a tile is one line under the tiles', () => {
  it('no floating tip on the tiles; one polite line below them', () => {
    const f = () => {};
    const html = renderToStaticMarkup(
      createElement(DoNowTiles, {
        keys: ['declare', 'forms', 'outs', 'hkai'],
        go: { declare: f, forms: f, outs: f, hkai: f, guard: f, arms: f, cduty: f },
        papers: '',
        declare: ['Δήλωσε', ''],
        usb: f,
        usbWhen: '',
      }),
    );
    expect(html).not.toContain('data-tip');
    expect(html).toContain('class="today__tiletip" aria-live="polite"');
    expect(html.indexOf('today__tiletip')).toBeGreaterThan(html.lastIndexOf('today__tile-tx'));
  });
});
