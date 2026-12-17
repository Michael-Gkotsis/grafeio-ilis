// biome-ignore-all format: dense test code, like the other cell-map tests
// PG.1 (Michael 17/12, mockup C6, last paragraph): the ticks for MANY states in the old list mapping «Αντιστοίχιση…»
// (ΦΡΟΥΡΑ of another unit). Fake names only.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import { fakeState } from './fixtures';
import { listsFill } from '../src/main/tplLists';
import { modelOfBuffer } from '../src/main/bookModel';
import { listKey, listRows, MAX_STATES } from '../src/core/excel-in/cellMapLists';
import { detectSvc, matchSvc, planSvc, STATE_TARGETS, stateWho, svcTargets } from '../src/core/excel-in/unitLists';
import { listProfileFrom, svcView } from '../src/core/excel-in/listMap';
import { blockRows } from '../src/core/excel-in/listMultiRows';
import { MAX_BLOCK_STATES, MULTI_BLOCK, multiBlock, readMultiBlock, statesOfBlock } from '../src/core/excel-in/listMultiValue';
import { postsOf } from '../src/core/duty/posts';
import { profilesOf, sanitizeProfiles, type TplProfile } from '../src/core/model/tplStore';
import { fullName } from '../src/core/model/person';
import { rankTxt } from '../src/core/people/ranks';
import { upper } from '../src/core/lib/text';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';

const D = '2026-11-16';
const st = (pid: number, type: Status['type'], from = D, to = D): Status => ({ id: 's' + pid + type, pid, type, from, to } as Status);
// 5 nos, 9 ey, 3 ey + ea (in both), 2 nos: `s.people` order = id order
const world = (): AppState => ({ ...fakeState(40), statuses: [st(5, 'NOS', '2026-11-10', '2026-11-20'), st(9, 'EY', '2026-11-14', '2026-11-18'), st(3, 'EY', '2026-11-15', '2026-11-16'), st(3, 'EA', '2026-11-15', '2026-11-30'), st(2, 'NOS', '2026-11-16', '2026-11-16')] });
const prof = (lst: TplProfile['lst']): TplProfile => ({ v: 1, id: 'services-1', kind: 'services', fp: { sheets: [], regions: [] }, elements: [], words: {}, ignore: [], lst });
const who = (s: AppState, st: string) => stateWho(s, D, st).map((p) => p.id);
const nameOf = (s: AppState, id: number) => { const p = s.people.find((x) => x.id === id)!; return upper(fullName(p)); };

async function book(head = 'ΝΟΣΟΚΟΜΕΙΟ-ΕΥ'): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((t, j) => { ws.getCell(3, 1 + j).value = t; });
  ws.getCell('A4').value = 'ΘΑΛΑΜΟΦΥΛΑΚΕΣ'; ['1ο', '2ο', '3ο'].forEach((t, i) => { ws.getCell(4 + i, 2).value = t; });
  ws.getCell('A8').value = head; ['1ο', '2ο', '3ο', '4ο', '5ο'].forEach((t, i) => { ws.getCell(8 + i, 2).value = t; });
  ws.getCell('C16').value = 'Ο ΔΙΟΙΚΗΤΗΣ';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
const cells = async (buf: Buffer) => { const sh = (await modelOfBuffer(buf))[0]; return [7, 8, 9, 10, 11].map((r) => [2, 3].map((c) => String(sh.rows[r]?.[c] ?? '')).join('|')); };
async function blockKey(buf: Buffer, s: AppState, head: string) {
  const det = detectSvc((await modelOfBuffer(buf))[0])!; const ms = matchSvc(det, svcTargets(s, postsOf(s.settings)), null);
  return { det, ms, key: ms.find((m) => m.block.label.startsWith(head.slice(0, 5)))!.labelKey };
}

describe('the stored value', () => {
  it('ONE state is the plain value of today; two or more are `multi:…` with the flags', () => {
    expect(multiBlock(['st:NOS'], false, false)).toBe('st:NOS'); expect(multiBlock(['st:NOS'], true, true)).toBe('st:NOS');
    expect(multiBlock(['st:NOS', 'st:EY'], false, false)).toBe('multi:st:NOS+st:EY');
    expect(multiBlock(['st:EY', 'st:NOS'], true, true)).toBe('multi:st:EY+st:NOS~mix~tag');
    expect(readMultiBlock('multi:st:EY+st:NOS~mix~tag')).toEqual({ states: ['st:EY', 'st:NOS'], mix: true, tag: true });
    expect(statesOfBlock('st:NOS')).toEqual(['st:NOS']); expect(statesOfBlock('multi:st:NOS+st:EY')).toEqual(['st:NOS', 'st:EY']); expect(statesOfBlock('blk:1')).toEqual([]); expect(statesOfBlock('ignore')).toEqual([]);
  });
  it('a value that cannot be read is not a many-state block', () => {
    for (const bad of ['multi:', 'multi:st:NOS', 'multi:st:NOS+st:NOS', 'multi:st:NOS+blk:1', 'multi:st:NOS+st:EY~x', 'multi:st:NOS+st:EY~mix~mix', 'st:NOS+st:EY']) expect(readMultiBlock(bad), bad).toBeNull();
    expect(MAX_BLOCK_STATES).toBe(MAX_STATES);
    expect(multiBlock(STATE_TARGETS.slice(0, 7).map((t) => t.value), false, false) && readMultiBlock(multiBlock(STATE_TARGETS.slice(0, 7).map((t) => t.value), false, false))).toBeNull();
  });
  it('ONE state: the profile the save makes is the profile of today; two states are stored in `posts` as a string and survive the reader', () => {
    const one = listProfileFrom('services', { prev: null, sheet: 'Φ', posts: { 'ΝΟΣΟΚΟΜΕΙΟ#1': multiBlock(['st:NOS'], false, false) } });
    expect(one.lst).toEqual({ sheet: 'Φ', posts: { 'ΝΟΣΟΚΟΜΕΙΟ#1': 'st:NOS' } });
    const two = listProfileFrom('services', { prev: null, sheet: 'Φ', posts: { 'ΝΟΣ#1': multiBlock(['st:NOS', 'st:EY'], true, true) } });
    expect(profilesOf({ tplProfiles: [two] })[0].lst?.posts).toEqual({ 'ΝΟΣ#1': MULTI_BLOCK + 'st:NOS+st:EY~mix~tag' });
    expect(sanitizeProfiles([two])).toHaveLength(1);
  });
});

