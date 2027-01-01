// biome-ignore-all format: dense test code, one line per check
// Saved views («προβολές») of the page «Αναλύσεις»: the reader, the name rules, the commands with their undo, the database.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { apply, type Command } from '../src/shared/commands';
import { Store } from '../src/main/db';
import { KV_ENTRIES, KV_KEYS } from '../src/main/shared/db/kv';
import { emptyState, type AppState } from '../src/core/model/state';
import { asksEveryOffice, readViews, viewCountProblem, viewDef, VIEWS_MAX, viewNameProblem, type SavedView } from '../src/core/tableview/savedView';
import { SAMPLE_VIEWS } from './support/sample-views';

const WASM = path.join(path.dirname(createRequire(import.meta.url).resolve('sql.js/dist/sql-wasm.js')), 'sql-wasm.wasm');
let n = 0;
const ctx = { today: '2026-12-22', newId: () => 'u' + ++n };
const DEF = SAMPLE_VIEWS[0].def;
const mk = (o: Partial<SavedView> = {}): SavedView => ({ id: 'v1', name: 'Δικός μου πίνακας', def: DEF, at: '2026-12-01', share: 'mine', ...o });
const run = (s = emptyState(), c: Command) => apply(s, c, ctx);
/** A table a newer version wrote, with a field this version does not know. */
const NEWER = { id: 'vn', name: 'Νεότερη', def: { v: 9, shape: 'κύβος' }, at: '2027-01-01', share: 'mine', extra: { a: [1] } };

describe('the reader', () => {
  it('drops junk, keeps what it cannot read with all its fields', () => {
    expect(readViews(null)).toEqual([]);
    expect(readViews({})).toEqual([]);
    expect(readViews([1, 'x', null, {}, { id: 'a' }, { name: 'b' }, { id: ' ', name: 'c' }])).toEqual([]);
    const [v] = readViews([NEWER]);
    expect(v).toEqual(NEWER);
    expect(viewDef(v)).toBeNull();
    expect(viewDef(mk())).toEqual(DEF);
  });
  it('cleans the optional fields', () => {
    const [v] = readViews([{ ...mk(), share: 'above', desk: 4, every: 'yes', from: { office: '' }, names: [1], at: 7 }]);
    expect(v).toEqual({ id: 'v1', name: 'Δικός μου πίνακας', def: DEF, at: '', share: 'mine' });
  });
  it('asksEveryOffice', () => {
    expect([asksEveryOffice({ every: false }), asksEveryOffice({ every: true }), asksEveryOffice({})]).toEqual([false, true, false]);
  });
});

describe('the name rules', () => {
  const list = [mk(), mk({ id: 'v2', name: 'Άλλου γραφείου', desk: 'd2' }), mk({ id: 'v3', name: 'Κοινή', desk: 'd2', share: 'desks' })];
  it('refuses empty, long and used names; no name is kept back for the app', () => {
    expect(viewNameProblem('  ', list, 'main')).toBe('Δώσε ένα όνομα στην προβολή');
    expect(viewNameProblem('α'.repeat(61), list, 'main')).toBe('Το όνομα είναι ως 60 γράμματα');
    expect(viewNameProblem('α'.repeat(60), list, 'main')).toBe('');
    expect(viewNameProblem(SAMPLE_VIEWS[0].name.toLowerCase(), list, 'main')).toBe('');
    expect(viewNameProblem('δικός μου πίνακας', list, 'main')).toBe('Υπάρχει ήδη προβολή με αυτό το όνομα');
    expect(viewNameProblem('Κοινή', list, 'main')).toBe('Υπάρχει ήδη προβολή με αυτό το όνομα');
    expect(viewNameProblem('Άλλου γραφείου', list, 'main')).toBe('');
    expect(viewNameProblem('Δικός μου πίνακας', list, 'main', 'v1')).toBe('');
  });
  it('at most 100 own views; the ones from above and of other desks do not count', () => {
    const many = Array.from({ length: VIEWS_MAX }, (_, i) => mk({ id: 'm' + i, name: 'π' + i }));
    expect(viewCountProblem(many, 'main')).toBe('Έχεις ήδη 100 προβολές: σβήσε μία πρώτα');
    expect(viewCountProblem(many, 'd2')).toBe('');
    expect(viewCountProblem(many.map((v) => ({ ...v, from: { office: 'u', name: 'U' } })), 'main')).toBe('');
    expect(() => run({ ...emptyState(), tableViews: many }, { t: 'saveView', view: mk({ id: 'new', name: 'Νέα' }) })).toThrow('100 προβολές');
  });
});

