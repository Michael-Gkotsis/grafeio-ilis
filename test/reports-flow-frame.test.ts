// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step C (plan `designs/entypa-ux-2026-12-05/sxedio.md`, sections 4 and 4.7): the frame of «Νέο έντυπο».
// The page opens on «Αρχή» (three ways to start), then one question per step with a line of steps and a bar at the bottom;
// the user moves freely between the steps; the last step «Έλεγχος» says the form in words and holds the save of a new
// form; a ready example and a saved form open on «Έλεγχος». Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { editForm, newForm } from '../src/shared/repPage';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml, textsIn } from './support/html';
import { settle, startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const open = (params: Record<string, unknown> = newForm({})): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', params, createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  return session;
};
const draw = (s: Session): string => { s.render(); s.flushEffects(); return s.render(); };
const labels = (out: string) => buttonsOf(out).filter(b => !b.disabled).map(b => b.label);
const question = (out: string) => textsIn(out, 'h2')[0];
// the names in the line of steps, without the number or the sign; ` *` marks the open step
const stepLine = (out: string) => [...flat(out).matchAll(/class="repflow__step( [^"]*)?"[^>]*>(.*?)<\/button>/g)].map(m => textOfHtml(m[2].replace(/<span.*?<\/span>/, '')) + ((m[1] || '').includes('is-on') ? ' *' : ''));
const NAMES = ['Ποιους αφορά', 'Ποιοι μπαίνουν', 'Στήλες', 'Η σελίδα', 'Πού βγαίνει', 'Έλεγχος'];
const SAVES = ['Αποθήκευση', 'Αποθήκευση και Βγάλε'];

describe('Νέο έντυπο: η «Αρχή»', () => {
  it('μία ερώτηση και τρεις τρόποι να ξεκινήσεις· ούτε βήματα, ούτε αποθήκευση ακόμα', () => {
    const out = open().render(), text = textOfHtml(out);
    expect(out).toContain('class="rep-page"');
    expect(question(out)).toBe('Από πού θέλεις να ξεκινήσεις;');
    for (const group of ['Από ένα έτοιμο υπόδειγμα', 'Από την αρχή', 'Έχω ήδη το έντυπο σε Excel']) expect(text, group).toContain(group);
    expect(labels(out).filter(l => /^(Απλή λίστα|Κενός πίνακας)/.test(l))).toHaveLength(2);
    expect(labels(out)).toContain('Διάλεξε αρχείο…');
    expect(stepLine(out)).toEqual([]);
    expect(labels(out).filter(l => SAVES.includes(l) || /^Επόμενο|^Συνέχισε/.test(l))).toEqual([]);
    expect(text).toContain('Νέο έντυπο');
  });
  it('μια αρχή ανοίγει το «Ποιους αφορά» με τα έξι βήματα και το «Επόμενο» με το όνομα του επόμενου βήματος', () => {
    const s = open();
    s.press(/^Απλή λίστα/);
    const out = draw(s);
    expect(question(out)).toBe('Ποιους αφορά το χαρτί;');
    expect(stepLine(out)).toEqual(['Ποιους αφορά *', ...NAMES.slice(1)]);
    expect(labels(out)).toContain('Επόμενο: Ποιοι μπαίνουν ›');
    expect(textOfHtml(out)).toContain('Δεν έχει αποθηκευτεί ακόμα');
    expect(textOfHtml(out)).toContain('Το χαρτί σου');
  });
});

describe('Νέο έντυπο: τα βήματα', () => {
  it('το «Επόμενο» περνά από όλα τα βήματα με τη σειρά· η αποθήκευση ενός νέου εντύπου είναι στον «Έλεγχο»', () => {
    const s = open();
    s.press(/^Απλή λίστα/);
    const seen: string[] = [];
    let out = draw(s);
    for (const next of NAMES.slice(1)) {
      seen.push(question(out));
      expect(labels(out).filter(l => SAVES.includes(l)), next).toEqual([]);
      s.press('Επόμενο: ' + next + ' ›'); out = draw(s);
    }
    expect(seen).toEqual(['Ποιους αφορά το χαρτί;', 'Ποιοι στρατιώτες μπαίνουν;', 'Ποιες στήλες έχει ο πίνακας;', 'Πώς είναι η σελίδα;', 'Πώς το λες και πού βγαίνει;']);
    expect(question(out)).toBe('Δες το μια φορά και αποθήκευσέ το');
    expect(stepLine(out)[5]).toBe('Έλεγχος *');
    expect(labels(out).filter(l => SAVES.includes(l))).toEqual(SAVES);
    expect(labels(out).some(l => /^Επόμενο/.test(l))).toBe(false);
  });
  it('ο χρήστης πάει σε όποιο βήμα θέλει από τη γραμμή των βημάτων, και το «Πίσω» πάει ένα βήμα πίσω', () => {
    const s = open();
    s.press(/^Απλή λίστα/); draw(s);
    s.press(/^.Πού βγαίνει$/);
    let out = draw(s);
    expect(question(out)).toBe('Πώς το λες και πού βγαίνει;');
    s.press('‹ Πίσω'); out = draw(s);
    expect(question(out)).toBe('Πώς είναι η σελίδα;');
  });
  it('από το «Ποιους αφορά» το «Πίσω» δείχνει πάλι την «Αρχή», που λέει από πού ξεκίνησε και έχει «Συνέχισε»', () => {
    const s = open();
    s.press(/^Απλή λίστα/); draw(s);
    s.press('‹ Πίσω');
    const out = draw(s);
    expect(question(out)).toBe('Από πού θέλεις να ξεκινήσεις;');
    expect(textOfHtml(out)).toContain('Ξεκίνησες από:');
    s.press('Συνέχισε: Ποιους αφορά ›');
    expect(question(draw(s))).toBe('Ποιους αφορά το χαρτί;');
  });
});

