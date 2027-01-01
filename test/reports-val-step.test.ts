// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step E (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.4): «Πίνακας με αριθμούς» on the
// screen. A row of the list has its text, how its number is made and the number of the day; a press opens ONE row
// with its fields; the rare parts are behind «Περισσότερα»; the old name «Πίνακας τιμών» is gone. Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { newForm } from '../src/shared/repPage';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml, textsIn } from './support/html';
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
const openVals = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  session.press('Επόμενο: Ποιοι μπαίνουν ›'); draw(session);
  session.press('Επόμενο: Στήλες ›'); draw(session);
  // a form with one table: the «+» buttons are on «Η σελίδα»; the new table opens on «Στήλες»
  session.press('Επόμενο: Η σελίδα ›'); draw(session);
  session.press('+ Πίνακας με αριθμούς'); draw(session);
  return session;
};
const named = (out: string) => buttonsOf(out).filter(b => b.attrs['aria-label']).map(b => b.attrs['aria-label']);
// the rows of the list: text, how the number is made (a closed row only), the number of the day
const rows = (out: string) => [...flat(out).matchAll(/<button type="button" class="repcols__row" aria-expanded="(true|false)"[^>]*>(.*?)<\/button>/g)]
  .map(m => ({ open: m[1] === 'true', name: textOfHtml((m[2].match(/<b>(.*?)<\/b>/) || [])[1] || ''), how: textOfHtml((m[2].match(/<small[^>]*>(.*?)<\/small>/) || [])[1] || ''), num: textOfHtml((m[2].match(/class="repvals__n"[^>]*>(.*?)<\/span>/) || [])[1] || '') }));
const count = (out: string) => textOfHtml((flat(out).match(/class="repcols__foot">.*?<span class="note">(.*?)<\/span>/) || [])[1] || '');
const foot = (out: string) => textOfHtml((flat(out).match(/class="repflow__say">(.*?)<\/span>/) || [])[1] || '');
const sum = (out: string) => textOfHtml((flat(out).match(/class="repvals__sum muted">(.*?)<\/small>/) || [])[1] || '');
// the parts behind «Περισσότερα» of the open row
const more = (out: string) => (flat(out).match(/<details class="repick__more repvals__more"([^>]*)>(.*?)<\/details>/) || []).slice(1, 3);

