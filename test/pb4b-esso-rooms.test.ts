// biome-ignore-all format: dense test code, one line per check
// PB.4b (mockups A23, A24): the fast table of «Νέα ΕΣΣΟ…» and the rooms of the new men, as pure rules.
import { describe, expect, it } from 'vitest';
import { FAST_COLS, MAX_FAST, cleanRows, emptyFast, fastText, pasteRows, setCell, toImportRows, withTail, type FastRow } from '../src/core/esso/fastRows';
import { applyRooms, cleanBeds, menOf, readBeds, roomLines, roomOfMan, roomsCheckText, spreadRooms, spreadText, withoutRoom, type NewMan } from '../src/core/esso/roomPlan';
import { freshState } from '../src/core/esso/esso';
import { essoSteps, stepNo } from '../src/renderer/pages/settings/model/essoView';
import { fakeState } from './fixtures';

const st = (n: number, names?: string[]) => ({ rooms: { n, per: 4, ...(names ? { names } : {}) } });
const man = (k: number, room: number | null = null): NewMan => ({ k, name: 'Α' + k, room });
const row = (o: Partial<FastRow>): FastRow => ({ ...emptyFast(), ...o });

describe('the fast table', () => {
  it('always has one empty row at the end: typing in it adds a new one', () => {
    let t = withTail([]);
    expect(t).toHaveLength(1);
    t = setCell(t, 0, 'last', 'ΠΑΠΑΣ');
    expect(t).toHaveLength(2);
    expect(t[1]).toEqual(emptyFast());
    expect(setCell(t, 0, 'first', 'ΝΙΚΟΣ')).toHaveLength(2);
  });
  it('stops at 300 rows', () => {
    let t: FastRow[] = Array.from({ length: MAX_FAST }, () => row({ last: 'Χ' }));
    expect(withTail(t)).toHaveLength(MAX_FAST);
    t = pasteRows([emptyFast()], 0, 0, Array.from({ length: 400 }, (_, i) => '1\tΕΠ' + i).join('\n'))!;
    expect(t).toHaveLength(MAX_FAST);
  });
  it('paste of tab rows from Excel fills from the cell the user is in and adds rows', () => {
    const t = pasteRows([emptyFast()], 0, 1, 'ΠΑΠΑΣ\tΝΙΚΟΣ\tΓΙΩΡΓΟΣ\nΔΕΛΗΣ\tΠΕΤΡΟΣ\tΚΩΣΤΑΣ\tΠΖ\t3\nΙΩΑΝΝΟΥ\tΜΑΝΟΣ\n')!;
    expect(t.map((r) => [r.asm, r.last, r.first, r.father, r.spec, r.room])).toEqual([
      ['', 'ΠΑΠΑΣ', 'ΝΙΚΟΣ', 'ΓΙΩΡΓΟΣ', '', ''],
      ['', 'ΔΕΛΗΣ', 'ΠΕΤΡΟΣ', 'ΚΩΣΤΑΣ', 'ΠΖ', '3'],
      ['', 'ΙΩΑΝΝΟΥ', 'ΜΑΝΟΣ', '', '', ''],
      ['', '', '', '', '', ''],
    ]);
  });
  it('a pasted line of headings is dropped; one plain cell is left to the browser; cells beyond the last column are cut', () => {
    expect(pasteRows([emptyFast()], 0, 0, 'ΑΣΜ\tΕΠΩΝΥΜΟ\tΟΝΟΜΑ\n123456789\tΑ\tΒ')![0]).toMatchObject({ asm: '123456789', last: 'Α', first: 'Β' });
    expect(pasteRows([emptyFast()], 0, 0, 'ΠΑΠΑΣ')).toBeNull();
    const t = pasteRows([emptyFast()], 0, 5, 'Θ\tΤΗΛ\tΠΕΡΙΤΤΟ\tΚΙ ΑΛΛΟ')!;
    expect([t[0].room, t[0].phone]).toEqual(['Θ', 'ΤΗΛ']);
    expect(FAST_COLS).toHaveLength(7);
  });
  it('a row with no ΕΠΩΝΥΜΟ is ignored; the rows are import rows with capitals, digits and a room number', () => {
    const rows = toImportRows([row({ last: ' παπάς ', first: 'Νίκος', asm: '123 456 789', room: 'Θ4', phone: '69 12', spec: 'πζ' }), row({ first: 'ΧΩΡΙΣ' }), emptyFast()], { s: 'Β', y: 2027 });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ last: 'ΠΑΠΑΣ', first: 'ΝΙΚΟΣ', asm: '123456789', room: 4, phone: '6912', spec: 'ΠΖ', rank: 'ΣΤΡ', si: 'Ι1', essos: '2027 Β΄' });
  });
  it('the sentence counts men with no room and no ΑΣΜ, like the Excel path', () => {
    const rows = toImportRows([row({ last: 'Α', first: 'Β', asm: '1', room: '2' }), row({ last: 'Γ', first: 'Δ' })], { s: 'Β', y: 2027 });
    expect(fastText(rows, true)).toBe('2 στρατιώτες. 1 χωρίς θάλαμο, 1 χωρίς ΑΣΜ. Μπαίνουν κανονικά· τους δίνεις θάλαμο στο βήμα «Θάλαμοι».');
    expect(fastText(rows, false)).toBe('2 στρατιώτες. 1 χωρίς ΑΣΜ. Μπαίνουν κανονικά.');
    expect(fastText([], true)).toContain('Γράψε ή επικόλλησε');
  });
  it('main checks the rows it gets: junk goes, texts are cut, the room is a whole number, at most 300', () => {
    const raw = [{ last: 'x'.repeat(500), first: 'Α', room: 3.5, asm: '12 3', rank: 'ΥΠΑΞ', si: 'Ι4' }, null, 'text', { first: 'ΧΩΡΙΣ' }, { last: 'Β', first: 7, room: 200 }, ...Array.from({ length: 400 }, () => ({ last: 'Γ' }))];
    const rows = cleanRows(raw, '2027 Β΄');
    expect(rows).toHaveLength(300);
    expect(rows[0]).toMatchObject({ room: null, asm: '123', rank: 'ΣΤΡ', si: 'Ι1', essos: '2027 Β΄' });
    expect(rows[0].last).toHaveLength(60);
    expect(rows[1]).toMatchObject({ last: 'Β', first: '', room: null });
    expect(cleanRows('no', 'x')).toEqual([]);
    expect(cleanRows({ length: 2 }, 'x')).toEqual([]);
  });
});

