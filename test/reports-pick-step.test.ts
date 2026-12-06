// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step D (plan `designs/entypa-ux-2026-12-05/sxedio.md`, sections 4.2 and 4.3): the steps «Ποιους αφορά»
// and «Ποιοι μπαίνουν» on the screen. «Ποιους αφορά» = the kinds as large choices with a count. «Ποιοι μπαίνουν» shows
// only the conditions in use, each with its two answers and «Βγάλε»; «+ Πρόσθεσε όρο» opens the list of the others in the
// place of the step; the choices of a draw show only with «Τυχαίοι…»; the people are a tab of the paper pane.
// Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { REP_CONDS } from '../src/shared/reports';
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
// a new form from «Απλή λίστα», on «Ποιους αφορά»
const openKind = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  return session;
};
// the same form on «Ποιοι μπαίνουν»
const openPick = (): Session => { const s = openKind(); s.press('Επόμενο: Ποιοι μπαίνουν ›'); draw(s); return s; };
const labels = (out: string) => buttonsOf(out).filter(b => !b.disabled).map(b => b.label);
const question = (out: string) => textsIn(out, 'h2')[0];
// the names of the condition rows on the step
const condNames = (out: string) => [...flat(out).matchAll(/class="repick__name">(.*?)<\/span>/g)].map(m => textOfHtml(m[1]));
// the names read out of the buttons that have one (aria-label)
const named = (out: string) => buttonsOf(out).filter(b => !b.disabled && b.attrs['aria-label']).map(b => b.attrs['aria-label']);
const outButtons = (out: string) => named(out).filter(l => l.startsWith('Βγάλε τον όρο: '));
// the number in the tab «Ποιοι μπαίνουν (N)» of the paper pane
const tabCount = (out: string) => +(labels(out).find(l => /^Ποιοι μπαίνουν \(\d+\)$/.test(l)) || '').replace(/\D/g, '');
// «με κλήρωση από N που περνούν τους όρους» in the head of the people list
const pass = (out: string) => +((textOfHtml(out).match(/με κλήρωση από (\d+) που περνούν τους όρους/) || [])[1] || -1);
const say = (out: string) => textOfHtml((flat(out).match(/class="repick__cnt">(.*?)<\/p>/) || [])[1] || '');

