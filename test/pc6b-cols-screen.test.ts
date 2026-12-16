// PC.6b (Michael 15/12, mockup C13): the tab «Στήλες» of «ΗΚΑΙ › Στήσιμο» shows the columns as a picture with today's numbers; a
// press on a heading opens the panel of that column; «Αποθήκευση» runs ONE command.
//
// Purpose: the picture (bands, headings, numbers after the first paint), the panel of a column of the form (heading only, no
//   «Βγάλε τη στήλη»), of an own column and of a column with no group, the one command of a save, and the old cards below.
// Does NOT: count (test/pc6b-cols.test.ts) or write the paper (test/pc6b-cols-paper.test.ts).
// Covering: src/renderer/pages/hkai/ui/setup/Cols*.tsx, model/colsView.ts, colsDraft.ts, useColsEdit.ts.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { HkaiScreen } from '../src/renderer/pages/hkai';
import { picBands, picCols, picNums } from '../src/renderer/pages/hkai/model/colsView';
import { moveCmd, newCmd, saveCmd, draftOf } from '../src/renderer/pages/hkai/model/colsDraft';
import { apply, type Command } from '../src/shared/commands';
import { hkaiCounts } from '../src/shared/rules';
import * as H from './support/screens-harness';
import { startSession, type Session } from './support/probe';
import { flat, textOfHtml } from './support/html';

