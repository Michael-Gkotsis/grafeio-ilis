// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Check of 25/11, package Π5: the «Έντυπα» with every column, 400 people and empty values. CAPITALS, dates dd/mm/yyyy, never «undefined»/«NaN».
// Kept apart from the document-header check (test/elegxos-2611-p5-exodoi.test.ts) only so that both run in parallel: building the
// 400-person state (bench/state.ts) is most of the time. Only made-up names.
import { describe, it, expect } from 'vitest';
import { Workbook } from '../src/main/xlsx';
import { buildTemplate, fillReport } from '../src/main/reports';
import { FIELDS, SPLITS, candidates, defaultPick, forBuild, withBuilt, type RepKind, type Report } from '../src/shared/reports';
import type { AppState } from '../src/shared/domain';
import { benchState } from '../bench/state';
import { badCells } from './elegxos-2611-p5-exodoi-cells';

const D = '2026-10-12';
const LOWER = /[a-zα-ωάέήίόύώϊϋΐΰς]/;
const ORD = /(?<![\p{L}\d])(\d+)(ος|ου|ης|οι|ες|ων|ο|η)(?![\p{L}\d])/gu;   // ordinal number: the ending stays lowercase (1ο, 2η, 3ος)

describe('Π5: Έντυπα με κάθε στήλη, 400 άτομα, κενές τιμές', () => {
  const s0 = benchState({ n: 400, days: 30, end: D });
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const s: AppState = { ...s0, people: s0.people.map(p => (rnd() < 0.4 ? p : { ...p, iban: rnd() < 0.5 ? '' : 'GR1601101250000000012300695', amka: rnd() < 0.5 ? undefined : '01019012345', afm: '', religion: rnd() < 0.5 ? 'Ορθόδοξος' : '', eid: rnd() < 0.5 ? 'οδηγός' : undefined, sub: rnd() < 0.5 ? '1ος Λόχος' : '', inOn: rnd() < 0.5 ? '2026-05-03' : undefined, email: 'a@b.gr', blood: rnd() < 0.5 ? 'A+' : '' } as typeof p)) };
  async function make(kind: RepKind, cols: { f: string; h: string; w: 'auto' | 'narrow' }[], x: Partial<Report> = {}) {
    const base = { title: 'ΔΟΚΙΜΗ', head: true, date: true, sig: 'list' as const, land: true, sz: 10 as const, fill: 'gray' as const, cols };
    const r0: Report = { id: 'r1', name: 'Δοκιμή', tpl: 't1', kind, sheet: '', head: 1, cols: [], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x };
    const bo = forBuild(base, r0); const b = await buildTemplate(bo, kind); const r = withBuilt(r0, b, bo);
    const ids = candidates(s, r, D).map(y => y.id);
    return { ids, out: await fillReport(b.data, s, r, ids, D, { clock: { today: D, now: 720 } }) };
  }
  for (const kind of ['people', 'duty', 'status', 'weapon', 'cadre', 'wmove'] as RepKind[]) it(kind + ': όλες οι στήλες, κεφαλαία (εκτός e-mail και κωδικών θέσεων), ημερομηνίες ηη/μμ/εεεε', async () => {
    const cols = FIELDS[kind].filter(f => f.k !== 'blank' && f.k !== 'text' && f.k !== 'col').map(f => ({ f: f.k, h: f.head, w: 'auto' as const }));
    const { ids, out } = await make(kind, cols); expect(ids.length).toBeGreaterThan(0);
    const wb = await Workbook.open(out.data); const bad: string[] = [];
    for (const sh of wb.sheetNames()) { const v = await wb.values(sh, 500, 80); bad.push(...badCells(v, sh)); v.forEach((r, i) => r.forEach((c, j) => { if (typeof c === 'string' && LOWER.test(c.replace(ORD, '$1')) && !/@/.test(c) && !/^Θ\d/.test(c)) bad.push(sh + ' ' + (i + 1) + ':' + (j + 1) + ' πεζά ' + JSON.stringify(c)); })); }
    expect(bad).toEqual([]);
  }, 60000);
  it('χωρισμός σε φύλλα (θάλαμος, ουλαμός, Σ.Ι., λόχος με κενό ή με / : * ?): ίδιοι άνθρωποι σε κάθε χωρισμό, σωστά ονόματα φύλλων', async () => {
    const people = s.people.map((p, i) => ({ ...p, sub: i % 3 === 0 ? '' : i % 3 === 1 ? '1ος Λόχος' : 'Ίλη/Β:2*?' }));
    const s2 = { ...s, people }; const counts: number[] = [];
    for (const split of SPLITS.map(x => x.value)) {
      const base = { title: 'ΔΟΚΙΜΗ', head: true, date: true, sig: 'list' as const, land: false, sz: 10 as const, fill: 'gray' as const, cols: [{ f: 'aa', h: 'Α/Α', w: 'narrow' as const }, { f: 'name', h: 'ΟΝΟΜΑ', w: 'auto' as const }, { f: 'sub', h: 'ΛΟΧΟΣ', w: 'auto' as const }] };
      const r0: Report = { id: 'r1', name: 'Δοκιμή', tpl: 't1', kind: 'people', sheet: '', head: 1, cols: [], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', split };
      const bo = forBuild(base, r0); const b = await buildTemplate(bo, 'people'); const r = withBuilt(r0, b, bo);
      const ids = candidates(s2, r, D).map(y => y.id); const out = await fillReport(b.data, s2, r, ids, D, { clock: { today: D, now: 720 } });
      const wb = await Workbook.open(out.data); let n = 0;
      for (const sh of wb.sheetNames()) { expect(sh).not.toMatch(/[\\/:*?[\]]/); n += (await wb.values(sh, 500, 3)).filter(x => typeof x[0] === 'number' && typeof x[1] === 'string' && x[1]).length; }
      counts.push(n);
    }
    expect(new Set(counts).size).toBe(1); expect(counts[0]).toBeGreaterThan(100);
  }, 60000);
});