describe('bed limits', () => {
  it('are read by a reader that never throws: rooms 1..99, whole limits 1..999', () => {
    expect(readBeds({ 1: 10, '2': 0, '3': -1, '4': 2.5, '5': '7', '100': 5, x: 3, '6': 1000, '7': 999 })).toEqual({ '1': 10, '7': 999 });
    for (const bad of [null, undefined, 'x', 5, [1, 2], () => 1]) expect(readBeds(bad)).toEqual({});
    expect(cleanBeds({ 1: 5, 9: 5 }, 8)).toEqual({ '1': 5 });
  });
  it('go into the settings of the fresh state; missing keeps them, {} removes them, and nothing else changes', () => {
    const s = fakeState(3);
    s.settings = { ...s.settings, roomBeds: { '1': 4 } };
    const keep = freshState(s, { s: 'Β', y: 2027 }, '2027-01-04', 'C:\\n');
    expect(keep.settings.roomBeds).toEqual({ '1': 4 });
    expect(freshState(s, { s: 'Β', y: 2027 }, '2027-01-04', 'C:\\n', undefined, undefined, { '2': 6 }).settings.roomBeds).toEqual({ '2': 6 });
    expect(freshState(s, { s: 'Β', y: 2027 }, '2027-01-04', 'C:\\n', undefined, undefined, {}).settings).not.toHaveProperty('roomBeds');
  });
});