describe('«Πίνακας με αριθμούς»: μία γραμμή για κάθε αριθμό', () => {
  it('ένας νέος πίνακας έχει μία κλειστή γραμμή με τον αριθμό της μέρας· η σελίδα μιλά για αριθμούς', () => {
    const out = openVals().render();
    expect(textsIn(out, 'h2')[0]).toBe('Ποιους αριθμούς γράφει ο πίνακας;');
    const r = rows(out);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ open: false, name: '(χωρίς κείμενο ακόμα)' });
    expect(r[0].how.length).toBeGreaterThan(3);
    expect(r[0].num).toMatch(/^\d+$/);
    expect(count(out)).toBe('1 γραμμή. Χωράνε ως 30.');
    expect(foot(out)).toBe('Πίνακας με αριθμούς: 1 γραμμή.');
    // no field of a row shows before the user opens one
    expect(flat(out)).not.toContain('aria-label="Κείμενο της γραμμής');
  });
  it('το παλιό όνομα και οι παλιές λέξεις δεν υπάρχουν πια στο βήμα', () => {
    const s = openVals();
    s.press(/^\(χωρίς κείμενο/);
    const text = textOfHtml(flat(draw(s)));
    expect(text).not.toMatch(/[Ππ]ίνακ\S* τιμών|πινάκων τιμών/);
    expect(text).not.toContain('+ Όρος');
    expect(text).not.toContain('Φίλτρο');
    expect(text).toContain('+ Πίνακας με αριθμούς');
  });
  it('ένα πάτημα ανοίγει τη γραμμή: κείμενο, από πού βγαίνει ο αριθμός, οι μετρήσεις του και το αποτέλεσμα της μέρας', () => {
    const s = openVals();
    s.press(/^\(χωρίς κείμενο/); draw(s);
    s.type('ΑΠΟΝΤΕΣ', 'Κείμενο της γραμμής 1');
    let out = draw(s);
    expect(rows(out)[0]).toMatchObject({ open: true, name: 'ΑΠΟΝΤΕΣ', how: '' });
    expect(flat(out)).toContain('aria-label="Από πού βγαίνει ο αριθμός της γραμμής 1"');
    expect(flat(out)).toContain('aria-label="Μέτρηση 1"');
    const n = rows(out)[0].num;
    expect(sum(out)).toMatch(new RegExp(' = ' + n + ' · για \\d\\d/\\d\\d/\\d{4}, \\d\\d:\\d\\d$'));
    s.press('− Αφαίρεσε');
    out = draw(s);
    expect(flat(out)).toContain('aria-label="Πρόσημο της μέτρησης 2: μείον"');
    expect(sum(out)).toContain(' − ');
    // the same people are counted and taken out: nobody is left
    expect(rows(out)[0].num).toBe('0');
  });
  it('«+ Πρόσθεσε αριθμό» και «+ Δική μου τιμή» βάζουν μια γραμμή στο τέλος, ανοιχτή· μόνο μία γραμμή είναι ανοιχτή', () => {
    const s = openVals();
    s.press('+ Πρόσθεσε αριθμό'); draw(s);
    s.press('Δικός μου υπολογισμός');
    let out = draw(s);
    expect(rows(out).map(r => r.open)).toEqual([false, true]);
    s.press('+ Δική μου τιμή'); draw(s);
    s.type('ΟΧΗΜΑΤΑ', 'Κείμενο της γραμμής 3'); draw(s);
    s.type('12', 'Δική σου τιμή της γραμμής 3');
    out = draw(s);
    expect(rows(out).map(r => r.open)).toEqual([false, false, true]);
    expect(rows(out)[2]).toMatchObject({ name: 'ΟΧΗΜΑΤΑ', num: '12' });
    expect(textOfHtml(flat(out))).toContain('Γράφεται ως αριθμός: 12');
    expect(flat(out)).not.toContain('aria-label="Μέτρηση 1"');
    s.press(/^ΟΧΗΜΑΤΑ/);
    out = draw(s);
    expect(rows(out)[2]).toEqual({ open: false, name: 'ΟΧΗΜΑΤΑ', how: 'Τιμή που γράφεις εσύ', num: '12' });
    expect(count(out)).toBe('3 γραμμές. Χωράνε ως 30.');
    expect(foot(out)).toBe('Πίνακας με αριθμούς: 3 γραμμές.');
  });
  it('μια γραμμή που μετρά η εφαρμογή γίνεται «Τον γράφω εγώ» και πίσω, χωρίς να χάσει τις μετρήσεις της', () => {
    const s = openVals();
    s.press(/^\(χωρίς κείμενο/); draw(s);
    const before = rows(draw(s))[0].num;
    s.press('Τον γράφω εγώ');
    let out = draw(s);
    expect(rows(out)[0].num).toBe('—');
    expect(flat(out)).toContain('aria-label="Δική σου τιμή της γραμμής 1"');
    s.press('Τον μετρά η εφαρμογή');
    out = draw(s);
    expect(rows(out)[0].num).toBe(before);
    expect(flat(out)).toContain('aria-label="Μέτρηση 1"');
  });
  it('το ▲ ανεβάζει τη γραμμή και η ανοιχτή γραμμή την ακολουθεί· η πρώτη δεν ανεβαίνει, η τελευταία δεν κατεβαίνει', () => {
    const s = openVals();
    s.press(/^\(χωρίς κείμενο/); draw(s);
    s.type('ΠΡΩΤΗ', 'Κείμενο της γραμμής 1'); draw(s);
    s.press('+ Δική μου τιμή'); draw(s);
    s.type('ΔΕΥΤΕΡΗ', 'Κείμενο της γραμμής 2'); draw(s);
    s.press('Πιο πάνω η γραμμή 2');
    const out = draw(s);
    expect(rows(out).map(r => r.name)).toEqual(['ΔΕΥΤΕΡΗ', 'ΠΡΩΤΗ']);
    expect(rows(out).map(r => r.open)).toEqual([true, false]);
    const off = buttonsOf(out).filter(b => b.disabled).map(b => b.attrs['aria-label']);
    expect(off).toEqual(expect.arrayContaining(['Πιο πάνω η γραμμή 1', 'Πιο κάτω η γραμμή 2']));
  });
  it('το «Σβήσε τη γραμμή» τη βγάζει· η τελευταία γραμμή δεν σβήνεται και το κουμπί λέει γιατί', () => {
    const s = openVals();
    s.press('+ Δική μου τιμή'); draw(s);
    s.type('ΔΕΥΤΕΡΗ', 'Κείμενο της γραμμής 2'); draw(s);
    s.press(/^\(χωρίς κείμενο/); draw(s);
    s.press('Σβήσε τη γραμμή 1');
    let out = draw(s);
    expect(rows(out).map(r => r.name)).toEqual(['ΔΕΥΤΕΡΗ']);
    expect(rows(out).some(r => r.open)).toBe(false);
    s.press(/^ΔΕΥΤΕΡΗ/);
    out = draw(s);
    const del = buttonsOf(out).find(b => b.attrs['aria-label'] === 'Σβήσε τη γραμμή 1')!;
    expect(del.disabled).toBe(true);
    expect(del.attrs['data-tip']).toBe('Ο πίνακας θέλει τουλάχιστον μία γραμμή');
  });
});

describe('«Πίνακας με αριθμούς»: τα σπάνια είναι πίσω από «Περισσότερα»', () => {
  it('η μορφή του αριθμού, η άλλη μέρα και ώρα και η ετικέτα του Excel είναι μέσα στο «Περισσότερα» της ανοιχτής γραμμής', () => {
    const s = openVals();
    s.press(/^\(χωρίς κείμενο/);
    const out = draw(s);
    const [attrs, body] = more(out);
    expect(attrs).not.toContain('open');
    expect(textOfHtml(body)).toContain('Περισσότερα');
    expect(body).toContain('aria-label="Μορφή τιμής της γραμμής 1"');
    expect(textOfHtml(body)).toContain('Μέτρα τη γραμμή για άλλη μέρα');
    expect(textOfHtml(body)).toContain('Ετικέτα στο Excel');
    // outside the fold the open row has none of them
    expect(flat(out).replace(/<details class="repick__more repvals__more".*?<\/details>/, '')).not.toContain('Ετικέτα στο Excel');
  });
  it('δύο γραμμές με την ίδια ετικέτα: η κλειστή γραμμή το λέει, και το «Περισσότερα» της ανοίγει μόνο του', () => {
    const s = openVals();
    s.press(/^\(χωρίς κείμενο/); draw(s);
    s.type('ΠΑΡΟΝΤΕΣ', 'Κείμενο της γραμμής 1'); draw(s);
    s.press('+ Πρόσθεσε αριθμό'); draw(s);
    s.press('Δικός μου υπολογισμός'); draw(s);
    s.type('ΠΑΡΟΝΤΕΣ', 'Κείμενο της γραμμής 2');
    let out = draw(s);
    expect(more(out)[0]).toContain('open');
    expect(textOfHtml(more(out)[1])).toContain('υπάρχει ήδη σε άλλη γραμμή');
    s.press(/^ΠΑΡΟΝΤΕΣ/, { index: 1 });
    out = draw(s);
    expect(rows(out).some(r => /υπάρχει ήδη σε άλλη γραμμή/.test(r.how))).toBe(true);
  });
  it('η στιγμή της μέτρησης και το μέγεθος του πίνακα είναι στις «Περισσότερες επιλογές»· ο πίνακας σβήνεται με ένα κουμπί', () => {
    const out = openVals().render();
    const m = flat(out).match(/<details class="repick__more">(.*?)<\/details>/g) || [];
    const tableMore = m.find(x => x.includes('Περισσότερες επιλογές')) || '';
    expect(textOfHtml(tableMore)).toContain('Στιγμή μέτρησης');
    expect(textOfHtml(tableMore)).toContain('Μέγεθος και θέση στο χαρτί');
    expect(named(out)).toContain('Σβήσε τον πίνακα με αριθμούς');
    expect(flat(out)).toContain('Τίτλος πάνω από τον πίνακα');
  });
});
