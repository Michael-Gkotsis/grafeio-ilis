// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step F (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.5, picture 13): the line «Πίνακες
// της σελίδας». It shows only on a form with two or more tables; the steps «Ποιους αφορά», «Ποιοι μπαίνουν» and
// «Στήλες» then speak about the table the user chose. First the words (pure), then the screen. Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { newForm } from '../src/shared/repPage';
import { blankBuild, defaultPick, newTable, type BuildOpts, type Report } from '../src/shared/reports';
import { newValueTable } from '../src/shared/values';
import { STEP, footText, stepQuestion, type FlowFacts } from '../src/renderer/pages/reports/model/flow';
import { glanceRows, lineShown, openKind, openTab, rowTables, tableChips, tablesNow } from '../src/renderer/pages/reports/model/pageTables';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml, textsIn } from './support/html';
import { startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const rep = (x: Partial<Report> = {}): Report => ({ id: 'r1', name: 'Αγγαρεία', tpl: 't1', kind: 'people', sheet: '', head: 1, cols: [{ c: 1, f: 'name' }] as Report['cols'], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });
const col = (f: string) => ({ f, h: f.toUpperCase(), w: 'auto' as const });
// a form the app makes with a second table about the cadre
const two = (): { r: Report; build: BuildOpts } => ({
  r: rep({ more: [{ ...newTable('cadre', 'b2'), title: 'ΣΤΕΛΕΧΗ' }] }),
  build: { ...blankBuild(), title: 'ΚΑΤΑΣΤΑΣΗ', more: [{ id: 'b2', title: 'ΣΤΕΛΕΧΗ', kind: 'cadre', cols: [col('aa'), col('name')] }] },
});
const tinfo = [{ txt: 'Όλοι οι στρατιώτες', cnt: 42 }, { txt: 'Όλα τα στελέχη', cnt: 14 }];

describe('«Πίνακες της σελίδας»: οι λέξεις', () => {
  it('ένα έντυπο με έναν πίνακα δεν έχει τη γραμμή· με δεύτερο πίνακα ή με πίνακα με αριθμούς την έχει, στα βήματα 1 ως 3', () => {
    const one = { r: rep(), mode: 'build' as const, build: blankBuild() };
    expect(rowTables(one)).toBe(1);
    for (const step of [STEP.kind, STEP.pick, STEP.cols, STEP.page]) expect(lineShown(step, one), String(step)).toBe(false);
    const t = { ...two(), mode: 'build' as const };
    expect(rowTables(t)).toBe(2);
    expect([STEP.start, STEP.kind, STEP.pick, STEP.cols, STEP.page, STEP.out, STEP.check].map(s => lineShown(s, t))).toEqual([false, true, true, true, false, false, false]);
    const nums = { ...one, r: rep({ vals: [newValueTable('v1')] }) };
    expect(lineShown(STEP.cols, nums)).toBe(true);
    // no start is chosen yet: no line
    expect(lineShown(STEP.cols, { ...t, mode: null })).toBe(false);
  });
  it('ένα κουμπί για κάθε πίνακα: αριθμός, όνομα, πόσοι μπαίνουν· ο πίνακας με αριθμούς λέγεται «Αριθμοί 1»', () => {
    const t = { ...two(), mode: 'build' as const, tinfo };
    expect(tableChips(t).map(c => c.label)).toEqual(['1 · Στρατιώτες · 42', '2 · ΣΤΕΛΕΧΗ · 14']);
    expect(tableChips(t).map(c => c.ti)).toEqual([0, 1]);
    const v = { ...t, r: { ...t.r, vals: [{ ...newValueTable('v1'), title: 'ΔΥΝΑΜΗ' }, newValueTable('v2')] } };
    expect(tableChips(v).slice(2)).toEqual([{ key: 'v1', vi: 0, label: 'Αριθμοί 1 · ΔΥΝΑΜΗ' }, { key: 'v2', vi: 1, label: 'Αριθμοί 2' }]);
    // the title of the first table of a form the app makes is its name
    expect(tableChips({ ...t, build: { ...t.build, t1: 'ΠΑΡΟΝΤΕΣ' } })[0].label).toBe('1 · ΠΑΡΟΝΤΕΣ · 42');
    // a «Κενός πίνακας» with no list has rows of the user: no number of people
    expect(tableChips({ ...t, r: { ...t.r, kind: 'blank' } })[0].label).toBe('1 · Κενός πίνακας');
  });
  it('ένα έντυπο μόνο με αριθμούς: ο πρώτος πίνακας λέει «Χωρίς πίνακα ατόμων»', () => {
    const a = { r: rep({ vals: [newValueTable('v1')] }), mode: 'build' as const, build: { ...blankBuild(), nopeople: true }, tinfo };
    expect(tableChips(a).map(c => c.label)).toEqual(['1 · Χωρίς πίνακα ατόμων', 'Αριθμοί 1']);
    expect(tablesNow(a)).toBe('Τώρα έχει μόνο έναν πίνακα με αριθμούς.');
  });
  it('«Τώρα έχει…»: ένας πίνακας, πολλοί, και πίνακες με αριθμούς', () => {
    const one = { r: rep(), mode: 'build' as const, build: blankBuild() };
    expect(tablesNow(one)).toBe('Τώρα έχει έναν πίνακα.');
    const t = { ...two(), mode: 'build' as const };
    expect(tablesNow(t)).toBe('Τώρα έχει 2 πίνακες.');
    expect(tablesNow({ ...t, r: { ...t.r, vals: [newValueTable('v1')] } })).toBe('Τώρα έχει 2 πίνακες και έναν πίνακα με αριθμούς.');
    expect(tablesNow({ ...one, r: rep({ vals: [newValueTable('v1'), newValueTable('v2')] }) })).toBe('Τώρα έχει έναν πίνακα και 2 πίνακες με αριθμούς.');
  });
  it('«Όλοι με μια ματιά»: μία πρόταση για κάθε πίνακα', () => {
    const t = { ...two(), mode: 'build' as const, tinfo };
    expect(glanceRows({ ...t, r: { ...t.r, vals: [newValueTable('v1')] } })).toEqual([
      '1 · Στρατιώτες: Όλοι οι στρατιώτες · 42', '2 · ΣΤΕΛΕΧΗ: Όλα τα στελέχη · 14', 'Αριθμοί 1: 1 γραμμή',
    ]);
  });
  it('ο ανοιχτός πίνακας: τα βήματα 1 ως 3 ρωτούν για αυτόν και η κάτω μπάρα μιλά για αυτόν', () => {
    const t = { ...two(), mode: 'build' as const };
    expect(openTab({ r: rep(), mode: 'build', build: blankBuild() }, 0)).toBeUndefined();
    expect(openTab(t, 1)).toEqual({ n: 2, kind: 'cadre', cols: 2 });
    expect(openTab(t, 0)).toMatchObject({ n: 1, kind: 'people' });
    expect(openKind(t, 1)).toBe('cadre');
    const f = (cti: number): FlowFacts => ({ r: t.r, mode: 'build', build: t.build, tpl: null, editing: false, quick: false, nop: false, tinfo, sigN: 2, need: '', name: 'Αγγαρεία', tab: openTab(t, cti) });
    expect(stepQuestion(STEP.kind, f(1)).title).toBe('Ποιους αφορά ο πίνακας 2;');
    expect(stepQuestion(STEP.pick, f(1)).title).toBe('Ποια στελέχη μπαίνουν στον πίνακα 2;');
    expect(stepQuestion(STEP.pick, f(0)).title).toBe('Ποιοι στρατιώτες μπαίνουν στον πίνακα 1;');
    expect(stepQuestion(STEP.cols, f(1))).toEqual({ title: 'Ποιες στήλες έχει ο πίνακας 2;', lead: 'Κάθε πίνακας έχει δικές του στήλες και δικούς του όρους.' });
    expect(stepQuestion(STEP.cols, { ...f(1), mode: 'upload' }).title).toBe('Πού γράφει η εφαρμογή τον πίνακα 2;');
    expect(footText(STEP.kind, f(1))).toBe('Πίνακας 2: Στελέχη.');
    expect(footText(STEP.pick, f(1))).toBe('Πίνακας 2: μπαίνουν 14 τώρα, για σήμερα.');
    expect(footText(STEP.cols, f(1))).toBe('Πίνακας 2: 2 στήλες.');
    // a form with one table: the words do not name a table
    const one: FlowFacts = { ...f(0), r: rep(), build: blankBuild(), tab: undefined };
    expect(stepQuestion(STEP.kind, one).title).toBe('Ποιους αφορά το χαρτί;');
    expect(footText(STEP.pick, one)).toBe('Μπαίνουν 42 τώρα, για σήμερα.');
  });
});

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const draw = (s: Session): string => { s.render(); s.flushEffects(); return s.render(); };
// a new «Απλή λίστα», on «Η σελίδα»
const openPage = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  session.press(/^.Η σελίδα$/); draw(session);
  return session;
};
const question = (out: string) => textsIn(out, 'h2')[0];
const line = (out: string) => (flat(out).match(/<section class="reptabs"[^>]*>(.*?)<\/section>/) || [])[1] || '';
const chips = (out: string) => [...line(out).matchAll(/class="reptabs__chip" aria-pressed="(true|false)"[^>]*>(.*?)<\/button>/g)].map(m => (m[1] === 'true' ? '>' : '') + textOfHtml(m[2]));
const foot = (out: string) => textOfHtml((flat(out).match(/class="repflow__say">(.*?)<\/span>/) || [])[1] || '');
const named = (out: string) => buttonsOf(out).filter(b => b.attrs['aria-label']).map(b => b.attrs['aria-label']);

