// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step E (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.4): the step «Στήλες» of a form the
// app makes, on the screen. A column is one row (letter, heading, what it shows, width in a word, ▲ ▼); a press opens ONE
// row with its fields; «+ Πρόσθεσε στήλη» opens the fields in groups in the place of the step. Only made-up names.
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
const openCols = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  session.press('Επόμενο: Ποιοι μπαίνουν ›'); draw(session);
  session.press('Επόμενο: Στήλες ›'); draw(session);
  return session;
};
const labels = (out: string) => buttonsOf(out).filter(b => !b.disabled).map(b => b.label);
const named = (out: string) => buttonsOf(out).filter(b => b.attrs['aria-label']).map(b => b.attrs['aria-label']);
// the rows of the list: letter, heading, what it shows, width; an open row has only letter and heading
const rows = (out: string) => [...flat(out).matchAll(/<button type="button" class="repcols__row" aria-expanded="(true|false)"[^>]*>(.*?)<\/button>/g)]
  .map(m => ({ open: m[1] === 'true', parts: [...m[2].matchAll(/<(?:span class="repcols__[lw]"|b|small)>(.*?)<\/(?:span|b|small)>/g)].map(x => textOfHtml(x[1])) }));
const heads = (out: string) => rows(out).map(r => r.parts[1]);
const row = (letter: string) => new RegExp('^' + letter + '[^A-Za-z]');
const said = (out: string) => textOfHtml((flat(out).match(/<p class="note" role="status">(.*?)<\/p>/) || [])[1] || '');
const pressed = (out: string) => [...flat(out).matchAll(/class="ui-chip" aria-pressed="true"[^>]*>(.*?)<\/button>/g)].map(m => textOfHtml(m[1]));
const count = (out: string) => textOfHtml((flat(out).match(/class="repcols__foot">.*?<span class="note">(.*?)<\/span>/) || [])[1] || '');