vi.mock('react', async (orig) => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async (orig) => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async (orig) => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
let session: Session | null = null;
const cmds: Command[] = [];
beforeAll(async () => {
  H.quietKnownWarnings();
  H.installBrowserStubs();
  H.freezeClock();
  world = await H.makeWorld();
});
afterEach(() => {
  session?.stop();
  session = null;
  cmds.length = 0;
});

const go = (s: typeof world.state, c: Command) => apply(s, c, { today: H.TODAY, newId: () => 'z1' }).state;
const withState = (state: typeof world.state): H.World => ({
  ...world,
  state,
  store: {
    ...world.store,
    state,
    run: (async (c: Command) => {
      cmds.push(c);
      return null;
    }) as never,
  },
});
const open = (w: H.World, params: Record<string, unknown> = { hkset: 'cols' }) => {
  session = startSession(() => H.renderIn(w, 'hkai', params, createElement(HkaiScreen as ComponentType<object>)));
  session.render();
  return session;
};
const text = (html: string) => textOfHtml(html);

describe('the picture', () => {
  it('has the bands, a button for each heading in paper order, and the old cards below; the numbers wait for the first paint', () => {
    const html = H.renderIn(world, 'hkai', { hkset: 'cols' }, createElement(HkaiScreen as ComponentType<object>));
    const t = text(html);
    expect(t).toContain('ΚΩΛΥΟΜΕΝΟΙ');
    expect(t).toContain('ΑΠΟΝΤΕΣ');
    expect(t).toContain('Πάτα μια επικεφαλίδα για να τη δεις.');
    expect(t).toContain('Δικές μου στήλες');
    expect(t).toContain('Στήλη ΗΚΑΙ ανά κατάσταση');
    expect(t).toContain('Φέρνω τους αριθμούς της μέρας…');
    const heads = [...flat(html).matchAll(/class="hkcols__head"[^>]*>([^<]*)</g)].map((m) => m[1]);
    expect(heads.slice(0, 5)).toEqual(['ΔΥΝΑΜΗ', 'ΥΠΗΡ.', 'ΕΥ', 'ΤΙΜ.', 'Ο/Σ']);
    expect(heads).not.toContain('');
    expect(heads.slice(-1)).toEqual(['ΔΙΑΘ.']);
  });
  it('the columns are in paper order with the own ones at the end of their group and the ones with no group last', () => {
    let s = go(world.state, {
      t: 'setHkCols',
      cols: [
        { name: 'Καραντίνα', grp: 'abs' },
        { name: 'Συνοδεία', grp: 'kol' },
      ],
      info: [{ name: 'Κψμ', val: { k: 'post', v: 'ΚΨΜ' } }],
    });
    const keys = picCols(s.settings).map((c) => c.key);
    expect(keys.slice(0, 2)).toEqual(['sum', 'yp']);
    expect(keys.indexOf('u2')).toBe(keys.indexOf('sumK') - 1);
    expect(keys.indexOf('u1')).toBe(keys.indexOf('sumA') - 1);
    expect(keys.slice(-2)).toEqual(['avail', 'u3']);
    expect(keys).not.toContain('bl');
    expect(picBands(picCols(s.settings)).map((b) => b.grp)).toEqual(['none', 'kol', 'abs', 'none', 'none']);
    s = go(s, { t: 'setHkCols', cols: [] });
  });
  it('the numbers are the numbers of the paper: rows add up to the total row, «Διαθέσιμοι» = Δύναμη − Απόντες, a column with no group is in no total', () => {
    const s = go(world.state, { t: 'setHkCols', cols: [], info: [{ name: 'Κψμ', val: { k: 'post', v: 'ΚΨΜ' } }] });
    const hk = hkaiCounts(s, H.TODAY);
    const cols = picCols(s.settings);
    const n = picNums(s.settings, hk, { u1: { Στρατιώτες: 2 } }, cols);
    expect(n.total.sum).toBe(hk.total);
    expect(n.total.avail).toBe(hk.avail);
    expect(n.total.sumK).toBe(hk.kol);
    expect(n.total.sumA).toBe(hk.apo);
    expect(n.total.u1).toBe(2);
    expect(n.total.avail).toBe(n.total.sum - n.total.sumA);
  });
});

describe('the panel', () => {
  it('a press on the heading of a column of the form opens it: heading only, no «Βγάλε τη στήλη»; a heading saves ONE command', () => {
    const w = withState(world.state);
    const s = open(w);
    s.press('ΜΑΓ.');
    const html = s.render();
    expect(text(html)).toContain('«ΜΑΓΕΙΡΕΙΑ»');
    expect(text(html)).toContain('Επικεφαλίδα στο χαρτί');
    expect(text(html)).toContain('Μια κατάσταση της ΗΚΑΙ');
    expect(text(html)).toContain('Οι στήλες του εντύπου της εφαρμογής δεν βγαίνουν');
    expect(text(html)).not.toContain('Βγάλε τη στήλη');
    s.type('Καραντίνα', 0);
    const typed = s.render();
    expect(text(typed)).toContain('→ «ΚΑΡΑΝΤΙΝΑ»');
    s.press('Αποθήκευση');
    expect(cmds).toHaveLength(1);
    expect(cmds[0]).toMatchObject({ t: 'setHkCols', heads: { mag: 'Καραντίνα' } });
  });
  it('the link of «Μια κατάσταση της ΗΚΑΙ» opens the tab «Καταστάσεις» with that row (param hkrow)', () => {
    const sets: unknown[] = [];
    session = startSession(() =>
      H.renderIn(
        world,
        'hkai',
        { hkset: 'cols' },
        createElement(HkaiScreen as ComponentType<object>),
        {},
        { set: (p: unknown) => sets.push(p) },
      ),
    );
    session.render();
    session.press('ΜΑΓ.');
    session.render();
    session.press('Άλλαξε ποιες καταστάσεις μετρά…');
    expect(sets).toContainEqual({ hkset: 'st', hkrow: 'mag' });
  });
  it('an own column can be taken out, moved and renamed; a column with no group can be a value or a sum', () => {
    const s = go(world.state, {
      t: 'setHkCols',
      cols: [
        { name: 'Καραντίνα', grp: 'abs' },
        { name: 'Φυλάκιο Β', grp: 'abs' },
      ],
      info: [{ name: 'Κψμ', val: { k: 'post', v: 'ΚΨΜ' } }],
    });
    const w = withState(s);
    const ses = open(w);
    ses.press('ΚΑΡΑΝΤΙΝΑ');
    const own = text(ses.render());
    expect(own).toContain('Βγάλε τη στήλη');
    expect(own).toContain('◀ Αριστερά');
    expect(own).toContain('+ Νέα στήλη δεξιά');
    ses.press('Δεξιά ▶');
    expect(cmds[0]).toMatchObject({ t: 'setHkCols', cols: [{ key: 'u2' }, { key: 'u1' }] });
    ses.press('ΚΨΜ');
    const info = text(ses.render());
    expect(info).toContain('Μια τιμή της εφαρμογής');
    expect(info).toContain('Άθροισμα άλλων στηλών');
    expect(info).toContain('Χωρίς ομάδα');
    expect(info).toContain('Δεν μπαίνει σε κανένα σύνολο.');
  });
});

describe('the commands of the panel', () => {
  it('a new column after a state column is a state column of the group; after «Διαθέσιμοι» it has no group', () => {
    const st = world.state.settings;
    const cols = picCols(st);
    const a = newCmd(st, cols.find((c) => c.key === 'mag')!)!;
    expect(a.key).toBe('u1');
    expect(a.cmd).toMatchObject({ t: 'setHkCols', cols: [{ name: 'Νέα στήλη', grp: 'kol' }] });
    const b = newCmd(st, cols.find((c) => c.key === 'avail')!)!;
    expect(b.cmd).toMatchObject({ t: 'setHkCols', info: [{ name: 'Νέα στήλη', val: { k: 'outs' } }] });
    expect(newCmd(st, cols.find((c) => c.key === 'sum')!)).toBeNull();
  });
  it('saving an unchanged heading stores nothing; a base column cannot move', () => {
    const st = world.state.settings;
    const cmd = saveCmd(st, 'mag', draftOf(st, 'mag')) as Extract<Command, { t: 'setHkCols' }>;
    expect(cmd.heads).toEqual({});
    expect(moveCmd(st, 'mag', 1)).toBeNull();
    const out = apply(world.state, cmd, { today: H.TODAY, newId: () => 'z' });
    expect(out.state.settings.hkai?.heads).toBeUndefined();
  });
});
