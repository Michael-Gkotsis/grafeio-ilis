// Λ/Υ and Δ/Υ as two services: names and seats on the papers, and the read-back of the duty Excel.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { fillFroura } from '../src/main/exports';
import { pickPeople } from '../src/shared/rules';
import { Workbook } from '../src/main/xlsx';
import { mergeDuties } from '../src/core/excel-in/dutyCheckIn';
import { runQuery } from '../src/core/analytics/query';
import { bestFor, planDutiesWrite } from '../src/shared/sources';
import type { RawSheet } from '../src/shared/roster';
import { lyName, paperSvcName } from '../src/core/duty/lySeats';
import { hkOrganLists, hkOrgans } from '../src/core/hkai/hkOrgans';
import { fakeState } from './fixtures';

const D = '2026-10-14';
let seq = 0;
const ctx: Ctx = { today: D, newId: () => 'q' + ++seq };
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const edit = (s: AppState, id: string, patch: object) =>
  run(s, { t: 'editBlock', phase: 'sven', id, name: '', hrs: {}, ...patch } as Command);
const blk = (s: AppState, id: string) => blocksOf(s.settings, 'sven').find((b) => b.id === id)!;
const T = fs.readFileSync(path.join(__dirname, '..', 'templates', 'froura.xlsx'));
const texts = async (s: AppState) => {
  const ws = await (await Workbook.open((await fillFroura(T, s, D)).data)).sheet(0);
  return Object.values(ws.dump().cells);
};
/** Two seats of Λ/Υ, one of Δ/Υ, all filled on the day. */
const two = (name = '') => {
  const s = edit(fakeState(30), 'ly1', { per: 2, ...(name ? { name } : {}) });
  return { ...s, guards: { [D]: { ly: 3, ly_2: 4, dy: 5 } } } as AppState;
};

describe('the name of the service', () => {
  it('stays «Λ/Υ και Δ/Υ» until a name or a seat changes', () => {
    const s = fakeState(3);
    expect(paperSvcName(s.settings, blk(s, 'ly1'))).toBe('Λ/Υ και Δ/Υ');
    const renamed = edit(s, 'ly1', { name: 'Λοχίας Υπηρεσίας' });
    expect(paperSvcName(renamed.settings, blk(renamed, 'ly1'))).toBe('Λοχίας Υπηρεσίας');
    expect(paperSvcName(renamed.settings, blk(renamed, 'dy1'))).toBe('Δ/Υ');
    expect(lyName(renamed.settings, 'ly')).toBe('Λοχίας Υπηρεσίας');
  });
});

describe('the order of the services', () => {
  it('a service placed above Λ/Υ gets its own rows; the fixed lines of Λ/Υ and Δ/Υ stay as they are', async () => {
    const s0 = fakeState(30);
    const day = { ...s0, guards: { [D]: { ly: 3, dy: 5 } } } as AppState;
    const add = {
      t: 'addBlock',
      phase: 'sven',
      name: 'Πύλη',
      kind: 'other',
      armed: false,
      n: 1,
      per: 1,
      hrs: '',
      codes: ['Π1'],
    };
    const last = run(day, add as Command);
    const first = run(day, { ...add, at: 0 } as Command);
    expect(
      blocksOf(first.settings, 'sven')
        .map((b) => b.name)
        .slice(0, 3),
    ).toEqual(['Πύλη', 'Λ/Υ', 'Δ/Υ']);
    const [a, b] = [await texts(last), await texts(first)];
    expect([...b].sort()).toEqual([...a].sort());
    expect(b.slice(0, 8)).toEqual(a.slice(0, 8));
  });
});