describe('Νέο έντυπο: ο «Έλεγχος»', () => {
  const preset = (s: Session) => { s.press(/^Ονομαστική κατάσταση/); return draw(s); };
  it('ένα έτοιμο υπόδειγμα ανοίγει στον «Έλεγχο», με το έντυπο σε λόγια και την αποθήκευση', () => {
    const out = preset(open()), text = textOfHtml(out);
    expect(question(out)).toBe('Το υπόδειγμα είναι έτοιμο');
    for (const row of ['1 · Ποιους αφορά', '2 · Ποιοι μπαίνουν', '3 · Στήλες', '4 · Η σελίδα', '5 · Πού βγαίνει']) expect(text, row).toContain(row);
    expect(text).toContain('Όνομα «Ονομαστική κατάσταση». Νέο αρχείο Excel.');
    expect(labels(out).filter(l => SAVES.includes(l))).toEqual(SAVES);
    expect(labels(out)).toContain('Άλλαξε ποιοι μπαίνουν');
    expect(labels(out)).toContain('‹ Άλλο υπόδειγμα');
  });
  it('το «Άλλαξε» μιας γραμμής ανοίγει το βήμα της, και το «Πίσω στον έλεγχο» γυρίζει', () => {
    const s = open(); preset(s);
    s.press('Άλλαξε: Στήλες');
    let out = draw(s);
    expect(question(out)).toBe('Ποιες στήλες έχει ο πίνακας;');
    expect(labels(out)).toContain('‹ Πίσω στον έλεγχο');
    s.press('‹ Πίσω στον έλεγχο'); out = draw(s);
    expect(question(out)).toBe('Το υπόδειγμα είναι έτοιμο');
  });
  it('«Άλλο υπόδειγμα» δείχνει την «Αρχή»· μια άλλη αρχή αλλάζει το όνομα και ξεκινά τα βήματα από την αρχή', () => {
    const s = open(); preset(s);
    s.press('‹ Άλλο υπόδειγμα');
    expect(question(draw(s))).toBe('Από πού θέλεις να ξεκινήσεις;');
    s.press(/^Απλή λίστα/);
    const out = draw(s);
    expect(question(out)).toBe('Ποιους αφορά το χαρτί;');
    expect(textOfHtml(out)).not.toContain('Ονομαστική κατάσταση');
    // the user has not seen «Έλεγχος» with this start: the bar has no «Πίσω στον έλεγχο» and no save
    expect(labels(out)).not.toContain('‹ Πίσω στον έλεγχο');
    expect(labels(out).filter(l => SAVES.includes(l))).toEqual([]);
  });
  it('ένα αποθηκευμένο έντυπο ανοίγει στον «Έλεγχο» ως «Άλλαξε το έντυπο»· σε άλλο βήμα η μπάρα έχει και «Αποθήκευση»', async () => {
    const form = bw.world.state.settings.reports![0];
    const s = open(editForm(form.id));
    await settle(); await settle();
    let out = draw(s);
    expect(question(out)).toBe('Άλλαξε το έντυπο');
    expect(textOfHtml(out)).toContain('Αποθηκευμένο');
    expect(textOfHtml(out)).toContain('Όνομα «' + form.name + '».');
    expect(labels(out).filter(l => SAVES.includes(l))).toEqual(SAVES);
    s.press('Άλλαξε: Πού βγαίνει'); out = draw(s);
    expect(question(out)).toBe('Πώς το λες και πού βγαίνει;');
    // nothing changed yet: «Αποθήκευση» is there, closed, and says why
    const save = buttonsOf(out).find(b => b.label === 'Αποθήκευση');
    expect(save?.disabled).toBe(true);
  });
});
