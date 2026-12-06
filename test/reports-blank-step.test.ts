// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step E (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.4, picture 16): «Κενός πίνακας» on
// the screen. The rows have − n +; «Γραμμές από» says «Καμία λίστα»; the panel «Το κελί που διάλεξες» shows after the
// user enters a cell and puts a value of the app into that cell; one banner speaks about a table that is ready in Excel.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { newForm } from '../src/shared/repPage';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml } from './support/html';
import { startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const draw = (s: Session): string => { s.render(); s.flushEffects(); return s.render(); };
// a new «Κενός πίνακας» from «Αρχή»: it opens on «Στήλες»
const openBlank = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Κενός πίνακας/); draw(session);
  return session;
};
const labels = (out: string) => buttonsOf(out).filter(b => !b.disabled).map(b => b.label);
const named = (out: string) => buttonsOf(out).filter(b => b.attrs['aria-label']).map(b => b.attrs['aria-label']);
// the inputs of the grid, by their names
const cells = (out: string) => [...flat(out).matchAll(/<input class="ui-input[^"]*" aria-label="(Γραμμή \d+, [^"]*)"[^>]*value="([^"]*)"/g)].map(m => [m[1], m[2]]);
const rowsN = (out: string) => +((flat(out).match(/id="b-nrows"[^>]*value="(\d+)"/) || [])[1] || -1);
const panel = (out: string) => textOfHtml((flat(out).match(/<section class="repgrid__cell".*?<\/section>/) || [''])[0]);

const cell = (out: string, name: string) => (cells(out).find(c => c[0] === name) || [])[1];
const btn = (out: string, label: string) => buttonsOf(out).find(b => b.label === label || b.attrs['aria-label'] === label)!;

describe('«Κενός πίνακας»: οι γραμμές', () => {
  it('ανοίγει με 10 γραμμές, «Καμία λίστα», το − n + και ένα πλαίσιο για το Excel· κανένα κελί δεν είναι διαλεγμένο', () => {
    const out = openBlank().render();
    expect(rowsN(out)).toBe(10);
    expect(cells(out)).toHaveLength(20);
    expect(labels(out)).toEqual(expect.arrayContaining(['Καμία λίστα', 'Στρατιώτες', 'Στελέχη', 'Επικόλληση από Excel']));
    expect(named(out)).toEqual(expect.arrayContaining(['Μία γραμμή λιγότερη', 'Μία γραμμή ακόμα']));
    expect(panel(out)).toBe('');
    expect(textOfHtml(out)).toContain('Πάτα σε ένα κελί και γράψε.');
    expect(textOfHtml(out)).toContain('Έχεις τον πίνακα έτοιμο στο Excel;');
    // the old 5-line help text is gone
    expect(textOfHtml(out)).not.toContain('ό,τι γράψεις νικά');
  });
  it('το + βάζει μία γραμμή και το − τη βγάζει· κάτω από τη μία γραμμή το − λέει γιατί δεν πατιέται', () => {
    const s = openBlank();
    s.press('Μία γραμμή ακόμα');
    let out = draw(s);
    expect(rowsN(out)).toBe(11);
    expect(cells(out)).toHaveLength(22);
    for (let i = 0; i < 10; i++) { s.press('Μία γραμμή λιγότερη'); draw(s); }
    out = draw(s);
    expect(rowsN(out)).toBe(1);
    expect(btn(out, 'Μία γραμμή λιγότερη').disabled).toBe(true);
    expect(btn(out, 'Μία γραμμή λιγότερη').attrs['data-tip']).toBe('Χρειάζεται τουλάχιστον μία γραμμή');
  });
});

describe('«Το κελί που διάλεξες»', () => {
  const inCell = (): Session => { const s = openBlank(); s.press('Γραμμή 2, ΣΤΗΛΗ 2', { prop: 'onFocus' }); draw(s); return s; };
  it('μόλις μπεις σε ένα κελί, το πλαίσιο λέει ποιο είναι και δείχνει τις τιμές που αλλάζουν μόνες τους', () => {
    const out = inCell().render();
    expect(panel(out)).toMatch(/^Το κελί που διάλεξες γραμμή 2, ΣΤΗΛΗ 2 /);
    expect(labels(out)).toEqual(expect.arrayContaining(['Ημερομηνία', 'Τόπος και ημερομηνία', 'Αξιωματικός υπηρεσίας', 'Άτομο της γραμμής…']));
    expect(flat(out)).toContain('aria-label="Άλλη τιμή από την εφαρμογή στο κελί"');
    // an empty cell: «Άδειασέ το» says why it is off
    expect(btn(out, 'Άδειασέ το').disabled).toBe(true);
    expect(btn(out, 'Άδειασέ το').attrs['data-tip']).toBe('Το κελί είναι ήδη άδειο');
  });
  it('ένα πάτημα σε τιμή τη βάζει ως {ΕΤΙΚΕΤΑ} στο κελί που διάλεξες, και το «Άδειασέ το» το αδειάζει', () => {
    const s = inCell();
    s.press('Ημερομηνία');
    let out = draw(s);
    expect(cell(out, 'Γραμμή 2, ΣΤΗΛΗ 2')).toBe('{ΗΜΕΡΟΜΗΝΙΑ}');
    expect(cell(out, 'Γραμμή 1, ΣΤΗΛΗ 1')).toBe('');
    s.press('Άδειασέ το');
    out = draw(s);
    expect(cell(out, 'Γραμμή 2, ΣΤΗΛΗ 2')).toBe('');
  });
  it('το «Άτομο της γραμμής…» ανοίγει την επιλογή ατόμου για τη γραμμή του κελιού', () => {
    const s = inCell();
    expect(flat(s.render())).not.toContain('id="b-who"');
    s.press('Άτομο της γραμμής…');
    const out = draw(s);
    expect(flat(out)).toContain('id="b-who"');
    expect(textOfHtml((flat(out).match(/<div class="rep-grid__pick">.*?<\/b>/) || [''])[0])).toBe('Γραμμή 2');
  });
  it('όταν η γραμμή του κελιού φύγει, το πλαίσιο κλείνει', () => {
    const s = openBlank();
    s.press('Γραμμή 10, ΣΤΗΛΗ 1', { prop: 'onFocus' }); draw(s);
    expect(panel(s.render())).toMatch(/γραμμή 10/);
    s.press('Μία γραμμή λιγότερη');
    expect(panel(draw(s))).toBe('');
  });
  it('το «Επικόλληση από Excel» λέει το επόμενο βήμα', () => {
    const s = openBlank();
    expect(textOfHtml(s.render())).not.toContain('Τώρα πάτα Ctrl+V');
    s.press('Επικόλληση από Excel');
    expect(textOfHtml(draw(s))).toContain('Τώρα πάτα Ctrl+V: γεμίζει από το πρώτο κελί και κάτω.');
  });
});
