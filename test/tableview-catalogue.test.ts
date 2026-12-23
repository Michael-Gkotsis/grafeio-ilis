// «Αναλύσεις»: the list of columns. Every column says what it is, the families follow the settings, and «Όλη η
// Μονάδα» treats a column of one office only.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { beforeAll, describe, expect, it } from 'vitest';
import { catalogueOf, colById, colTexts, type TableDef } from '../src/core/tableview';
import { runTableJob, runWhoJob } from '../src/main/shared/db/tableRun';
import { Store } from '../src/main/db';
import type { AppState } from '../src/shared/domain';
import { WHEN, world } from './support/tableview-world';

/** The columns of the page before the list grew: an id or a name must not change. */
const OLD: [string, string][] = [
  ['str.total', 'Δύναμη'],
  ['str.present', 'Παρόντες'],
  ['str.kol', 'Κωλυόμενοι'],
  ['str.away', 'Απόντες'],
  ['str.free', 'Ελεύθεροι'],
  ['duty.men', 'Σε υπηρεσία'],
  ['duty.empty', 'Κενές θέσεις'],
  ['cat.abs', 'Σε άδεια'],
  ['look.out', 'Φεύγουν'],
  ['look.back', 'Γυρίζουν'],
  ['look.away', 'Θα λείπουν'],
  ['look.disch', 'Απολύονται'],
  ['st.APS', 'Αποσπασμένοι'],
  ['str.attached', 'Ήρθαν από άλλη μονάδα'],
  ['hk.total', 'ΗΚΑΙ: Δύναμη (με στελέχη)'],
  ['hk.kol', 'ΗΚΑΙ: Κωλυόμενοι (με στελέχη)'],
  ['hk.apo', 'ΗΚΑΙ: Απόντες (με στελέχη)'],
  ['hk.avail', 'ΗΚΑΙ: Διαθέσιμοι (με στελέχη)'],
  ['miss.room', 'Χωρίς θάλαμο'],
  ['miss.weapon', 'Χωρίς αριθμό όπλου'],
  ['miss.asm', 'Χωρίς ΑΣΜ'],
  ['miss.phone', 'Χωρίς τηλέφωνο'],
  ['miss.iban', 'Χωρίς IBAN'],
  ['pd.duty', 'Υπηρεσίες'],
  ['pd.hol', 'ΣΚ και αργίες'],
  ['pd.diff', 'Διαφορά από τον μέσο όρο'],
  ['pd.can', 'Μέρες που μπορούσε'],
  ['dt.last', 'Μέρες από την τελευταία'],
  ['pd.men', 'Στρατιώτες'],
  ['pd.per', 'Υπηρεσίες ανά άτομο'],
  ['pd.away', 'Μέρες απουσίας'],
  ['pd.leave', 'Μέρες άδειας'],
  ['pd.med', 'Μέρες ιατρικού'],
  ['pd.pun', 'Ποινές'],
  ['lv.kan', 'Υπόλοιπο κανονικής'],
  ['dt.disch', 'Μέρες ως την απόλυση'],
  ['f.rank', 'Βαθμός'],
  ['f.esso', 'ΕΣΣΟ'],
  ['f.room', 'Θάλαμος'],
  ['f.platoon', 'Ουλαμός'],
  ['f.si', 'Σ.Ι.'],
  ['f.spec', 'Ο/Σ'],
  ['f.eid', 'Ειδικότητα'],
  ['f.post', 'Πόστο'],
  ['f.role', 'Ρόλος'],
];

let s: AppState;
beforeAll(() => {
  s = world();
});

const withSettings = (more: Partial<AppState['settings']>): AppState => ({
  ...s,
  settings: { ...s.settings, ...more },
});
const ids = (st: AppState): string[] => catalogueOf(st).map((c) => c.id);

describe('the columns', () => {
  it('have their own id and say what they are', () => {
    const cols = catalogueOf(s);
    expect(new Set(cols.map((c) => c.id)).size).toBe(cols.length);
    for (const c of cols) {
      expect([c.id, !!c.name && !!c.means && !!c.how && !!c.section && !!c.page]).toEqual([c.id, true]);
      for (const t of [c.name, c.means, c.how, c.not, c.family?.label])
        expect([c.id, !!t && t.endsWith('.') && !t.endsWith('Σ.Ι.')]).toEqual([c.id, false]);
    }
    expect(JSON.stringify(colTexts(s))).not.toContain('{ΗΚΑΙ}');
  });
  it('keep the id and the name of the first columns', () => {
    for (const [id, name] of OLD) expect([id, colById(s, id)?.name]).toEqual([id, name]);
  });
  it('make the same list for the same settings and fields, a new list for new ones', () => {
    expect(catalogueOf(s)).toBe(catalogueOf(s));
    expect(catalogueOf({ ...s, statuses: [] } as AppState)).toBe(catalogueOf(s));
    expect(catalogueOf({ ...s, ownFields: [] })).not.toBe(catalogueOf(s));
    expect(catalogueOf(withSettings({}))).not.toBe(catalogueOf(s));
  });
});

