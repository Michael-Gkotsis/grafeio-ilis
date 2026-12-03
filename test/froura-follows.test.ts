// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// ΦΡΟΥΡΑ (έντυπο της εφαρμογής): ακολουθεί τις υπηρεσίες. Μετονομασμένη βασική υπηρεσία = τίτλος πίνακα· λιγότερα νούμερα = φεύγουν οι κενές γραμμές.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fillFroura } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { blocksOf, withBlocks, type AppState, type BlockDef } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const D = '2026-10-12';
const mk = (phase: string): AppState => { const s = fakeState(60); return { ...s, settings: { ...s.settings, phase } }; };
const setBlocks = (s: AppState, phase: string, f: (b: BlockDef[]) => BlockDef[]): AppState => ({ ...s, settings: withBlocks(s.settings, phase, f(blocksOf(s.settings, phase))) });
const rename = (s: AppState, phase: string, id: string, name: string) => setBlocks(s, phase, bs => bs.map(b => (b.id === id ? { ...b, name } : b)));
// μαγειρεία με λιγότερες θέσεις (τις πρώτες n)
const fewer = (s: AppState, phase: string, id: string, n: number) => setBlocks(s, phase, bs => bs.map(b => (b.id === id ? { ...b, posts: b.posts.slice(0, n) } : b)));
async function out(s: AppState, tpl: string, phase: string) {
  const r = await fillFroura(T(tpl), s, D, phase);
  const wb = await Workbook.open(r.data); const ws = await wb.sheet(0);
  return { d: ws.dump(), data: r.data };
}
const rowOf = (cells: Record<string, string>, re: RegExp) => { const k = Object.keys(cells).find(x => re.test(cells[x])); return k ? Number(k.replace(/^[A-Z]+/, '')) : 0; };