describe('«Στήλες»: μία γραμμή για κάθε στήλη', () => {
  it('κάθε στήλη είναι μία κλειστή γραμμή: γράμμα, επικεφαλίδα, τι δείχνει, πλάτος με μια λέξη', () => {
    const out = openCols().render();
    expect(textsIn(out, 'h2')[0]).toBe('Ποιες στήλες έχει ο πίνακας;');
    expect(rows(out)).toEqual([
      { open: false, parts: ['A', 'Α/Α', 'Αύξων αριθμός', 'στενή'] },
      { open: false, parts: ['B', 'ΒΑΘΜΟΣ', 'Βαθμός', 'κανονική'] },
      { open: false, parts: ['C', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'Επώνυμο Όνομα', 'κανονική'] },
    ]);
    expect(count(out)).toBe('3 στήλες. Χωράνε ως 16.');
    // no field of a column shows before the user opens one
    expect(flat(out)).not.toContain('aria-label="Επικεφαλίδα στήλης');
    expect(named(out)).not.toContain('Σβήσε τη στήλη A');
  });
  it('ένα πάτημα ανοίγει τη στήλη με τα πεδία της· μόνο μία είναι ανοιχτή· δεύτερο πάτημα την κλείνει', () => {
    const s = openCols();
    s.press(row('B'));
    let out = draw(s);
    expect(rows(out).map(r => r.open)).toEqual([false, true, false]);
    expect(flat(out)).toContain('aria-label="Στοιχείο στήλης 2"');
    expect(flat(out)).toContain('aria-label="Επικεφαλίδα στήλης 2"');
    expect(flat(out)).toContain('aria-label="Πλάτος στήλης 2"');
    expect(named(out)).toContain('Σβήσε τη στήλη B');
    s.press(row('C'));
    out = draw(s);
    expect(rows(out).map(r => r.open)).toEqual([false, false, true]);
    expect(flat(out)).not.toContain('aria-label="Επικεφαλίδα στήλης 2"');
    s.press(row('C'));
    expect(rows(draw(s)).map(r => r.open)).toEqual([false, false, false]);
  });
  it('η επικεφαλίδα και το πλάτος αλλάζουν από την ανοιχτή γραμμή, και η γραμμή το λέει', () => {
    const s = openCols();
    s.press(row('C')); draw(s);
    s.type('ΟΝΟΜΑ ΚΑΙ ΕΠΩΝΥΜΟ', 'Επικεφαλίδα στήλης 3'); draw(s);
    s.press('Φαρδιά'); draw(s);
    s.press(row('C'));
    expect(rows(draw(s))[2].parts).toEqual(['C', 'ΟΝΟΜΑ ΚΑΙ ΕΠΩΝΥΜΟ', 'Επώνυμο Όνομα', 'φαρδιά']);
  });
  it('η γραμμή λέει την επικεφαλίδα όπως τη γράφει το χαρτί: κεφαλαία, ό,τι κι αν έγραψες', () => {
    const s = openCols();
    s.press(row('B')); draw(s);
    s.type('βαθμ. 2ης', 'Επικεφαλίδα στήλης 2'); draw(s);
    s.press(row('B'));
    expect(rows(draw(s))[1].parts[1]).toBe('ΒΑΘΜ. 2ης');
  });
  it('το ▲ ανεβάζει τη στήλη και η ανοιχτή γραμμή την ακολουθεί· η πρώτη δεν ανεβαίνει και η τελευταία δεν κατεβαίνει', () => {
    const s = openCols();
    s.press(row('C')); draw(s);
    s.press('Πιο πάνω η στήλη C');
    const out = draw(s);
    expect(heads(out)).toEqual(['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΒΑΘΜΟΣ']);
    expect(rows(out).map(r => r.open)).toEqual([false, true, false]);
    const off = buttonsOf(out).filter(b => b.disabled).map(b => b.attrs['aria-label']);
    expect(off).toEqual(expect.arrayContaining(['Πιο πάνω η στήλη A', 'Πιο κάτω η στήλη C']));
    expect(off).not.toContain('Πιο πάνω η στήλη B');
  });
  it('το «Σβήσε τη στήλη» τη βγάζει· η τελευταία στήλη δεν σβήνεται και το κουμπί λέει γιατί', () => {
    const s = openCols();
    s.press(row('B')); draw(s);
    s.press('Σβήσε τη στήλη B');
    let out = draw(s);
    expect(heads(out)).toEqual(['Α/Α', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ']);
    expect(rows(out).some(r => r.open)).toBe(false);
    s.press(row('A')); draw(s);
    s.press('Σβήσε τη στήλη A'); draw(s);
    s.press(row('A'));
    out = draw(s);
    const del = buttonsOf(out).find(b => b.attrs['aria-label'] === 'Σβήσε τη στήλη A')!;
    expect(del.disabled).toBe(true);
    expect(del.attrs['data-tip']).toBe('Χρειάζεται τουλάχιστον μία στήλη');
    expect(count(out)).toBe('1 στήλη. Χωράνε ως 16.');
  });
});

describe('«+ Πρόσθεσε στήλη»: τα πεδία σε ομάδες, στη θέση του βήματος', () => {
  const openAdd = (): Session => { const s = openCols(); s.press('+ Πρόσθεσε στήλη'); draw(s); return s; };
  it('η λίστα παίρνει τη θέση του βήματος: ομάδες με όνομα, οι στήλες που υπάρχουν είναι σημειωμένες, και «‹ Πίσω στις στήλες»', () => {
    const out = openAdd().render();
    expect(rows(out)).toEqual([]);
    // the old groups, then the sections of «Αναλύσεις» with another title («Οπλισμός» is joined)
    expect(textsIn(out, 'h4')).toEqual([
      'Ποιος είναι',
      'Επικοινωνία και προσωπικά',
      'Τι κάνει τη μέρα',
      'Οπλισμός',
      'Για γράψιμο με το χέρι',
      'Στοιχεία',
      'Υπηρεσίες',
      'Άδειες',
      'Ιατρικά',
      'Ποινές',
      'Κινήσεις',
      'Έξοδοι',
      'Θάλαμοι',
    ]);
    expect(pressed(out)).toEqual(['Α/Α', 'Βαθμός', 'Επώνυμο Όνομα']);
    expect(labels(out)).toEqual(expect.arrayContaining(['‹ Πίσω στις στήλες', 'Τηλέφωνο', 'Κενή στήλη', 'Δύο στοιχεία μαζί…']));
    expect(labels(out)).not.toContain('+ Πίνακας');
  });
  it('ένα πάτημα βάζει τη στήλη στο τέλος και το λέει· δεύτερο πάτημα στο ίδιο πεδίο δεν τη βάζει δύο φορές', () => {
    const s = openAdd();
    s.press('Τηλέφωνο');
    let out = draw(s);
    expect(said(out)).toBe('Έβαλες «Τηλέφωνο». Τώρα 4 στήλες.');
    expect(pressed(out)).toContain('Τηλέφωνο');
    s.press('Τηλέφωνο');
    out = draw(s);
    expect(said(out)).toBe('Το «Τηλέφωνο» είναι ήδη η στήλη D.');
    s.press('‹ Πίσω στις στήλες');
    out = draw(s);
    expect(heads(out)).toEqual(['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΤΗΛΕΦΩΝΟ']);
    // the new column is the open one: the user sees its fields and the paper marks it
    expect(rows(out).map(r => r.open)).toEqual([false, false, false, true]);
  });
  it('μια κενή στήλη ή ένα δικό σου κείμενο μπαίνει όσες φορές το πατήσεις', () => {
    const s = openAdd();
    s.press('Κενή στήλη'); draw(s);
    s.press('Κενή στήλη'); draw(s);
    s.press('Δικό μου κείμενο…');
    let out = draw(s);
    expect(said(out)).toBe('Έβαλες «Δικό μου κείμενο». Τώρα 6 στήλες.');
    expect(pressed(out)).not.toContain('Κενή στήλη');
    s.press('‹ Πίσω στις στήλες');
    out = draw(s);
    expect(rows(out).slice(3, 5).map(r => r.parts.slice(1))).toEqual([['ΥΠΟΓΡΑΦΗ', 'Κενή στήλη, για γράψιμο με το χέρι', 'κανονική'], ['ΥΠΟΓΡΑΦΗ', 'Κενή στήλη, για γράψιμο με το χέρι', 'κανονική']]);
    // the own text column is open with the field of its text
    expect(flat(out)).toContain('aria-label="Κείμενο σε κάθε γραμμή"');
  });
  it('η αναζήτηση κρατά μόνο ό,τι ταιριάζει, και λέει όταν δεν βρίσκει τίποτα', () => {
    const s = openAdd();
    s.type('όπλο', 'Ψάξε στήλη');
    let out = draw(s);
    expect(textsIn(out, 'h4')).toEqual(['Οπλισμός']);
    s.type('κάτι που δεν υπάρχει', 'Ψάξε στήλη');
    out = draw(s);
    expect(textsIn(out, 'h4')).toEqual([]);
    expect(textOfHtml(out)).toContain('Δεν βρέθηκε στήλη με αυτό το όνομα.');
  });
  it('στις 16 στήλες η λίστα δεν βάζει άλλη και το «+ Πρόσθεσε στήλη» λέει το όριο', () => {
    const s = openAdd();
    for (let i = 0; i < 13; i++) { s.press('Κενή στήλη'); draw(s); }
    let out = draw(s);
    expect(said(out)).toBe('Έβαλες «Κενή στήλη». Τώρα 16 στήλες.');
    expect(buttonsOf(out).find(b => b.label === 'Κενή στήλη')!.disabled).toBe(true);
    s.press('‹ Πίσω στις στήλες');
    out = draw(s);
    expect(rows(out)).toHaveLength(16);
    expect(count(out)).toBe('16 στήλες. Δεν χωράει άλλη.');
    const add = buttonsOf(out).find(b => b.label === '+ Πρόσθεσε στήλη')!;
    expect(add.disabled).toBe(true);
    expect(add.attrs['data-tip']).toBe('Ως 16 στήλες');
  });
});
