// biome-ignore-all format: dense test code, one line per check
// L4.6: the company's duty papers count a unit seat (an x entry of the dutyLog): the count, the read-back of the linked
// Excel (an x entry never moves, is never «gone», is never changed by the import) and the papers that do NOT change.
import { describe, expect, it } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import type { RawSheet } from '../src/shared/roster';
import { bestFor, dutiesCmd, planDuties, planDutiesWrite, type SourceBinding } from '../src/shared/sources';
import { dutyStats, monthStats } from '../src/core/duty/dutyStats';
import { calModel } from '../src/core/cadre/monthCal';
import { aboveText } from '../src/core/duty/fromAbove';
import { fillFroura, fillHkai } from '../src/main/exports';
import { goldenState, readTemplate, zipHash, GOLDEN_END } from '../bench/golden-lib';
import { fakeState } from './fixtures';

const TODAY = '2026-10-12';
const D = '2026-09-01';
const ctx: Ctx = { today: TODAY, newId: () => 'd1' };
const run = (s: AppState, c: Command) => apply(s, c, ctx);
const up = { pid: 1, kind: 'th' as const, x: 'un-1', l: 'ΥΠΗΡΕΣΙΑ 5 · Μονάδα', h: '08:00 → 10:00' };
function sheetOf(s: AppState, cells: Record<string, string>): RawSheet {
  const days = Array.from({ length: 30 }, (_, i) => String(i + 1));
  return { name: 'ΕΛΕΓΧΟΣ', rows: [
    ['ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΕΠΤΕΜΒΡΙΟΥ 2026'],
    ['Α/Α', 'ΒΘΜ', 'Ο-Σ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΘΑΛΑΜΟΣ', 'ΑΡΓΕΙΑ', 'ΚΑΘΗΜΕΡΙΝΗ', 'ΣΥΝΟΛΟ', 'ΣΚΟΠΙΑ', 'ΜΑΓΕΙΡΕΙΑ', 'ΘΑΛΑΜΟΦΥΛΑΚΑΣ', ...days],
    ...s.people.slice(0, 8).map((p, i) => [i + 1, p.rank, p.spec, p.last, p.first, p.room, 0, 0, 0, 0, 0, 0, ...days.map(d => cells[i + ':' + d] || null)]),
  ] };
}
const bind = (sh: RawSheet): SourceBinding => { const x = bestFor('duties', [sh])!; return { file: 'x.xlsx', sheet: sh.name, header: x.header, cols: x.cols, write: true }; };
const base = (log: AppState['dutyLog'], guards: AppState['guards'] = {}): AppState => ({ ...fakeState(12), guards, dutyLog: log });

describe('what counts', () => {
  it('a unit seat is +1 in the month total and in its kind column', () => {
    const a = dutyStats(base({}))?.get(1)?.total ?? 0;
    const st = dutyStats(base({ [D]: [up] })).get(1)!;
    expect(st.total).toBe(a + 1);
    expect(st.byKind.th).toBe((dutyStats(base({})).get(1)?.byKind.th ?? 0) + 1);
    expect(monthStats(dutyStats(base({ [D]: [up] })), '2026-09').get(1)!.total).toBe(1);
  });
  it('the month calendar cell shows the kind code, the tip names the unit', () => {
    const c = (s: AppState) => calModel(s, '2026-09', 'all').rows.find((r) => r.p.id === 1)!.cells[0];
    expect(c(base({ [D]: [up] })).text).toBe(c(base({ [D]: [{ pid: 1, kind: 'th' }] })).text);
    expect(c(base({ [D]: [up] })).tip).toBe(aboveText(up));
  });
});

describe('papers that do not change', () => {
  it('ΦΡΟΥΡΑ and ΗΚΑΙ are byte-identical with and without a unit seat', async () => {
    const s = goldenState(5);
    const d = GOLDEN_END;
    const pid = s.people[0].id;
    const withX: AppState = { ...s, dutyLog: { ...s.dutyLog, [d]: [...(s.dutyLog?.[d] ?? []), { pid, kind: 'th', x: 'un-1', l: 'ΥΠΗΡΕΣΙΑ 5 · Μονάδα', h: '08:00 → 10:00' }] } };
    for (const [file, fill] of [['froura.xlsx', fillFroura], ['hkai.xlsx', fillHkai]] as const) {
      const a = await fill(readTemplate(file), s, d);
      const b = await fill(readTemplate(file), withX, d);
      expect(await zipHash(b.data)).toBe(await zipHash(a.data));
    }
  });
});