describe('ΦΡΟΥΡΑ ακολουθεί τις υπηρεσίες', () => {
  it('ΣΒΕΝ: μετονομασία μαγειρείων και α΄ θαλαμοφυλάκων γράφεται στον τίτλο, με κεφαλαία', async () => {
    const s = mk('sven'); const a = await out(s, 'froura.xlsx', 'sven');
    const b = await out(rename(rename(s, 'sven', 'mg', 'Κουζίνα ΛΟΧΟΥ'), 'sven', 'th', 'Φύλακες θαλάμων'), 'froura.xlsx', 'sven');
    expect(a.d.cells.F26.trim()).toBe('ΜΑΓΕΙΡΕΙΑ'); expect(b.d.cells.F26).toBe('ΚΟΥΖΙΝΑ ΛΟΧΟΥ');
    expect(a.d.cells.C12).toBe('ΘΑΛΑΜΟΦΥΛΑΚΕΣ'); expect(b.d.cells.C12).toBe('ΦΥΛΑΚΕΣ ΘΑΛΑΜΩΝ');
    expect(b.d.cells.J12).toBe('ΘΑΛΑΜΟΦΥΛΑΚΕΣ');   // ο β΄ πίνακας δεν μετονομάστηκε
  });
  it('ΣΠΕΝ: μετονομασία οπλοφυλάκων και σκοπών', async () => {
    const s = mk('spen');
    const b = await out(rename(rename(s, 'spen', 'op', 'Πύλη'), 'spen', 'sk', 'Πύργοι'), 'froura-spen.xlsx', 'spen');
    expect(b.d.cells.J12).toBe('ΠΥΛΗ'); expect(b.d.cells.J26).toBe('ΠΥΡΓΟΙ'); expect(b.d.cells.C12).toBe('ΘΑΛΑΜΟΦΥΛΑΚΕΣ');
  });
  it('τίποτα δεν αλλάζει: ίδιο αρχείο (ίδια κελιά, συγχωνεύσεις, περιοχή εκτύπωσης)', async () => {
    for (const [tpl, ph] of [['froura.xlsx', 'sven'], ['froura-spen.xlsx', 'spen']] as const) {
      const s = mk(ph); const a = await out(s, tpl, ph);
      const b = await out(rename(s, ph, 'th', blocksOf(s.settings, ph).find(x => x.id === 'th')!.name), tpl, ph);
      expect(b.data.equals(a.data)).toBe(true);
    }
  });
  it('ΣΒΕΝ: λιγότερα μαγειρεία: φεύγουν οι κενές γραμμές και ό,τι είναι από κάτω ανεβαίνει', async () => {
    const s = mk('sven'); const a = await out(s, 'froura.xlsx', 'sven'); const b = await out(fewer(s, 'sven', 'mg', 3), 'froura.xlsx', 'sven');
    expect(rowOf(b.d.cells, /^ΤΙΜΩΡΗΜΕΝΟΙ$/)).toBe(rowOf(a.d.cells, /^ΤΙΜΩΡΗΜΕΝΟΙ$/) - 2);
    expect(b.d.cells.E29).toBe('3ο'); expect(b.d.cells.E30).toBeUndefined(); expect(b.d.cells.E31).toBeUndefined();
    expect(b.d.merges).toContain('F29:H29'); expect(b.d.merges).not.toContain('F30:H30'); expect(b.d.merges).not.toContain('F31:H31');
    expect(b.d.print).toBe(a.d.print);
    for (const ref of ['C12', 'D13', 'K24', 'F27']) expect(b.d.cells[ref]).toBe(a.d.cells[ref]);
    // το αρχείο ανοίγει ξανά
    const ws = await (await Workbook.open(b.data)).sheet(0); expect(ws.merges().length).toBe(b.d.merges.length);
  });
  it('ΣΠΕΝ: λιγότεροι θαλαμοφύλακες ΚΑΙ οπλοφύλακες (δίπλα δίπλα): φεύγουν οι τρεις γραμμές του 4ου', async () => {
    const s = fewer(fewer(mk('spen'), 'spen', 'th', 3), 'spen', 'op', 3);
    const a = await out(mk('spen'), 'froura-spen.xlsx', 'spen'); const b = await out(s, 'froura-spen.xlsx', 'spen');
    expect(rowOf(b.d.cells, /^ΜΑΓΕΙΡΕΙΑ$/)).toBe(rowOf(a.d.cells, /^ΜΑΓΕΙΡΕΙΑ$/) - 3);
    expect(b.d.cells.B19).toBe('3ο'); expect(b.d.cells.B22).toBeUndefined();
    expect(b.d.merges).not.toContain('B22:B24'); expect(b.d.merges).toContain('B19:B21');
  });
  it('ΣΠΕΝ: λιγότεροι θαλαμοφύλακες μόνο: οι γραμμές μένουν (ο οπλοφύλακας δίπλα τις χρειάζεται)', async () => {
    const a = await out(mk('spen'), 'froura-spen.xlsx', 'spen'); const b = await out(fewer(mk('spen'), 'spen', 'th', 3), 'froura-spen.xlsx', 'spen');
    expect(rowOf(b.d.cells, /^ΜΑΓΕΙΡΕΙΑ$/)).toBe(rowOf(a.d.cells, /^ΜΑΓΕΙΡΕΙΑ$/));
  });
  it('περισσότερα νούμερα από το template: όπως πάντα (ο πίνακας μεγαλώνει)', async () => {
    const more = setBlocks(mk('sven'), 'sven', bs => bs.map(b => (b.id === 'mg' ? { ...b, posts: [...b.posts, { ...b.posts[0], k: 'mg6', label: 'Μαγειρεία 6ος', short: '6ος', code: 'Μ6' }] } : b)));
    const a = await out(mk('sven'), 'froura.xlsx', 'sven'); const b = await out(more, 'froura.xlsx', 'sven');
    expect(b.d.cells.E32).toBe('6ο'); expect(rowOf(b.d.cells, /^ΤΙΜΩΡΗΜΕΝΟΙ$/)).toBe(rowOf(a.d.cells, /^ΤΙΜΩΡΗΜΕΝΟΙ$/) + 1);
  });
});