describe('every seat of the service on the day', () => {
  it('ΗΚΑΙ takes all of them', () => {
    const s = two();
    expect(hkOrganLists(s, D)).toEqual({ ly: [3, 4], dy: [5] });
    expect(hkOrgans(s, D)).toEqual({ ly: 3, dy: 5 });
  });
  it('ΦΡΟΥΡΑ writes the names with « / », and the new name of the line', async () => {
    const s = two('Λοχίας');
    const line = (await texts(s)).find((v) => v.startsWith('ΛΟΧΙΑΣ:'))!;
    expect(line).toContain(s.people[2].last);
    expect(line).toContain(' / ');
    expect(line).toContain(s.people[3].last);
  });
  it('the duty Excel reads «ΛΥ» of a man on any seat as the same', () => {
    const s = two();
    const m = mergeDuties(s, D, [{ pid: 4, k: 'ly', kind: 'ly', raw: 'ΛΥ' }]);
    expect(m.differ).toEqual([]);
    expect(m.adds).toEqual([]);
  });
  it('a version of Δ/Υ goes into a grid that counts letters as «ΔΥ», not «ΛΥ»', () => {
    const v = run(fakeState(12), { t: 'blockVersion', phase: 'sven', id: 'dy1', from: '2026-10-20' });
    const seat = blocksOf(v.settings, 'sven').find((b) => b.of === 'dy1')!.posts[0].k;
    const s = { ...v, guards: { '2026-10-21': { [seat]: 1 } } };
    const days = Array.from({ length: 31 }, (_, i) => String(i + 1));
    const sheet: RawSheet = {
      name: 'ΕΛΕΓΧΟΣ',
      countif: ['ΛΥ'],
      rows: [
        ['ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΟΚΤΩΒΡΙΟΥ 2026'],
        ['Α/Α', 'ΒΘΜ', 'Ο-Σ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΘΑΛΑΜΟΣ', ...days],
        ...s.people
          .slice(0, 8)
          .map((p, i) => [i + 1, p.rank, p.spec, p.last, p.first, p.room, ...days.map(() => null)]),
      ],
    };
    const x = bestFor('duties', [sheet])!;
    const b = { file: 'x.xlsx', sheet: sheet.name, header: x.header, cols: x.cols, write: true };
    expect(planDutiesWrite(sheet, b, s, D).sets.map((c) => c.v)).toEqual(['ΔΥ']);
  });
});

describe('a «Μόνο στελέχη» Λ/Υ', () => {
  it('writes the rank and the name of the στέλεχος on its line', async () => {
    const cadreDuty = { groups: [{ id: 'g', name: 'Αξιωματικοί', services: [] }] };
    let s = run(fakeState(30), { t: 'setSettings', settings: { cadreDuty }, text: 'δοκιμή' } as unknown as Command);
    s = run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΣΤΕΛΕΧΟΣ', first: 'ΟΝΟΜΑ' } } as Command);
    s = edit(s, 'ly1', { who: 'cadre', cadreGroup: 'g' });
    const cid = s.cadreList[0].id;
    const pid = pickPeople(s).find((p) => p.cid === cid)!.id;
    s = run(s, { t: 'assign', date: D, k: 'ly', pid, cid } as Command);
    const line = (await texts(s)).find((v) => v.startsWith('Λ/Υ:'))!;
    expect(line).toContain('ΣΤΕΛΕΧΟΣ');
    expect(line).toContain('ΛΧΙΑΣ');
    expect(hkOrgans(s, D).ly).toBe(s.guards[D]!.ly);
  });
});

describe('«Αναλύσεις», source of capabilities', () => {
  it('names each of the two once; the joint copy for an older app is not a row', () => {
    const s = run(fakeState(10), { t: 'setCap', pid: 3, key: 'ly', v: 'off' } as Command);
    const t = runQuery(s, {
      source: 'caps',
      by: [{ field: 'service' }],
      measure: { kind: 'count' },
      range: { from: D, to: D },
    } as never);
    expect(JSON.stringify(t)).toContain('Λ/Υ');
    expect(JSON.stringify(t)).toContain('Δ/Υ');
    expect(JSON.stringify(t)).not.toContain('Λ/Υ - Δ/Υ');
  });
});
