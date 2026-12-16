// PC.6c (Michael 15/12): what the own parts and the officers format do on the PAPER. Only made-up names.
//
// Purpose: the app's own ΗΚΑΙ form (back sheet) with no `parts` / `offFmt` is cell for cell what it was; with a part, only the
//   cell of «6. ΛΟΙΠΑ» changes (free text first, then the part line); with `offFmt` only «Αξιωματικοί:» changes. The unit's forms
//   (old detection `backEntries`, map cells `backLines` / `backOnes`) write the SAME line.
// Does NOT: draw a screen or test the pure rules (test/pc6c-parts-core.test.ts).
// Covering: src/main/shared/forms/hkai.ts (putLoi), src/main/backFill.ts, src/main/shared/forms/cellBack.ts.
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, HkPart } from '../src/shared/domain';
import { DEFAULT_FORMAT } from '../src/core/excel-in/backForm';
import { backEntries } from '../src/main/backFill';
import { fillHkai } from '../src/main/exports';
import { backLines, backOnes } from '../src/main/shared/forms/cellBack';
import { Workbook } from '../src/main/xlsx';
import { fakeState } from './fixtures';

const D = '2026-11-17';
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: D, newId: () => 'x' + ++n }).state;
const hkai = (s: AppState, h: object): AppState => run(s, { t: 'setSettings', settings: { hkai: h }, text: 'x' });
const PART: HkPart = { id: 'p1', title: 'Δική μου', src: { k: 'text', text: 'ΚΕΙΜΕΝΟ' } };

function base(): AppState {
  let s = fakeState(8);
  s = run(s, {
    t: 'saveCadre',
    cadre: { rank: 'ΙΛΧΟΣ', hk: 'Ίλαρχοι', last: 'ΥΠΟΘΕΤΙΚΟΣ', first: 'ΓΙΑΝΝΗΣ', spec: 'ΠΖ' },
  });
  s = run(s, { t: 'addCadreAbs', abs: { cid: s.cadreList[0].id, kind: 'yp', from: D, to: D } });
  return { ...s, hkaiManual: { [D]: { cells: {}, text: { loi: 'ΕΛΕΥΘΕΡΟ ΚΕΙΜΕΝΟ' } } } } as AppState;
}
/** Every non-empty cell of the back sheet, `ref → text`. */
async function backCells(s: AppState): Promise<Map<string, string>> {
  const wb = await Workbook.open((await fillHkai(T('hkai.xlsx'), s, D)).data);
  const sh = await wb.sheet(1);
  const rows = await wb.values(sh.name, 60, 12);
  return new Map(
    rows.flatMap((row, r) =>
      row.flatMap((v, c) =>
        v != null && v !== '' ? [[String.fromCharCode(65 + c) + (r + 1), String(v)] as [string, string]] : [],
      ),
    ),
  );
}
const changed = (a: Map<string, string>, b: Map<string, string>) =>
  [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k));

describe('the app form', () => {
  it('no parts, no offFmt: the back sheet is cell for cell the same', async () => {
    const was = await backCells(base());
    expect(changed(was, await backCells(hkai(base(), { parts: [] })))).toEqual([]);
  });
  it('a part: only «6. ΛΟΙΠΑ» changes: the free text, then the line of the part', async () => {
    const was = await backCells(base());
    const now = await backCells(hkai(base(), { parts: [PART] }));
    const cells = changed(was, now);
    expect(cells).toHaveLength(1);
    expect(was.get(cells[0])).toContain('ΕΛΕΥΘΕΡΟ ΚΕΙΜΕΝΟ');
    expect(now.get(cells[0])).toMatch(/ΕΛΕΥΘΕΡΟ ΚΕΙΜΕΝΟ[\s\S]*ΔΙΚΗ ΜΟΥ: ΚΕΙΜΕΝΟ/);
  });
  it('a part with nobody writes nothing', async () => {
    const empty: HkPart = { ...PART, src: { k: 'text', text: '' } };
    expect(changed(await backCells(base()), await backCells(hkai(base(), { parts: [empty] })))).toEqual([]);
  });
  it('offFmt: only «Αξιωματικοί:» changes', async () => {
    const was = await backCells(base());
    const now = await backCells(hkai(base(), { offFmt: { fmt: '{1} ({2}) {3} {4}' } }));
    const cells = changed(was, now);
    expect(cells).toHaveLength(1);
    expect(now.get(cells[0])).toBe('ΙΛΧΟΣ (ΠΖ) ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
  });
});

describe('the unit forms write the same lines', () => {
  it('old detection: the part line comes after the free text, unnumbered, in «misc»', () => {
    const misc = backEntries(hkai(base(), { parts: [PART] }), D, DEFAULT_FORMAT).filter((e) => e.sec === 'misc');
    expect(misc.map((e) => e.text).slice(-2)).toEqual(['ΕΛΕΥΘΕΡΟ ΚΕΙΜΕΝΟ', 'ΔΙΚΗ ΜΟΥ: ΚΕΙΜΕΝΟ']);
    expect(misc.at(-1)!.numbered).toBe(false);
  });
  it('map cells: the same line in the section «misc»; no parts = as before', () => {
    const was = backLines(base(), D).misc;
    const now = backLines(hkai(base(), { parts: [PART] }), D).misc;
    expect(now).toEqual([...was, 'ΔΙΚΗ ΜΟΥ: ΚΕΙΜΕΝΟ']);
  });
  it('the officers line is the same in the map cells', () => {
    expect(backOnes(hkai(base(), { offFmt: { fmt: '{3} {4}' } }), D).off).toBe('ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
    expect(backOnes(base(), D).off).toBe('ΙΛΧΟΣ ΥΠΟΘΕΤΙΚΟΣ ΓΙΑΝΝΗΣ');
  });
});