describe('«Ποιους αφορά»: τα είδη ως μεγάλες επιλογές', () => {
  it('κάθε είδος λέει τι είναι μία γραμμή και πόσες έχει τη μέρα· το «Κενός πίνακας» είναι χωριστά, χωρίς αριθμό', () => {
    const out = openKind().render(), tiles = [...flat(out).matchAll(/class="repkind__tile( [^"]*)?"[^>]*>(.*?)<\/button>/g)];
    expect(question(out)).toBe('Ποιους αφορά το χαρτί;');
    expect(tiles).toHaveLength(7);
    const counted = tiles.filter(t => /<em>\d+ /.test(t[2]));
    expect(counted).toHaveLength(6);
    expect(textOfHtml(tiles[0][2])).toMatch(/^Στρατιώτες Μία γραμμή για κάθε στρατιώτη \d+ σε δύναμη$/);
    const blank = tiles.find(t => (t[1] || '').includes('repkind__tile--wide'));
    expect(textOfHtml(blank![2])).toMatch(/^Κενός πίνακας /);
    expect(blank![2]).not.toContain('<em>');
  });
  it('το είδος που ισχύει είναι σημειωμένο, και ένα πάτημα το αλλάζει', () => {
    const s = openKind();
    const pressed = (out: string) => [...flat(out).matchAll(/class="repkind__tile[^"]*" aria-pressed="true"[^>]*><b>(.*?)<\/b>/g)].map(m => m[1]);
    expect(pressed(s.render())).toEqual(['Στρατιώτες']);
    s.press(/^Στελέχη/);
    const out = draw(s);
    expect(pressed(out)).toEqual(['Στελέχη']);
    s.press('Επόμενο: Ποιοι μπαίνουν ›');
    expect(question(draw(s))).toBe('Ποια στελέχη μπαίνουν;');
  });
});

describe('«Ποιοι μπαίνουν»: μόνο οι όροι που χρησιμοποιείς', () => {
  it('χωρίς όρους το βήμα δεν έχει καμία γραμμή όρου: μία πρόταση, από πού, ποια μέρα, «+ Πρόσθεσε όρο», πόσοι', () => {
    const out = openPick().render(), text = textOfHtml(out);
    expect(question(out)).toBe('Ποιοι στρατιώτες μπαίνουν;');
    expect(condNames(out)).toEqual([]);
    expect(outButtons(out)).toEqual([]);
    expect(labels(out)).toContain('+ Πρόσθεσε όρο');
    expect(text).toContain('Τώρα δεν υπάρχει όρος: μπαίνουν όλοι.');
    for (const l of ['Σήμερα', 'Αύριο', 'Ρώτα κάθε φορά', 'Όλοι', 'Οι πρώτοι…', 'Τυχαίοι…']) expect(labels(out), l).toContain(l);
    expect(say(out)).toMatch(/^Μπαίνουν \d+ στρατιώτες, για σήμερα\.$/);
    // none of the old three-way filters is on the screen
    for (const c of REP_CONDS) expect(labels(out), c.yes).not.toContain(c.yes);
  });
  it('το «+ Πρόσθεσε όρο» δείχνει στη θέση του βήματος όλους τους όρους, καθέναν με τις δύο απαντήσεις του', () => {
    const s = openPick();
    s.press('+ Πρόσθεσε όρο');
    const out = draw(s), text = textOfHtml(out);
    expect(text).toContain('Πρόσθεσε όρο');
    expect(condNames(out)).toEqual(expect.arrayContaining(REP_CONDS.map(c => c.label)));
    expect(condNames(out)).toHaveLength(REP_CONDS.length);
    for (const c of REP_CONDS) { expect(labels(out), c.yes).toContain(c.yes); expect(labels(out), c.no).toContain(c.no); }
    expect(labels(out)).toContain('‹ Πίσω στους όρους');
    expect(labels(out)).not.toContain('+ Πρόσθεσε όρο');
    expect(labels(out)).not.toContain('Τυχαίοι…');
    expect(text).toContain('Το χαρτί σου');
    s.press('‹ Πίσω στους όρους');
    expect(condNames(draw(s))).toEqual([]);
  });
  it('ένα πάτημα σε μια απάντηση βάζει τον όρο στο βήμα, αλλάζει την πρόταση και τον αριθμό· ο όρος φεύγει από τη λίστα προσθήκης', () => {
    const s = openPick(), all = tabCount(s.render());
    s.press('+ Πρόσθεσε όρο'); draw(s);
    s.press('Απόντες');
    let out = draw(s);
    expect(condNames(out)).toEqual(['Παρών τη μέρα']);
    expect(outButtons(out)).toEqual(['Βγάλε τον όρο: Παρών τη μέρα']);
    expect(textOfHtml(out)).toMatch(/απόντες/i);
    expect(tabCount(out)).toBeLessThan(all);
    expect(say(out)).toBe('Μπαίνουν ' + tabCount(out) + ' στρατιώτες, για σήμερα.');
    s.press('+ Πρόσθεσε όρο'); out = draw(s);
    expect(condNames(out)).not.toContain('Παρών τη μέρα');
    expect(condNames(out)).toHaveLength(REP_CONDS.length - 1);
  });
  it('η απάντηση ενός όρου αλλάζει πάνω στη γραμμή του, και το «Βγάλε» τον βγάζει', () => {
    const s = openPick(), all = tabCount(s.render());
    s.press('+ Πρόσθεσε όρο'); draw(s);
    s.press('Απόντες'); const away = tabCount(draw(s));
    s.press('Παρόντες');
    let out = draw(s);
    expect(condNames(out)).toEqual(['Παρών τη μέρα']);
    expect(tabCount(out)).toBe(all - away);
    s.press('Βγάλε τον όρο: Παρών τη μέρα'); out = draw(s);
    expect(condNames(out)).toEqual([]);
    expect(tabCount(out)).toBe(all);
    expect(textOfHtml(out)).toContain('Τώρα δεν υπάρχει όρος: μπαίνουν όλοι.');
  });
  it('η αναζήτηση της λίστας προσθήκης κρατά μόνο όσους ταιριάζουν, και λέει όταν δεν βρίσκει κανέναν', () => {
    const s = openPick();
    s.press('+ Πρόσθεσε όρο'); draw(s);
    s.type('οπλ', 'Ψάξε όρο');
    let out = draw(s);
    expect(condNames(out)).toEqual(['Όπλο']);
    s.type('ξψζ', 'Ψάξε όρο'); out = draw(s);
    expect(condNames(out)).toEqual([]);
    expect(textOfHtml(out)).toContain('Δεν βρέθηκε όρος με αυτό το όνομα.');
  });
});

describe('«Ποιοι μπαίνουν»: όροι με επιλογή από λίστα', () => {
  it('ο «Θάλαμος…» ανοίγει γραμμή με τους θαλάμους· ένας θάλαμος μικραίνει τον αριθμό· το «Βγάλε» τον αδειάζει', () => {
    const s = openPick(), all = tabCount(s.render());
    expect(labels(s.render()).some(l => /^Θ\d+$/.test(l))).toBe(false);
    s.press('+ Πρόσθεσε όρο'); draw(s);
    s.press('Θάλαμος…');
    let out = draw(s);
    const rooms = labels(out).filter(l => /^Θ\d+$/.test(l));
    expect(rooms.length).toBeGreaterThan(0);
    expect(outButtons(out)).toEqual(['Βγάλε τον όρο: Θάλαμος']);
    expect(tabCount(out)).toBe(all);
    s.press(rooms[0]); out = draw(s);
    expect(tabCount(out)).toBeLessThan(all);
    s.press('Βγάλε τον όρο: Θάλαμος'); out = draw(s);
    expect(tabCount(out)).toBe(all);
    expect(labels(out).some(l => /^Θ\d+$/.test(l))).toBe(false);
  });
});

describe('«Ποιοι μπαίνουν»: πόσοι, και οι άνθρωποι στη δεξιά στήλη', () => {
  it('οι επιλογές της κλήρωσης φαίνονται μόνο με «Τυχαίοι…», που ανοίγει και την καρτέλα «Ποιοι μπαίνουν»', () => {
    const s = openPick();
    let out = s.render();
    expect(textOfHtml(out)).not.toContain('Ίδιος αριθμός από κάθε θάλαμο');
    expect(labels(out)).not.toContain('⟳ Τράβηξε ξανά');
    s.press('Τυχαίοι…'); out = draw(s);
    const text = textOfHtml(out);
    for (const t of ['Ίδιος αριθμός από κάθε θάλαμο', 'Πρώτα όσοι βγήκαν λιγότερες φορές σε αυτό το έντυπο', 'Όχι όσοι βγήκαν τις τελευταίες']) expect(text, t).toContain(t);
    expect(labels(out)).toContain('⟳ Τράβηξε ξανά');
    expect(say(out)).toBe('Περνούν ' + pass(out) + '. Μπαίνουν ' + tabCount(out) + ' με κλήρωση, άλλοι κάθε φορά.');
    expect(tabCount(out)).toBeGreaterThan(0);
    expect(tabCount(out)).toBeLessThanOrEqual(10);
    expect(named(out).filter(l => l.startsWith('Άλλος τυχαίος αντί για '))).toHaveLength(tabCount(out));
  });
  it('η καρτέλα «Ποιοι μπαίνουν (Ν)» δείχνει τους ανθρώπους στη θέση του χαρτιού, και το «Το χαρτί σου» γυρίζει πίσω', () => {
    const s = openPick();
    let out = s.render();
    const n = tabCount(out);
    expect(n).toBeGreaterThan(0);
    expect(flat(out)).not.toContain('class="repwho"');
    s.press(/^Ποιοι μπαίνουν \(\d+\)$/); out = draw(s);
    expect(flat(out)).toContain('class="repwho"');
    expect(flat(out)).toContain('aria-label="Μπαίνουν: ' + n + '"');
    expect(named(out).some(l => l.startsWith('Ποτέ ο '))).toBe(true);
    s.press('Το χαρτί σου'); out = draw(s);
    expect(flat(out)).not.toContain('class="repwho"');
  });
  it('το «Περισσότερες επιλογές» κρατά τη σειρά, το «Πάντα μέσα», το «Ποτέ» και τη δεύτερη ομάδα όρων', () => {
    const out = openPick().render(), more = (flat(out).match(/<details class="repick__more">(.*?)<\/details>/) || [])[1] || '';
    const text = textOfHtml(more);
    for (const t of ['Περισσότερες επιλογές', 'Σειρά στο έντυπο', 'Πάντα μέσα', 'Ποτέ σε αυτό το έντυπο', '+ Ή άλλη ομάδα όρων', 'Μόνο όσα δηλώθηκαν τη μέρα του εντύπου']) expect(text, t).toContain(t);
  });
});

describe('«Ποιοι μπαίνουν»: ομάδες όρων (Ή)', () => {
  it('η δεύτερη ομάδα έχει δικούς της όρους και δικό της «+ Πρόσθεσε όρο»· ο θάλαμος ισχύει για όλες', () => {
    const s = openPick();
    s.press('+ Πρόσθεσε όρο'); draw(s);
    s.press('Με ιατρικό'); draw(s);
    s.press('+ Ή άλλη ομάδα όρων');
    let out = draw(s), text = textOfHtml(out);
    expect(text).toContain('μπαίνει όποιος περνά μία από τις ομάδες');
    expect(text).toContain('Ομάδα 1'); expect(text).toContain('Ομάδα 2');
    // the new group is open with the conditions of the one it was copied from
    expect(condNames(out)).toEqual(['Ιατρικό τη μέρα']);
    s.press('Βγάλε τον όρο: Ιατρικό τη μέρα'); draw(s);
    s.press('+ Πρόσθεσε όρο'); out = draw(s);
    expect(textOfHtml(out)).toContain('Πρόσθεσε όρο στην ομάδα 2');
    expect(textOfHtml(out)).toContain('ισχύουν για όλες τις ομάδες');
    s.press('Σε άδεια'); out = draw(s); text = textOfHtml(out);
    expect(condNames(out)).toEqual(['Άδεια τη μέρα']);
    expect(text).toContain('με ιατρικό');
    s.press('+ Πρόσθεσε όρο'); draw(s);
    s.press('Θάλαμος…'); out = draw(s);
    expect(textOfHtml(out)).toContain('Για όλες τις ομάδες');
  });
});