describe('the rooms of the new men', () => {
  it('counts new and staying men and the free beds of each room, with the names the unit gave', () => {
    const lines = roomLines(st(3, ['ΑΛΦΑ']), [man(0, 1), man(1, 1), man(2, 2), man(3, null), man(4, 9)], {}, [1, 3, null], { '1': 4, '3': 1 });
    expect(lines.map((l) => [l.label, l.news, l.stays, l.beds, l.free])).toEqual([['ΑΛΦΑ', 2, 1, 4, 1], ['Θ2', 1, 0, null, null], ['Θ3', 0, 1, 1, 0]]);
  });
  it('a room that does not exist counts as no room; a choice wins over the room of the file', () => {
    expect(roomOfMan(man(0, 9), {}, 3)).toBeNull();
    expect(roomOfMan(man(0, 2), { 0: 3 }, 3)).toBe(3);
    expect(withoutRoom([man(0, 9), man(1, 1), man(2)], {}, 3).map((m) => m.k)).toEqual([0, 2]);
  });
  it('«Μοίρασε»: fills the free beds in room order, then the rooms with no limit evenly', () => {
    const men = [0, 1, 2, 3, 4, 5, 6].map((k) => man(k));
    const lines = roomLines(st(3), [man(7, 1)], {}, [1], { '1': 3 });
    const s = spreadRooms(lines, men);
    expect(s.picks).toEqual({ 0: 1, 1: 2, 2: 3, 3: 2, 4: 3, 5: 2, 6: 3 });
    expect(s.left).toBe(0);
    expect(spreadText(s, 7)).toBe('Μπήκαν 7 στρατιώτες σε θάλαμο.');
  });
  it('when no room has a free place the men stay with no room, and the sentence says so', () => {
    const lines = roomLines(st(2), [man(5, 1), man(6, 2)], {}, [], { '1': 1, '2': 1 });
    const s = spreadRooms(lines, [man(0), man(1)]);
    expect(s).toEqual({ picks: {}, left: 2 });
    expect(spreadText(s, 2)).toContain('Έμειναν 2 χωρίς θάλαμο: δεν έχει ελεύθερο κρεβάτι');
    expect(spreadRooms(roomLines(st(2), [], {}, [], { '1': 1 }), [man(0), man(1), man(2)])).toMatchObject({ picks: { 0: 1, 1: 2, 2: 2 }, left: 0 });
  });
  it('words of the check row', () => {
    expect(roomsCheckText(0)).toBe('Όλοι έχουν θάλαμο');
    expect(roomsCheckText(4)).toBe('4 χωρίς θάλαμο');
  });
  it('applyRooms puts the chosen rooms on the rows before the import and leaves the others the same objects', () => {
    const rows = toImportRows([row({ last: 'Α' }), row({ last: 'Β', room: '2' }), row({ last: 'Γ' })], { s: 'Β', y: 2027 });
    const out = applyRooms(rows, { 0: 5, '2': 3, 7: 1, 1: 'x', '-1': 2 });
    expect(out.map((r) => r.room)).toEqual([5, 2, 3]);
    expect(out[1]).toBe(rows[1]);
    expect(applyRooms(rows, null)).toEqual(rows);
    expect(applyRooms(rows, [1, 2]).map((r) => r.room)).toEqual([null, 2, null]);
    expect(applyRooms(rows, { 0: 1.5, 2: 100 }).map((r) => r.room)).toEqual([null, 2, null]);
  });
  it('menOf lists the men in strength of the rows with their index, never the «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» rows', () => {
    expect(menOf([{ last: 'Α', first: 'Β', room: 1 }, { last: 'Γ', first: 'Δ', room: null, active: false }, { last: 'Ε', first: 'Ζ', room: 2, outRow: true }, { last: 'Η', first: 'Θ', room: 3 }])).toEqual([
      { k: 0, name: 'Α Β', room: 1 },
      { k: 3, name: 'Η Θ', room: 3 },
    ]);
  });
});

describe('the steps', () => {
  it('a unit with rooms has «Θάλαμοι» after «Ποιοι μένουν;»; a unit with none keeps the five steps', () => {
    expect(essoSteps(true).map((s) => s.label)).toEqual(['ΕΣΣΟ', 'Στρατιώτες', 'Ποιοι μένουν;', 'Θάλαμοι', 'Αρχείο τωρινής', 'Έλεγχος']);
    expect(essoSteps(false)).toHaveLength(5);
    expect(stepNo(essoSteps(true), 'archive')).toBe(5);
    expect(stepNo(essoSteps(false), 'rooms')).toBe(0);
  });
});