describe('the commands', () => {
  const s1 = () => run(emptyState(), { t: 'saveView', view: mk() }).state;
  it('save adds, save again writes over, sets the day; the text has the name', () => {
    const r = run(emptyState(), { t: 'saveView', view: mk() });
    expect(r.text).toBe('Αποθήκευση προβολής «Δικός μου πίνακας»');
    expect(r.state.tableViews).toEqual([{ ...mk(), at: '2026-12-22' }]);
    const again = run(r.state, { t: 'saveView', view: mk({ every: true }) }).state;
    expect(again.tableViews).toHaveLength(1);
    expect(again.tableViews![0].every).toBe(true);
    expect(run(again, { t: 'saveView', view: mk() }).state.tableViews![0]).not.toHaveProperty('every');
  });
  it('save refuses a table it cannot read and a view from above', () => {
    expect(() => run(emptyState(), { t: 'saveView', view: mk({ def: { v: 9 } }) })).toThrow('δεν διαβάζεται');
    expect(() => run(emptyState(), { t: 'saveView', view: mk({ from: { office: 'u', name: 'U' } }) })).toThrow('από το γραφείο πάνω');
  });
  it('a newer view survives the save, rename and delete of another one', () => {
    let s: AppState = { ...emptyState(), tableViews: readViews([NEWER]) };
    s = run(s, { t: 'saveView', view: mk() }).state;
    s = run(s, { t: 'renameView', id: 'v1', name: 'Νέο όνομα' }).state;
    s = run(s, { t: 'deleteView', id: 'v1' }).state;
    expect(s.tableViews).toEqual([NEWER]);
  });
  it('rename, sharing change, delete, copy', () => {
    const r = run(s1(), { t: 'renameView', id: 'v1', name: 'Β' });
    expect(r.text).toBe('Μετονομασία προβολής «Δικός μου πίνακας» σε «Β»');
    expect(run(r.state, { t: 'renameView', id: 'v1', name: 'Β', share: 'down' }).text).toBe('Αλλαγή κοινής χρήσης της προβολής «Β»');
    const d = run(r.state, { t: 'deleteView', id: 'v1' });
    expect([d.text, d.state.tableViews]).toEqual(['Διαγραφή προβολής «Β»', []]);
    const c = run({ ...emptyState(), tableViews: [mk({ share: 'down', from: { office: 'u', name: 'U' }, id: 'u:v1' })] }, { t: 'copyView', id: 'u:v1', name: 'Αντίγραφο', desk: 'd2' });
    expect(c.text).toBe('Αντιγραφή προβολής «Αντίγραφο»');
    const copy = c.state.tableViews![1];
    expect(copy).toMatchObject({ name: 'Αντίγραφο', share: 'mine', desk: 'd2', def: DEF, at: '2026-12-22' });
    expect(copy.from).toBeUndefined();
    expect(copy.id).not.toBe('u:v1');
  });
  it('rename and delete of a view from above are refused, of a missing one too', () => {
    const s = { ...emptyState(), tableViews: [mk({ from: { office: 'u', name: 'U' } })] };
    expect(() => run(s, { t: 'renameView', id: 'v1', name: 'Β' })).toThrow('από το γραφείο πάνω');
    expect(() => run(s, { t: 'deleteView', id: 'v1' })).toThrow('από το γραφείο πάνω');
    expect(() => run(emptyState(), { t: 'deleteView', id: 'x' })).toThrow('Δεν βρέθηκε η προβολή');
    expect(() => run(emptyState(), { t: 'copyView', id: 'x', name: 'Β' })).toThrow('Δεν βρέθηκε η προβολή');
  });
});

describe('the database', () => {
  it('the key is new and last; analyses and anaDefs stay', () => {
    expect(KV_KEYS.slice(-7)).toEqual(['tableViews', 'roomPlans', 'deskClash', 'paperLog', 'weaponPlans', 'wishes', 'apart']); // the keys added after it
    expect(KV_ENTRIES.tableViews).toBe('ids');
    expect(KV_KEYS).toContain('analyses');
    expect(KV_KEYS).toContain('anaDefs');
  });
  it('an old database opens; round trip; one undo for each command', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitv-'));
    let st = new Store(dir, WASM);
    await st.open();
    expect(st.state.tableViews ?? []).toEqual([]);
    const p1 = st.commit(run(st.state, { t: 'saveView', view: mk() }).state);
    const p2 = st.commit(run(st.state, { t: 'renameView', id: 'v1', name: 'Β' }).state);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    expect(st.state.tableViews!.map((v) => v.name)).toEqual(['Β']);
    const p3 = st.commit(run(st.state, { t: 'deleteView', id: 'v1' }).state);
    st.revert(p3);
    expect(st.state.tableViews!.map((v) => v.name)).toEqual(['Β']);
    st.revert(p2);
    expect(st.state.tableViews!.map((v) => v.name)).toEqual(['Δικός μου πίνακας']);
    st.revert(p1);
    expect(st.state.tableViews ?? []).toEqual([]);
    st.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('the commands stay small', () => {
  it('the view handler does not bring the column catalogue into the first chunk', async () => {
    const { build } = await import('esbuild');
    const r = await build({ entryPoints: [path.join(__dirname, '../src/core/commands/handlers/tableViews.ts')], bundle: true, write: false, metafile: true, platform: 'neutral', logLevel: 'silent' });
    expect(Object.keys(r.metafile.inputs).filter((f) => /catalogue/.test(f))).toEqual([]);
  });
});

describe('a comparison of soldiers stays in the office', () => {
  const MEN = { ...DEF, row: { by: 'person' }, turned: true, cmp: { by: 'person', ids: [1, 2] } };
  it('can be saved as mine, never shared', () => {
    const s = run(emptyState(), { t: 'saveView', view: mk({ def: MEN }) }).state;
    expect(s.tableViews).toHaveLength(1);
    expect(() => run(emptyState(), { t: 'saveView', view: mk({ def: MEN, share: 'down' }) })).toThrow('μένει στο γραφείο σου');
    expect(() => run(s, { t: 'renameView', id: 'v1', name: 'Β', share: 'desks' })).toThrow('μένει στο γραφείο σου');
  });
});
