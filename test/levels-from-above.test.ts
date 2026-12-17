// biome-ignore-all format: dense test code, one line per check
// L4.5: the company sees the unit's seats: the words and counts (`fromAbove`), the rule of `removeDutyLog`, the armed rows,
// the month calendar tip, the job of «Σήμερα» and the cell «Υπηρεσίες» of «Ανταλλαγή».
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { aboveCount, aboveOn, aboveText, isFromAbove } from '../src/core/duty/fromAbove';
import { armedRows } from '../src/core/weapons/armed';
import { dutyPicks } from '../src/core/weapons/weaponPick';
import { calModel } from '../src/core/cadre/monthCal';
import { extRows, extSig, extWindow, remapPid, type OrgFile } from '../src/core/org';
import { emptyState, type AppState } from '../src/core/model/state';
import type { BlockDef } from '../src/core/model/duty';
import type { SeatlessDuty } from '../src/core/model/records';
import { extCell } from '../src/renderer/pages/exchange/model/cells';
import { aboveTask, aboveTitle } from '../src/renderer/pages/today/model/aboveTask';
import { fakePeople } from './fixtures';

const DAY = '2026-12-16';
const NEXT = '2026-12-17';
const ctx: Ctx = { today: DAY, newId: () => 'x1' };
const plain: SeatlessDuty = { pid: 1, kind: 'th' };
const up: SeatlessDuty = { pid: 1, kind: 'th', x: 'un-1', l: 'ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα', h: '08:00-10:00' };
const people = () => fakePeople(3).map((p) => ({ ...p, post: null, si: 'Ι1', rank: 'ΣΤΡ' }));
const withLog = (dutyLog: AppState['dutyLog']): AppState => ({ ...emptyState(), people: people(), dutyLog });

describe('words and counts', () => {
  it('isFromAbove and aboveOn pick the entries with x', () => {
    expect(isFromAbove(up)).toBe(true);
    expect(isFromAbove(plain)).toBe(false);
    expect(aboveOn(withLog({ [DAY]: [plain, up] }), DAY)).toEqual([up]);
    expect(aboveOn(withLog({}), DAY)).toEqual([]);
  });
  it('aboveText: label + hours, label alone, fallback by kind', () => {
    expect(aboveText(up)).toBe('ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα · 08:00-10:00');
    expect(aboveText({ ...up, h: undefined })).toBe('ΥΠΗΡΕΣΙΑ 5 1ος α · Μονάδα');
    expect(aboveText({ pid: 1, kind: 'th', x: 'u' })).toMatch(/ · Μονάδα$/);
  });
  it('aboveCount: distinct men and seats in the range', () => {
    const s = withLog({ [DAY]: [up, { ...up, l: 'Β' }, { ...up, pid: 2 }, plain], [NEXT]: [up], '2026-12-30': [up] });
    expect(aboveCount(s, DAY, NEXT)).toEqual({ men: 2, seats: 4 });
    expect(aboveCount(s, '2027-01-01', '2027-01-02')).toEqual({ men: 0, seats: 0 });
  });
});

describe('removeDutyLog', () => {
  it('refuses an entry from above', () => {
    const s = withLog({ [DAY]: [up] });
    expect(() => apply(s, { t: 'removeDutyLog', date: DAY, pid: 1, kind: 'th' }, ctx)).toThrow('Αυτή την υπηρεσία την αλλάζει η Μονάδα.');
  });
  it('still removes the plain entry of the same man and kind, and keeps the one from above', () => {
    const s = withLog({ [DAY]: [up, plain] });
    const r = apply(s, { t: 'removeDutyLog', date: DAY, pid: 1, kind: 'th' }, ctx);
    expect(r.state.dutyLog[DAY]).toEqual([up]);
  });
});