describe('the families follow the settings', () => {
  it('a new leave kind gives its columns', () => {
    const lists = { ...s.settings.lists, leaveKinds: { add: [{ name: 'Άδεια δοκιμής' }] } };
    const added = ids(withSettings({ lists })).filter((id) => !ids(s).includes(id));
    expect(added.filter((id) => id.startsWith('pk:')).length).toBe(1);
    expect(added.filter((id) => id.startsWith('lk:')).length).toBe(1);
  });
  it('an own field of the soldiers gives a column of one office only', () => {
    const st = {
      ...s,
      ownFields: [{ id: 'f1', desk: 'main', name: 'Μέγεθος μπότας', kind: 'text', who: 'p', vals: {} }],
    };
    const c = colById(st as AppState, 'of:f1');
    expect([c?.name, c?.local]).toEqual(['Μέγεθος μπότας', true]);
  });
  it('a service of the unit is local, the report columns are not', () => {
    const svc = catalogueOf(s).filter((c) => c.id.startsWith('duty.b:'));
    expect(svc.length).toBeGreaterThan(0);
    expect(svc.every((c) => c.local)).toBe(true);
    expect(colById(s, 'hk.total')?.local).toBeUndefined();
  });
  it('every ΗΚΑΙ number that counts cadre says so; the part with no cadre does not', () => {
    const hk = catalogueOf(s).filter((c) => c.id.startsWith('hk.'));
    const withCadre = (id: string) => /^hk\.(total|kol|apo|avail|k:|a:)/.test(id);
    expect(hk.filter((c) => withCadre(c.id)).every((c) => c.name.endsWith(' (με στελέχη)'))).toBe(true);
    expect(colById(s, 'hk.soldiers')?.name).toBe('ΗΚΑΙ: Στρατιώτες');
  });
});

describe('«Όλη η Μονάδα»', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tvcat-'));
  const env = {
    dir,
    wasm: path.resolve('node_modules/sql.js/dist/sql-wasm.wasm'),
    children: [
      { id: 'a', level: 'company' as const, name: 'Λόχος Α' },
      { id: 'b', level: 'company' as const, name: 'Λόχος Β' },
    ],
  };
  const extra = 'Άδεια δοκιμής';
  let own: AppState;
  beforeAll(async () => {
    own = withSettings({ lists: { ...s.settings.lists, leaveKinds: { add: [{ name: extra }] } } });
    for (const [id, st] of [
      ['a', own],
      ['b', s],
    ] as const) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ilh-tvcat-make-'));
      const store = new Store(tmp, env.wasm);
      await store.open();
      store.commit(st);
      store.flush();
      store.close();
      fs.mkdirSync(path.join(dir, 'orgs', id), { recursive: true });
      fs.copyFileSync(path.join(tmp, 'ilh.db'), path.join(dir, 'orgs', id, 'ilh.db'));
    }
  }, 60_000);

  const def = (col: string): TableDef => ({ v: 1, row: { by: 'office' }, cols: [col], period: { k: 'month' } });

  it('refuses a column of one office only', async () => {
    const col = ids(own).find((id) => id.startsWith('duty.b:'))!;
    const r = await runTableJob('ALL', env, own, def(col), WHEN);
    expect(r.ok ? '' : r.error).toBe('Η στήλη «' + colById(own, col)!.name + '» υπάρχει μόνο σε ένα γραφείο');
    const w = await runWhoJob('ALL', env, own, def(col), 'total', col, WHEN);
    expect(w.ok).toBe(false);
  });
  it('gives no value to an office that lacks a kind of the family, and never an error', async () => {
    const col = ids(own).find((id) => id.startsWith('pk:') && !ids(s).includes(id))!;
    const r = await runTableJob('ALL', env, own, def(col), WHEN);
    if (!r.ok) throw new Error(r.error);
    expect(r.rows.map((x) => x.cells[0] === null)).toEqual([false, true]);
    const who = await runWhoJob('ALL', env, own, def(col), 'b', col, WHEN);
    expect(who.ok && who.n).toBe(0);
    expect((await runWhoJob('ALL', env, own, def(col), 'total', col, WHEN)).ok).toBe(true);
  });
});