describe('read back of the linked Excel', () => {
  const s0 = base({ [D]: [up] });
  it('a cell that matches the unit seat (bare code) is the same: no add, no differ, no gone, nothing moves', () => {
    const sh = sheetOf(s0, { '0:1': 'Θ' });
    const p = planDuties(sh, bind(sh), s0, '2026-09', TODAY);
    expect(p.changes).toBe(0);
    expect(p.days.flatMap((d) => [...d.adds, ...d.differ, ...d.gone])).toEqual([]);
    expect(run(s0, { t: 'importDuties', ...dutiesCmd(p), source: 'x' }).state).toBe(s0);
  });
  it('the seat code of the same kind does not move the unit seat into a company seat', () => {
    const sh = sheetOf(s0, { '0:1': 'Θ1α' });
    const p = planDuties(sh, bind(sh), s0, '2026-09', TODAY);
    expect(p.days.flatMap((d) => [...d.adds, ...d.differ, ...d.gone])).toEqual([]);
    const r = run(s0, { t: 'importDuties', ...dutiesCmd(p), source: 'x' }).state;
    expect(r.guards[D]).toBeUndefined();
    expect(r.dutyLog[D]).toEqual([up]);
  });
  it('a unit seat with no cell is not «gone»; the write-back puts the code, and the round trip changes nothing', () => {
    const sh = sheetOf(s0, {});
    const b = bind(sh);
    const p = planDuties(sh, b, s0, '2026-09', TODAY);
    expect(p.days.flatMap((d) => d.gone)).toEqual([]);
    expect(run(s0, { t: 'importDuties', ...dutiesCmd(p), source: 'x' }).state).toBe(s0);
    const w = planDutiesWrite(sh, b, s0, TODAY, p.keys);
    expect(w.sets).toEqual([{ r: 2, c: 12, v: 'Θ' }]);
    const rows = sh.rows.map((r) => [...r]);
    for (const x of w.sets) rows[x.r][x.c] = x.v as string;
    const sh2 = { ...sh, rows };
    const p2 = planDuties(sh2, b, s0, '2026-09', TODAY, {}, p.keys);
    expect(p2.changes).toBe(0);
    expect(p2.days).toEqual([]);
    expect(run(s0, { t: 'importDuties', ...dutiesCmd(p2), source: 'x' }).state).toBe(s0);
  });
  it('a plain seatless entry still moves into a free seat (as before)', () => {
    const s = base({ [D]: [{ pid: 1, kind: 'th' }] });
    const sh = sheetOf(s, { '0:1': 'Θ1α' });
    const r = run(s, { t: 'importDuties', ...dutiesCmd(planDuties(sh, bind(sh), s, '2026-09', TODAY)), source: 'x' }).state;
    expect(r.guards[D]).toEqual({ th1: 1 });
  });
  it('a different kind in the cell differs and names the unit seat; the unit seat stays', () => {
    const sh = sheetOf(s0, { '0:1': 'Μ1' });
    const p = planDuties(sh, bind(sh), s0, '2026-09', TODAY);
    expect(p.days[0].differ[0].app).toBe(aboveText(up));
    const r = run(s0, { t: 'importDuties', ...dutiesCmd(p), source: 'x' }).state;
    expect(r.dutyLog[D]).toEqual([up]);
  });
});

describe('the «Δ/Υ» of the unit (dy)', () => {
  const dy = { pid: 1, kind: 'ly' as const, x: 'un-1', l: 'Δ/Υ · Μονάδα', h: '14:00 → 14:00', dy: true as const };
  it('the unit sends dy only for its «Δ/Υ» seat, and the answer keeps it', async () => {
    const { extRows, readExt } = await import('../src/core/org/extSeats');
    const s = { ...fakeState(12), guards: { [D]: { dy: 1_000_001, ly: 1_000_002 } } } as AppState;
    const rows = extRows(s, 0, 'Μονάδα', D, D);
    expect(rows.map((r) => [r.pid, r.kind, r.dy ?? null])).toEqual([[1, 'ly', true], [2, 'ly', null]]);
    expect(readExt({ from: D, to: D, rows })!.rows).toEqual(rows);
  });
  it('the calendar cell and the write-back say «ΔΥ», the round trip changes nothing', () => {
    const cal = (s: AppState) => calModel(s, '2026-09', 'all').rows.find((r) => r.p.id === 1)!.cells[0].text;
    expect(cal(base({ [D]: [dy] }))).toBe('ΔΥ');
    expect(cal(base({ [D]: [{ ...dy, dy: undefined }] }))).toBe('ΛΥ');
    const s1 = base({ [D]: [dy] });
    const sh = sheetOf(s1, {});
    const b = bind(sh);
    const p = planDuties(sh, b, s1, '2026-09', TODAY);
    const w = planDutiesWrite(sh, b, s1, TODAY, p.keys);
    expect(w.sets.map((x) => x.v)).toEqual(['ΔΥ']);
    const rows = sh.rows.map((r) => [...r]);
    for (const x of w.sets) rows[x.r][x.c] = x.v as string;
    const p2 = planDuties({ ...sh, rows }, b, s1, '2026-09', TODAY, {}, p.keys);
    expect(p2.changes).toBe(0);
    expect(run(s1, { t: 'importDuties', ...dutiesCmd(p2), source: 'x' }).state).toBe(s1);
  });
});