describe('armed rows', () => {
  const blk: BlockDef = { id: 'b1', kind: 'th', name: 'ΦΡΟΥΡΑ', armed: true, custom: true, posts: [{ k: 'b1s1', label: 'Θ1', short: 'Θ1' }] };
  const base = (dutyLog: AppState['dutyLog']): AppState => { const s = emptyState(); return { ...s, people: people(), settings: { ...s.settings, blocks: [blk] }, dutyLog }; };
  it('x with a: ONE row with the label and the hours', () => {
    const rows = armedRows(base({ [DAY]: [{ ...up, a: true }] }), DAY);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: up.l, who: 1, owner: 1, mode: 'own' });
    expect(rows[0].from).toBe(8 * 60 + 1440);
    expect(rows[0].to).toBe(10 * 60 + 1440);
  });
  it('the hours as the unit sends them («14:00 → 14:00»): the whole duty day from 14:00; «08:00 → 10:00» = 2 hours', () => {
    const [r] = armedRows(base({ [DAY]: [{ ...up, h: '14:00 → 14:00', a: true }] }), DAY);
    expect([r.from, r.to]).toEqual([14 * 60, 14 * 60 + 1440]);
    const [r2] = armedRows(base({ [DAY]: [{ ...up, h: '08:00 → 10:00', a: true }] }), DAY);
    expect(r2.to - r2.from).toBe(120);
  });
  it('hours that do not parse: the whole duty day', () => {
    const [r] = armedRows(base({ [DAY]: [{ ...up, h: 'από τις 8', a: true }] }), DAY);
    expect(r.to - r.from).toBe(1440);
  });
  it('x without a: no row, and it never matches the block of the company by kind', () => {
    const s = base({ [DAY]: [up] });
    expect(armedRows(s, DAY)).toEqual([]);
    expect(dutyPicks(s, DAY)).toEqual([]);
  });
  it('a plain seatless entry keeps its old row', () => {
    const rows = armedRows(base({ [DAY]: [plain] }), DAY);
    expect(rows.map((r) => r.label)).toEqual(['ΦΡΟΥΡΑ (χωρίς θέση)']);
    expect(dutyPicks(base({ [DAY]: [plain] }), DAY).map((p) => p.block)).toEqual(['b1']);
  });
});

describe('month calendar tip', () => {
  it('a cell with a duty from above names it in the tip; the text is the same as without', () => {
    const find = (s: AppState) => calModel(s, '2026-12', 'all').rows.find((r) => r.p.id === 1)!.cells[15];
    const a = find(withLog({ [DAY]: [up] }));
    const b = find(withLog({ [DAY]: [plain] }));
    expect(a.text).toBe(b.text);
    expect(a.tip).toBe(aboveText(up));
    expect(b.tip).toBeUndefined();
  });
});

describe('«Σήμερα» job', () => {
  const nav = { go: () => {} } as never;
  it('one job with the count of men, only when tomorrow has some', () => {
    const t = aboveTask(withLog({ [NEXT]: [up, { ...up, pid: 2 }] }), NEXT, nav);
    expect(t).toHaveLength(1);
    expect(t[0].title).toBe('Αύριο 2 άτομα σε υπηρεσίες της Μονάδας');
    expect(aboveTask(withLog({ [DAY]: [up] }), NEXT, nav)).toEqual([]);
    expect(aboveTitle(1)).toBe('Αύριο 1 άτομο σε υπηρεσίες της Μονάδας');
  });
  it('the button goes to Υπηρεσίες on tomorrow', () => {
    const calls: unknown[][] = [];
    const [t] = aboveTask(withLog({ [NEXT]: [up] }), NEXT, { go: (...a: unknown[]) => calls.push(a) } as never);
    t.fn();
    expect(calls).toEqual([['guard', { guardDate: NEXT }]]);
  });
});

describe('cell «Υπηρεσίες» of «Ανταλλαγή»', () => {
  const BLOCK: BlockDef = { id: 'u1', kind: 'th', name: 'ΦΡΟΥΡΑ ΜΟΝΑΔΑΣ', armed: false, custom: true, posts: [1, 2].map((i) => ({ k: 'u1s' + i, label: 'Θ' + i, short: 'Θ' + i })) };
  const unit = (): AppState => { const s = emptyState(); return { ...s, people: people().slice(0, 1), settings: { ...s.settings, blocks: [BLOCK] }, guards: { [NEXT]: { u1s1: remapPid(0, 3), u1s2: remapPid(0, 4) } } }; };
  const org = (ext?: string): OrgFile => ({ self: { id: 'un-1', level: 'unit', name: 'Μονάδα' }, children: [{ id: 'c1', level: 'company', name: '1ος', ...(ext !== undefined && { answered: { at: '2026-12-16T08:00:00', place: 'folder' as const, ext } }) }, { id: 'c2', level: 'company', name: '2ος' }], remindDays: 1 });
  const sig = () => { const w = extWindow(DAY); return extSig(extRows(unit(), 0, 'Μονάδα', w.from, w.to)); };
  it('waiting: no answer yet or another mark', () => {
    expect(extCell(unit(), org(), 0, DAY)).toEqual({ main: '2 άτομα · περιμένουν την απάντηση' });
    expect(extCell(unit(), org('xxxx'), 0, DAY)).toEqual({ main: '2 άτομα · περιμένουν την απάντηση' });
  });
  it('sent: the mark of the answer equals the mark of the rows', () => {
    expect(extCell(unit(), org(sig()), 0, DAY)).toEqual({ main: '2 άτομα · στάλθηκαν' });
  });
  it('none: no man in a seat from today on', () => {
    expect(extCell(unit(), org(), 1, DAY)).toBeUndefined();
    expect(extCell(unit(), org(), 0, '2026-12-18')).toBeUndefined();
  });
});
