// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step G (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.8, picture 15): the steps of a
// form on a file of the user, on the screen. «Πού γράφει»: the sentence that says how many columns the app read, a
// row per column of the file with ONE open row, «Θέλει απάντηση» until the user gives an item or «Μένει κενή»,
// «Στοιχεία σε κελιά έξω από τον πίνακα», «Κι άλλος πίνακας στο ίδιο φύλλο» and «Περισσότερες επιλογές». «Υπογραφές»:
// the signatures first, the header and the places on the paper in «Περισσότερες επιλογές». The page cannot read a
// file in a test, so the test holds the form and gives `Mapping` what main reads. Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement, useState } from 'react';
import { Mapping } from '../src/renderer/pages/reports/ui/map/Mapping';
import { useMapAsks } from '../src/renderer/pages/reports/model/mapRows';
import { useColsView } from '../src/renderer/pages/reports/model/useColsView';
import { Select } from '../src/renderer/shared/ui';
import { defaultPick, type RepCol, type RepTable, type Report } from '../src/shared/reports';
import type { TplInspect } from '../src/shared/ipc/types';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml } from './support/html';
import { startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const HEADS: TplInspect['headers'] = [
  { c: 1, text: 'Α/Α', f: 'aa' }, { c: 2, text: 'ΒΑΘΜΟΣ', f: 'rank' }, { c: 3, text: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', f: 'name' },
  { c: 4, text: 'ΑΡ. ΟΠΛΟΥ', f: 'weapon' }, { c: 5, text: 'ΒΟΛΕΣ', f: null },
];
const COLS: RepCol[] = [{ c: 1, f: 'aa', h: 'Α/Α' }, { c: 2, f: 'rank', h: 'ΒΑΘΜΟΣ' }, { c: 3, f: 'name', h: 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' }, { c: 4, f: 'weapon', h: 'ΑΡ. ΟΠΛΟΥ' }];
const insp = (x: Partial<TplInspect> = {}): TplInspect => ({ sheets: ['ΒΟΛΗ'], sheet: 'ΒΟΛΗ', head: 6, data: 7, headers: HEADS, tags: [{ ref: 'D2', k: 'placeDate' }], prepared: 0, guessed: true, ...x });
const rep = (x: Partial<Report> = {}): Report => ({ id: 'r1', name: 'Κατάσταση βολής', tpl: 't1', kind: 'people', sheet: 'ΒΟΛΗ', head: 6, cols: COLS, cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });
const T2: RepTable = { id: 't2', kind: 'cadre', head: 20, cols: [{ c: 1, f: 'aa', h: 'Α/Α' }], pick: defaultPick(), sort: 'name' };
const SUB: TplInspect = insp({ head: 20, tags: [], guessed: false, headers: [{ c: 1, text: 'Α/Α', f: 'aa' }, { c: 2, text: 'ΕΠΟΠΤΗΣ', f: null }] });

interface Opts { part?: 'cols' | 'page'; r?: Report; insp?: TplInspect | null; ti?: number; lined?: boolean; saved?: boolean }
// what the page said to do, for the checks
let asked: { picking: (string | null)[]; addVal: number; layout: number; last: Report | null };

// the form, the open row and the answers live here, as they live in the page
function Host(o: Opts) {
  const [r, setR] = useState<Report>(o.r || rep());
  const [ti, setTi] = useState(o.ti || 0);
  const cv = useColsView('cols:' + ti);
  const asks = useMapAsks(!!o.saved);
  asked.last = r;
  return createElement(Mapping, {
    part: o.part || 'cols', r, upd: x => setR(c => ({ ...c, ...x })), setR, insp: o.insp === undefined ? insp() : o.insp, tpl: null,
    picking: null, setPicking: k => { asked.picking.push(k); }, signers: { sgt: '', cmd: '' } as never, setSigners: () => {}, reread: () => {}, sheetTo: () => {},
    onLayout: () => { asked.layout += 1; }, ti, setTi, subInsp: { t2: SUB }, onAddVal: () => { asked.addVal += 1; }, lined: o.lined, cv, asks, st: bw.world.state.settings,
  });
}

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const draw = (s: Session): string => { s.render(); s.flushEffects(); return s.render(); };
const open = (o: Opts = {}): Session => {
  session?.stop();
  asked = { picking: [], addVal: 0, layout: 0, last: null };
  session = startSession(() => H.renderIn(bw.world, 'reports', {}, createElement(Host, o), {}, {}));
  session.render();
  return session;
};
// a row of the list: its letter, heading, sentence, badge, the word of its button and if it is open
const rows = (out: string) => [...flat(out).matchAll(/<button type="button" class="repcols__row" aria-expanded="(true|false)">(.*?)<\/button>/g)].map(m => ({
  on: m[1] === 'true',
  letter: textOfHtml((m[2].match(/class="repcols__l">(.*?)<\/span>/) || [])[1] || ''),
  head: textOfHtml((m[2].match(/<b>(.*?)<\/b>/) || [])[1] || ''),
  say: textOfHtml((m[2].match(/<small>(.*?)<\/small>/) || [])[1] || ''),
  ask: m[2].includes('class="repmap__ask"'),
  go: textOfHtml((m[2].match(/class="repmap__go">(.*?)<\/span>/) || [])[1] || ''),
}));
const banner = (out: string) => textOfHtml((flat(out).match(/<div class="[^"]*ui-alert[^"]*"[^>]*>(.*?)<\/div>/) || [])[1] || '');
const labels = (out: string) => buttonsOf(out).map(b => b.label);
const boxes = (out: string) => [...flat(out).matchAll(/<details class="repick__more"><summary><b>(.*?)<\/b><span class="muted">(.*?)<\/span>/g)].map(m => textOfHtml(m[1]) + ' | ' + textOfHtml(m[2]));
// a press on the row of a column of the file (its text starts with the letter and the heading)
const row = (s: Session, head: string) => s.press(new RegExp('^[A-Z]+' + head));
// the choice list of a column (the `Select` of the open row): its onChange, as a pick in the list calls it
const pick = (s: Session, label: string, value: string) => {
  const sel = s.elements().find(e => e.type === Select && e.props['aria-label'] === label);
  if (!sel) throw new Error('no list ' + label);
  (sel.props.onChange as (e: unknown) => void)({ target: { value } });
};

describe('«Πού γράφει»: οι στήλες του αρχείου σε γραμμές', () => {
  it('μία πρόταση λέει πόσες στήλες διάβασε η εφαρμογή και πόσες θέλουν απάντηση· κάθε στήλη είναι μία γραμμή με λόγια', () => {
    const out = open().render();
    expect(banner(out)).toContain('Διάβασα 5 στήλες. Μία θέλει απάντηση.');
    expect(rows(out).map(x => x.letter + ' ' + x.head + ' · ' + x.say)).toEqual([
      'A Α/Α · γράφει: Αύξων αριθμός', 'B ΒΑΘΜΟΣ · γράφει: Βαθμός', 'C ΟΝΟΜΑΤΕΠΩΝΥΜΟ · γράφει: Επώνυμο Όνομα', 'D ΑΡ. ΟΠΛΟΥ · γράφει: Αριθμός όπλου', 'E ΒΟΛΕΣ · δεν ξέρω τι μπαίνει εδώ',
    ]);
    // all rows are closed at first; only the one the app could not read has the badge and «Διάλεξε»
    expect(rows(out).every(x => !x.on)).toBe(true);
    expect(rows(out).map(x => x.ask)).toEqual([false, false, false, false, true]);
    expect(rows(out).map(x => x.go)).toEqual(['Άλλαξε', 'Άλλαξε', 'Άλλαξε', 'Άλλαξε', 'Διάλεξε']);
    expect(flat(out)).toContain('aria-label="Στήλες του αρχείου"');
  });
  it('ΜΙΑ γραμμή είναι ανοιχτή: ένα πάτημα σε άλλη κλείνει την πρώτη· η ανοιχτή έχει τη λίστα των στοιχείων', () => {
    const s = open();
    row(s, 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'); let out = draw(s);
    expect(rows(out).map(x => x.on)).toEqual([false, false, true, false, false]);
    expect(rows(out)[2].go).toBe('Κλείσε');
    expect(flat(out)).toContain('Τι γράφει η εφαρμογή σε αυτή τη στήλη');
    expect(flat(out)).toContain('aria-label="Στοιχείο για «ΟΝΟΜΑΤΕΠΩΝΥΜΟ»"');
    // a column the app read has no «Μένει κενή» button: its list has that choice
    expect(labels(out).some(b => /Μένει κενή/.test(b))).toBe(false);
    row(s, 'ΒΑΘΜΟΣ'); out = draw(s);
    expect(rows(out).map(x => x.on)).toEqual([false, true, false, false, false]);
    row(s, 'ΒΑΘΜΟΣ'); out = draw(s);
    expect(rows(out).every(x => !x.on)).toBe(true);
  });
  it('«Μένει κενή»: η στήλη δεν ρωτά πια, λέει «μένει κενή», και το έντυπο δεν αλλάζει', () => {
    const s = open();
    row(s, 'ΒΟΛΕΣ'); let out = draw(s);
    expect(flat(out)).toContain('Η εφαρμογή δεν γράφει τίποτα εδώ');
    s.press('Μένει κενή: ΒΟΛΕΣ'); out = draw(s);
    expect(banner(out)).toContain('Διάβασα 5 στήλες. Όλες έχουν απάντηση.');
    row(s, 'ΒΟΛΕΣ'); out = draw(s);
    expect(rows(out)[4]).toMatchObject({ ask: false, say: 'μένει κενή', go: 'Άλλαξε' });
    expect(asked.last?.cols).toEqual(COLS);
  });
  it('ένα στοιχείο από τη λίστα γράφεται στο έντυπο με τη στήλη και την επικεφαλίδα του αρχείου, και η γραμμή το λέει', () => {
    const s = open();
    row(s, 'ΒΟΛΕΣ'); draw(s);
    pick(s, 'Στοιχείο για «ΒΟΛΕΣ»', 'blank'); let out = draw(s);
    expect(asked.last?.cols).toEqual([...COLS, { c: 5, f: 'blank', h: 'ΒΟΛΕΣ' }]);
    expect(banner(out)).toContain('Όλες έχουν απάντηση.');
    row(s, 'ΒΟΛΕΣ'); out = draw(s);
    expect(rows(out)[4].ask).toBe(false);
    expect(rows(out)[4].say).toMatch(/^γράφει: /);
    // «— μένει κενή —» takes the column out of the form again, and it does not ask a second time
    row(s, 'ΒΟΛΕΣ'); draw(s);
    pick(s, 'Στοιχείο για «ΒΟΛΕΣ»', ''); draw(s);
    row(s, 'ΒΟΛΕΣ'); out = draw(s);
    expect(asked.last?.cols).toEqual(COLS);
    expect(rows(out)[4]).toMatchObject({ ask: false, say: 'μένει κενή' });
  });
  it('μια στήλη με δικό του κείμενο έχει το πεδίο του κειμένου, και το κείμενο μένει στη στήλη', () => {
    const s = open();
    row(s, 'ΒΟΛΕΣ'); draw(s);
    pick(s, 'Στοιχείο για «ΒΟΛΕΣ»', 'text'); draw(s);
    s.type('ΕΚΤΕΛΕΣΕ', 'Κείμενο σε κάθε γραμμή'); draw(s);
    expect(asked.last?.cols.find(c => c.c === 5)).toEqual({ c: 5, f: 'text', h: 'ΒΟΛΕΣ', text: 'ΕΚΤΕΛΕΣΕ' });
  });
  it('ένα αποθηκευμένο έντυπο δεν ρωτά: η στήλη χωρίς στοιχείο «μένει κενή», όπως αποθηκεύτηκε', () => {
    const out = open({ saved: true }).render();
    expect(banner(out)).toContain('Όλες έχουν απάντηση.');
    expect(rows(out)[4]).toMatchObject({ ask: false, say: 'μένει κενή', go: 'Άλλαξε' });
  });
  it('όσο το αρχείο διαβάζεται, ή όταν δεν βρέθηκαν επικεφαλίδες, το βήμα το λέει', () => {
    expect(textOfHtml(open({ insp: null }).render())).toContain('Διαβάζεται το πρότυπο…');
    const out = open({ insp: insp({ headers: [] }) }).render();
    expect(textOfHtml(out)).toContain('Δεν βρέθηκαν επικεφαλίδες. Πάτα «Άλλη γραμμή…»');
    expect(rows(out)).toEqual([]);
  });
});

describe('«Πού γράφει»: η γραμμή των επικεφαλίδων, τα κελιά, κι άλλος πίνακας', () => {
  it('λέει σε ποια γραμμή είναι οι επικεφαλίδες και πώς τη βρήκε· «Άλλη γραμμή…» περιμένει ένα κλικ στο χαρτί', () => {
    const s = open();
    const out = flat(s.render());
    expect(out).toMatch(/Γραμμή με τις επικεφαλίδες<\/span><b class="repmap__n">6<\/b>/);
    expect(textOfHtml(out)).toContain('τη βρήκα μόνη μου');
    // one sheet: no «Φύλλο» list
    expect(out).not.toContain('id="m-sheet"');
    s.press('Άλλη γραμμή…');
    expect(asked.picking).toEqual(['#head']);
    expect(flat(open({ insp: insp({ sheets: ['ΒΟΛΗ', 'ΦΥΛΛΟ2'] }) }).render())).toContain('id="m-sheet"');
  });
  it('τα κουτιά: «Στοιχεία σε κελιά έξω από τον πίνακα» λέει τι έχει, και «Περισσότερες επιλογές»', () => {
    const out = open().render();
    expect(boxes(out)).toEqual(['Στοιχεία σε κελιά έξω από τον πίνακα | 1 κελί: Τόπος και ημερομηνία', 'Περισσότερες επιλογές | το αρχείο στο Excel, ξαναδιάβασμα']);
    expect(labels(out)).toEqual(expect.arrayContaining(['Άνοιξέ το στο Excel', 'Ξαναδιάβασε το πρότυπο']));
    expect(flat(out)).toContain('aria-label="Πρόσθεσε στοιχείο σε κελί"');
    // a file with no item in a cell
    expect(boxes(open({ insp: insp({ tags: [] }) }).render())[0]).toBe('Στοιχεία σε κελιά έξω από τον πίνακα | κανένα ακόμα');
  });
  it('ένα στοιχείο σε κελί που έβαλε ο χρήστης βγαίνει με το «Βγάλε» του', () => {
    const s = open({ r: rep({ cells: [{ ref: 'B3', k: 'sgtName' }] }) });
    expect(boxes(s.render())[0]).toMatch(/^Στοιχεία σε κελιά έξω από τον πίνακα \| 2 κελιά: /);
    s.press(/^Βγάλε: Υπογραφή λοχία/); draw(s);
    expect(asked.last?.cells).toEqual([]);
  });
  it('έντυπο με έναν πίνακα: «Κι άλλος πίνακας στο ίδιο φύλλο» έχει τα δύο «+»', () => {
    const s = open();
    expect(textOfHtml(s.render())).toContain('Κι άλλος πίνακας στο ίδιο φύλλο');
    s.press('+ Πίνακας');
    expect(asked.picking).toEqual(['#head:+']);
    s.press('+ Πίνακας με αριθμούς');
    expect(asked.addVal).toBe(1);
  });
  it('όταν φαίνεται η γραμμή «Πίνακες της σελίδας», τα δύο «+» είναι εκεί και όχι στο βήμα', () => {
    const out = open({ lined: true, r: rep({ more: [T2] }) }).render();
    expect(textOfHtml(out)).not.toContain('Κι άλλος πίνακας στο ίδιο φύλλο');
    expect(labels(out)).not.toContain('+ Πίνακας');
  });
  it('ο πίνακας 2: οι δικές του στήλες και απαντήσεις, ποιος πίνακας είναι, και «Σβήσε τον πίνακα» που γυρίζει στον πρώτο', () => {
    const s = open({ lined: true, ti: 1, r: rep({ more: [T2] }) });
    let out = s.render();
    expect(banner(out)).toContain('Διάβασα 2 στήλες. Μία θέλει απάντηση.');
    expect(rows(out).map(x => x.head + (x.ask ? ' ?' : ''))).toEqual(['Α/Α', 'ΕΠΟΠΤΗΣ ?']);
    expect(flat(out)).toMatch(/Γραμμή με τις επικεφαλίδες<\/span><b class="repmap__n">20<\/b>/);
    expect(textOfHtml(out)).toContain('Πίνακας 2 από 2. Είναι κάτω από τον πρώτο, στο ίδιο φύλλο.');
    s.press('Σβήσε τον πίνακα 2'); out = draw(s);
    expect(asked.last?.more).toBeUndefined();
    expect(rows(out).map(x => x.head)).toEqual(HEADS.map(h => h.text));
    expect(textOfHtml(out)).not.toContain('Αυτός ο πίνακας');
  });
});

describe('«Υπογραφές» ενός δικού σου Excel', () => {
  it('πρώτα οι υπογραφές· η επικεφαλίδα και οι «Θέσεις στο χαρτί…» είναι στις «Περισσότερες επιλογές»', () => {
    const s = open({ part: 'page' });
    const out = s.render();
    expect(rows(out)).toEqual([]);
    expect(boxes(out)).toEqual(['Περισσότερες επιλογές | άλλη επικεφαλίδα, θέσεις στο χαρτί']);
    const more = (flat(out).match(/<details class="repick__more">(.*?)<\/details>/) || [])[1] || '';
    expect(labels(more)).toContain('Θέσεις στο χαρτί…');
    expect(flat(out).indexOf('<details class="repick__more">')).toBeGreaterThan(flat(out).indexOf('Υπογραφ'));
    s.press(/^Θέσεις στο χαρτί…/);
    expect(asked.layout).toBe(1);
  });
  it('τα ονόματα κάτω από τις υπογραφές φαίνονται μόνο όταν το αρχείο έχει κελί για αυτά', () => {
    const names = (o: Opts) => flat(open({ part: 'page', ...o }).render());
    const plain = names({});
    const withSgt = names({ insp: insp({ tags: [{ ref: 'B30', k: 'sgtName' }] }) });
    expect(withSgt.length).toBeGreaterThan(plain.length);
    expect(withSgt).not.toBe(plain);
    // an item the user put in a cell counts too
    expect(names({ r: rep({ cells: [{ ref: 'B30', k: 'sgtName' }] }) }).length).toBeGreaterThan(plain.length);
  });
});
