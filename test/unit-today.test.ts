// @vitest-environment jsdom
// «Σήμερα» of a total in the whole app: four counters, the jobs, one line for each office, and the chip of the top bar.
//
// Purpose: one number in the counters, in «Σύνολο» and in the chip, on every screen of the total; soldiers + στελέχη =
//   «Δύναμη» of each line; the lines of an office with no app, of a late one and of one with no package.
// Covering: pages/unit-today, shared/model/totalData.tsx, app/useTotalChip.ts, app/TopBar.tsx.
import { afterEach, describe, expect, it } from 'vitest';
import type { OrgRowLine } from '../src/shared/ipc/org';
import { type Opened, openApp } from './support/higher-office';

let app: Opened | null = null;
afterEach(() => {
  app?.close();
  app = null;
});

const cellsOfRow = (tr: Element) => [...tr.children].map((c) => c.textContent?.trim() ?? '');
const bodyRows = () => [...document.querySelectorAll('.officetable tbody tr')].map(cellsOfRow);
const foot = () => cellsOfRow(document.querySelector('.officetable tfoot tr')!);
const chip = () => document.querySelector('.topbar .essochip') as HTMLElement | null;
const ready = () =>
  app!.until(
    () => !!document.querySelector('.officetable tfoot') && !!chip() && foot()[1] !== '',
    'the table of the total',
  );

describe('«Σήμερα» of all offices', () => {
  it('shows the same strength in the counter, in «Σύνολο» and in the chip, on every screen of the total', async () => {
    app = await openApp();
    await ready();
    const [, soldiers, cadre, strength] = foot();
    expect(Number(soldiers) + Number(cadre)).toBe(Number(strength));
    for (const r of bodyRows()) expect(Number(r[1]) + Number(r[2]), r[0]).toBe(Number(r[3]));
    expect(document.querySelector('h1')?.textContent).toBe('Σήμερα');
    expect([...document.querySelectorAll('.ut .ui-kpi__l')].map((e) => e.textContent)).toEqual([
      'Δύναμη',
      'Διαθέσιμοι',
      'Κωλυόμενοι',
      'Απόντες',
    ]);
    expect(document.querySelector('.ut .ui-kpi__n')?.textContent).toBe(strength);
    const want = () => ({ text: 'ΜΟΝΑΔΑ' + strength, tip: soldiers + ' στρατιώτες, ' + cadre + ' στελέχη' });
    const got = () => ({ text: chip()?.textContent, tip: chip()?.dataset.tip });
    expect(got()).toEqual(want());
    await app.press('Δύναμη', '.sidenav');
    await app.until(() => !!document.querySelector('.main .ui-kpis') && !document.querySelector('.ut'), 'Δύναμη');
    expect(got()).toEqual(want());
    await app.press('Έντυπα', '.sidenav');
    await app.until(() => !document.querySelector('.main .officetable'), 'a page of the own office');
    expect(got()).toEqual(want());
  });

  it('opens «Δύναμη» with everybody from a counter', async () => {
    app = await openApp();
    await ready();
    const n = foot()[3];
    await app.press('Δύναμη', '.ut .ui-kpis');
    await app.until(() => !document.querySelector('.ut') && !!document.querySelector('.main .ui-kpis'), 'Δύναμη');
    const pressed = [...document.querySelectorAll('.main button[aria-pressed=true]')].map((b) => b.textContent);
    expect(pressed).toContain('Όλοι');
    expect(document.querySelector('.main .officetable tfoot td')?.textContent).toBe(n);
  });

  it('has «—» and a plain name for an office with no app, and marks only the late and the missing ones', async () => {
    const at = '2026-12-09T09:00';
    const kid = (id: string, name: string) => ({ id, level: 'company' as const, name });
    const line = (office: ReturnType<typeof kid> & { noApp?: true }, over: Partial<OrgRowLine>): OrgRowLine => ({
      office: office as OrgRowLine['office'],
      row: { total: 10, apo: 1, kol: 0, avail: 9, guardsN: 0 },
      last: { at, file: 'a' },
      fresh: { ok: true },
      ...over,
    });
    const rows = [
      line({ ...kid('n1', '3ος Λόχος'), noApp: true }, {}),
      line(kid('l1', '4ος Λόχος'), { fresh: { ok: false, late: 3 } }),
      line(kid('m1', '5ος Λόχος'), { row: null, last: undefined }),
    ];
    app = await openApp({
      // the office file holds the last package of each, like the lines of main
      org: (o) => ({ ...o, children: rows.map((r) => ({ ...r.office, ...(r.last && { last: r.last }) })) }),
      api: () => ({ orgRows: async () => ({ ok: true, rows }) }),
    });
    await app.until(() => app!.text('.officetable').includes('3ος Λόχος'), 'the lines');
    const th = (name: string) =>
      [...document.querySelectorAll('.officetable tbody th')].find((t) => t.textContent?.includes(name))!;
    expect(th('3ος').querySelector('button')).toBeNull();
    expect(th('3ος').textContent).toBe('3ος Λόχος');
    expect(th('4ος').textContent).toContain('⚠ 09/12 09:00 · 3 μέρες πίσω');
    expect(th('5ος').textContent).toContain('Δεν ήρθε ακόμα πακέτο');
    expect(
      bodyRows()
        .find((r) => r[0] === '3ος Λόχος')!
        .slice(1, 4),
    ).toEqual(['—', '—', '10']);
    expect(app.text('.officetable')).toContain('Στρατιώτες και στελέχη χωρίς: 3ος Λόχος');
    expect(app.text('.officetable')).toContain('πακέτα 09/12 09:00');
  });

  it('keeps the chip of one office as it was', async () => {
    app = await openApp();
    await ready();
    const total = chip()!.textContent;
    await app.press('Όλη η Μονάδα', '.topbar');
    await app.press('1ος Λόχος', '.more__menu');
    await app.until(() => chip()?.textContent !== total, 'the chip of the office');
    expect(chip()!.dataset.tip).not.toContain('στρατιώτες,');
  });

  it('names one office below by its own word, also when its settings are in unit mode, and lists everybody', async () => {
    app = await openApp({
      api: (mock) => ({
        orgMirror: async (id) => {
          const r = await mock.orgMirror(id);
          const settings = { mode: 'unit' as const, unitKind: 'ili' as const };
          return r.ok ? { ...r, state: { ...r.state, settings: { ...r.state.settings, ...settings } } } : r;
        },
      }),
    });
    await ready();
    await app.press('Όλη η Μονάδα', '.topbar');
    await app.press('1ος Λόχος', '.more__menu');
    await app.until(() => chip()?.textContent === 'ΙΛΗ40', 'the word of the office');
    await app.press('Στρατιώτες', '.sidenav');
    await app.press('Ημερολόγιο μήνα');
    // all the platoons, not only the first one
    await app.until(() => app!.text('.mg-count').startsWith('40 από 40'), 'every soldier of the office');
  });
});