describe('«Πίνακες της σελίδας»: στην οθόνη', () => {
  it('ένα έντυπο με έναν πίνακα δεν δείχνει τη γραμμή σε κανένα βήμα', () => {
    const s = openPage();
    for (const step of ['Ποιους αφορά', 'Ποιοι μπαίνουν', 'Στήλες', 'Η σελίδα']) {
      s.press(new RegExp('^.' + step + '$'));
      expect(line(draw(s)), step).toBe('');
    }
  });
  it('«+ Πίνακας» στο «Η σελίδα»: ο νέος πίνακας ανοίγει στο «Ποιους αφορά» και η γραμμή τον δείχνει διαλεγμένο', () => {
    const s = openPage();
    s.press('+ Πίνακας');
    const out = draw(s);
    expect(question(out)).toBe('Ποιους αφορά ο πίνακας 2;');
    expect(chips(out)).toHaveLength(2);
    expect(chips(out)[0]).toMatch(/^1 · Στρατιώτες · \d+$/);
    expect(chips(out)[1]).toMatch(/^>2 · Στρατιώτες · \d+$/);
    expect(foot(out)).toBe('Πίνακας 2: Στρατιώτες.');
  });
  it('το είδος του πίνακα 2 αλλάζει στο «Ποιους αφορά»· τα επόμενα βήματα ρωτούν για αυτόν', () => {
    const s = openPage();
    s.press('+ Πίνακας'); draw(s);
    s.press(/^Στελέχη/);
    let out = draw(s);
    expect(chips(out)[1]).toMatch(/^>2 · Στελέχη · \d+$/);
    expect(chips(out)[0]).toMatch(/^1 · Στρατιώτες/);
    s.press('Επόμενο: Ποιοι μπαίνουν ›'); out = draw(s);
    expect(question(out)).toBe('Ποια στελέχη μπαίνουν στον πίνακα 2;');
    expect(foot(out)).toMatch(/^Πίνακας 2: μπαίνουν \d+ τώρα, για σήμερα\.$/);
    s.press('Επόμενο: Στήλες ›'); out = draw(s);
    expect(question(out)).toBe('Ποιες στήλες έχει ο πίνακας 2;');
    expect(foot(out)).toBe('Πίνακας 2: 3 στήλες.');
  });
  it('ένα πάτημα σε άλλο κουμπί της γραμμής αλλάζει τον πίνακα για τον οποίο μιλά το βήμα', () => {
    const s = openPage();
    s.press('+ Πίνακας'); draw(s);
    s.press(/^Στελέχη/); draw(s);
    s.press(/^.Ποιοι μπαίνουν$/); draw(s);
    s.press(/^1 · Στρατιώτες/);
    const out = draw(s);
    expect(question(out)).toBe('Ποιοι στρατιώτες μπαίνουν στον πίνακα 1;');
    expect(chips(out)[0]).toMatch(/^>1 · /);
    expect(chips(out)[1]).not.toMatch(/^>/);
  });
  it('«Όλοι με μια ματιά» ανοίγει και κλείνει μία πρόταση για κάθε πίνακα', () => {
    const s = openPage();
    s.press('+ Πίνακας'); draw(s);
    expect(flat(s.render())).not.toContain('reptabs__glance');
    s.press('Όλοι με μια ματιά');
    const rows = textsIn((flat(draw(s)).match(/<ul class="reptabs__glance"[^>]*>(.*?)<\/ul>/) || [])[1] || '', 'li');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatch(/^1 · Στρατιώτες: .+ · \d+$/);
    s.press('Όλοι με μια ματιά');
    expect(flat(draw(s))).not.toContain('reptabs__glance');
  });
  it('ο πίνακας με αριθμούς ανοίγει στο «Στήλες» από όποιο βήμα· στο «Ποιοι μπαίνουν» η γραμμή δείχνει ξανά τον πίνακα με άτομα', () => {
    const s = openPage();
    s.press('+ Πίνακας με αριθμούς');
    let out = draw(s);
    expect(question(out)).toBe('Ποιους αριθμούς γράφει ο πίνακας;');
    expect(chips(out)).toEqual([expect.stringMatching(/^1 · Στρατιώτες/), '>Αριθμοί 1']);
    s.press(/^.Ποιοι μπαίνουν$/); out = draw(s);
    expect(question(out)).toBe('Ποιοι στρατιώτες μπαίνουν;');
    expect(chips(out)[0]).toMatch(/^>1 · /);
    s.press('Αριθμοί 1'); out = draw(s);
    expect(question(out)).toBe('Ποιους αριθμούς γράφει ο πίνακας;');
  });
  it('«Σβήσε τον πίνακα» κάτω από τις στήλες του πίνακα 2 τον βγάζει και η γραμμή φεύγει· ο πρώτος πίνακας δεν σβήνεται', () => {
    const s = openPage();
    s.press('+ Πίνακας'); draw(s);
    s.press(/^.Στήλες$/);
    let out = draw(s);
    expect(textOfHtml(flat(out))).toContain('Πίνακας 2 από 2');
    expect(named(out)).toContain('Σβήσε τον πίνακα 2');
    s.press('Σβήσε τον πίνακα', { index: 0 }); out = draw(s);
    expect(line(out)).toBe('');
    expect(question(out)).toBe('Ποιες στήλες έχει ο πίνακας;');
    expect(named(out).filter(x => /^Σβήσε τον πίνακα/.test(x))).toEqual([]);
  });
});