describe('who goes in, in which order', () => {
  it('ONE state: the people of `blockRows` are the people of `stateWho`, in the same order', () => {
    const s = world();
    for (const t of STATE_TARGETS) expect(blockRows(s, D, t.value).map((r) => r.p.id), t.value).toEqual(stateWho(s, D, t.value).map((p) => p.id));
  });
  it('two states: each man once, the 1st state first; a man of both stays in the first; mix = the order of the people list', () => {
    const s = world();
    const ids = (v: string) => blockRows(s, D, v).map((r) => r.p.id);
    expect(ids('multi:st:NOS+st:EY')).toEqual([...who(s, 'st:NOS'), ...who(s, 'st:EY')]);
    expect(blockRows(s, D, 'multi:st:EY+st:EA').map((r) => [r.p.id, r.src])).toEqual([...who(s, 'st:EY').map((id) => [id, 'st:EY']), ...who(s, 'st:EA').filter((id) => !who(s, 'st:EY').includes(id)).map((id) => [id, 'st:EA'])]);
    const order = new Map(s.people.map((p, i) => [p.id, i] as const));
    const mixed = ids('multi:st:NOS+st:EY~mix'); expect(mixed).toEqual([...mixed].sort((a, b) => order.get(a)! - order.get(b)!)); expect(new Set(mixed)).toEqual(new Set([2, 5, 3, 9]));
  });
  it('it is the SAME list the new «Χάρτης…» gives', () => {
    const s = world();
    expect(blockRows(s, D, 'multi:st:NOS+st:EY~mix').map((r) => r.p.id)).toEqual(listRows(s, D, listKey({ state: 'st:NOS', more: ['st:EY'], mix: true })).map((r) => r.p.id));
  });
  it('the code of each man is the code of his own status', () => {
    const rows = blockRows(world(), D, 'multi:st:NOS+st:EY~tag');
    expect(rows.map((r) => r.code)).toEqual(['ΝΟΣ', 'ΝΟΣ', 'Ε.Υ', 'Ε.Υ']);
    expect(rows).toHaveLength(who(world(), 'st:NOS').length + who(world(), 'st:EY').length);
  });
});

describe('the paper: the export of the old list mapping', () => {
  it('ONE state: `st:NOS` writes the men of the hospital in order (as before PG.1)', async () => {
    const s = world(); const buf = await book(); const { key } = await blockKey(buf, s, 'ΝΟΣΟΚ');
    const out = await listsFill(buf, s, D, { kind: 'services', profile: prof({ sheet: 'Φ', posts: { [key]: 'st:NOS' }, cols: { rank: 2, name: 3 } }) });
    const rows = await cells(out!.data);
    expect(rows.slice(0, 2).map((r) => r.split('|')[1])).toEqual(who(s, 'st:NOS').map((id) => nameOf(s, id))); expect(rows.slice(2).every((r) => r === '|')).toBe(true);
  });
  it('two states: each man once, in the order of the ticks, with the tag when asked', async () => {
    const s = world(); const buf = await book(); const { key } = await blockKey(buf, s, 'ΝΟΣΟΚ');
    const go = async (v: string) => cells((await listsFill(buf, s, D, { kind: 'services', profile: prof({ sheet: 'Φ', posts: { [key]: v }, cols: { rank: 2, name: 3 } }) }))!.data);
    const plain = await go('multi:st:NOS+st:EY');
    expect(plain.slice(0, 4).map((r) => r.split('|')[1])).toEqual([...who(s, 'st:NOS'), ...who(s, 'st:EY')].map((id) => nameOf(s, id))); expect(plain[4]).toBe('|');
    expect(plain.slice(0, 4).map((r) => r.split('|')[0])).toEqual([...who(s, 'st:NOS'), ...who(s, 'st:EY')].map((id) => upper(rankTxt(s.people.find((p) => p.id === id)!))));
    const swapped = await go('multi:st:EY+st:NOS');
    expect(swapped.slice(0, 4).map((r) => r.split('|')[1])).toEqual([...who(s, 'st:EY'), ...who(s, 'st:NOS')].map((id) => nameOf(s, id)));
    const tagged = await go('multi:st:NOS+st:EY~tag');
    expect(tagged.slice(0, 4).map((r) => r.split('|')[1])).toEqual([...who(s, 'st:NOS').map((id) => [id, 'ΝΟΣ']), ...who(s, 'st:EY').map((id) => [id, 'Ε.Υ'])].map(([id, c]) => nameOf(s, id as number) + ' (' + c + ')'));
  });
  it('the trial and the export are the same function: `listTry` shows the same names', async () => {
    const s = world(); const buf = await book(); const { key } = await blockKey(buf, s, 'ΝΟΣΟΚ');
    const r = await listsFill(buf, s, D, { kind: 'services', dryRun: true, profile: prof({ sheet: 'Φ', posts: { [key]: 'multi:st:NOS+st:EY' }, cols: { rank: 2, name: 3 } }) });
    expect(r!.report.placed).toBe(4); expect(r!.report.lines.map((l) => l.text).join(' ')).toContain(fullName(s.people.find((p) => p.id === 9)!));
  });
  it('more men than lines: the ones who do not fit are named, nothing is added to the file', async () => {
    const s = { ...world(), statuses: [...world().statuses, ...[10, 11, 12].map((id) => st(id, 'EY'))] }; const buf = await book(); const { key } = await blockKey(buf, s, 'ΝΟΣΟΚ');
    const r = await listsFill(buf, s, D, { kind: 'services', dryRun: true, profile: prof({ sheet: 'Φ', posts: { [key]: 'multi:st:NOS+st:EY' }, cols: { rank: 2, name: 3 } }) });
    const all = new Set([...who(s, 'st:NOS'), ...who(s, 'st:EY')]).size; expect(all).toBe(7); expect(r!.report.placed + r!.report.unplaced.length).toBe(all); expect(r!.report.unplaced.length).toBeGreaterThan(0); expect(r!.warnings.some((w) => /δεν υπάρχει γραμμή/.test(w))).toBe(true);
  });
});

describe('an older version', () => {
  it('reads `multi:…` as the choice of the user, but writes nothing in that block (it knows neither a state nor a service of that name)', async () => {
    const s = world(); const buf = await book(); const { det, key } = await blockKey(buf, s, 'ΝΟΣΟΚ');
    const targets = svcTargets(s, postsOf(s.settings)); const value = 'multi:st:NOS+st:EY';
    const ms = matchSvc(det, targets, { sheet: 'Φ', posts: { [key]: value } });
    const m = ms.find((x) => x.labelKey === key)!; expect(m.value).toBe(value); expect(m.sure).toBe('mine');
    expect(STATE_TARGETS.some((t) => t.value === value)).toBe(false); expect(targets.some((t) => t.value === value)).toBe(false);
    // planSvc without `multiWho` is the code of the older version for this value: the block is left as it is
    const sh = (await modelOfBuffer(buf))[0];
    const plan = planSvc(sh, det, ms, targets, s, D, postsOf(s.settings), {}, undefined, undefined, false);
    expect(plan.writes.filter((w) => w.r >= 7 && w.r <= 11)).toEqual([]); expect(plan.cleared).toBe(0); expect(plan.placed.some((x) => x.post === value)).toBe(false);
  });
});

describe('the heading «Α-Β» or «Α/Β»', () => {
  it('a block «ΝΟΣΟΚΟΜΕΙΟ-ΕΥ» is proposed as two states (a proposal: never written until the user says «Σωστό»)', async () => {
    const s = world(); const buf = await book(); const { det, key } = await blockKey(buf, s, 'ΝΟΣΟΚ');
    const view = svcView(det, svcTargets(s, postsOf(s.settings)), null).blocks.find((b) => b.labelKey === key)!;
    expect(view.value).toBe('multi:st:NOS+st:EY'); expect(view.sure).toBe('suggest'); expect(view.suggestLabel).toBe('Νοσοκομείο + Ε.Υ');
    const out = await listsFill(buf, s, D, { kind: 'services', profile: prof({ sheet: 'Φ', cols: { rank: 2, name: 3 } }) });
    expect((await cells(out!.data)).every((r) => r === '|')).toBe(true);
  });
  it('«ΕΥ/ΕΑ» too; one state, or a word that is not a state, keeps the proposal of today', async () => {
    const s = world();
    const val = async (head: string) => { const buf = await book(head); const det = detectSvc((await modelOfBuffer(buf))[0])!; return svcView(det, svcTargets(s, postsOf(s.settings)), null).blocks.map((b) => b.value).filter((v) => v.startsWith('st:') || v.startsWith('multi:')); };
    expect(await val('ΕΥ/ΕΑ')).toEqual(['multi:st:EY+st:EA']);
    expect(await val('ΝΟΣΟΚΟΜΕΙΟ')).toEqual(['st:NOS']);
  });
});
