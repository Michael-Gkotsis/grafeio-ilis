// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step F (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.5, picture 08): the step «Η σελίδα»
// of a form the app makes. Every answer shows as a row with its value; «Άλλαξε» opens ONE row in its place; the two «+»
// buttons of a second table are here; the rare choices are behind «Περισσότερες επιλογές». First the words (pure), then
// the screen. Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { newForm } from '../src/shared/repPage';
import { blankBuild } from '../src/shared/reports';
import { PAGE_ROW, paperSay, sigsSay, titleSay, whereSay } from '../src/renderer/pages/reports/model/pageRows';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { buttonsOf, flat, textOfHtml, textsIn } from './support/html';
import { startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

describe('«Η σελίδα»: η τιμή κάθε γραμμής με λόγια', () => {
  const base = [{ art: 'Ο', title: 'ΛΟΧΙΑΣ' }, { art: 'Ο', title: 'ΔΙΟΙΚΗΤΗΣ', name: 'ΙΛΧΟΣ ΔΟΚΙΜΗΣ' }];
  it('ο τίτλος με τη θέση του, ή «Χωρίς τίτλο»', () => {
    expect(titleSay({ title: ' ΚΑΤΑΣΤΑΣΗ ' })).toBe('«ΚΑΤΑΣΤΑΣΗ», στο κέντρο');
    expect(titleSay({ title: 'ΚΑΤΑΣΤΑΣΗ', tta: 'left' })).toBe('«ΚΑΤΑΣΤΑΣΗ», αριστερά');
    expect(titleSay({ title: 'ΚΑΤΑΣΤΑΣΗ', tta: 'right' })).toBe('«ΚΑΤΑΣΤΑΣΗ», δεξιά');
    expect(titleSay({ title: '  ' })).toBe('Χωρίς τίτλο');
    // the row says the title as the paper writes it: capitals, an ordinal keeps its ending (rule 2)
    expect(titleSay({ title: 'Κατάσταση παρόντων 2ης διμοιρίας' })).toBe('«ΚΑΤΑΣΤΑΣΗ ΠΑΡΟΝΤΩΝ 2ης ΔΙΜΟΙΡΙΑΣ», στο κέντρο');
  });
  it('οι υπογραφές: οι κοινές των Ρυθμίσεων, δικές του εντύπου, ή καμία', () => {
    expect(sigsSay({}, { sig: 'list' }, base)).toBe('Όπως στις Ρυθμίσεις: Ο ΛΟΧΙΑΣ · Ο ΔΙΟΙΚΗΤΗΣ (ΙΛΧΟΣ ΔΟΚΙΜΗΣ)');
    expect(sigsSay({}, { sig: 'none' }, base)).toBe('Καμία');
    expect(sigsSay({ sigs: [{ art: 'Ο', title: 'ΓΡΑΦΕΑΣ' }] }, { sig: 'list' }, base)).toBe('Δικές του: Ο ΓΡΑΦΕΑΣ');
    // an empty own list = none (a file of the user: it takes out the signatures of the file)
    expect(sigsSay({ sigs: [] }, { sig: 'list' }, base)).toBe('Καμία');
  });
  it('το χαρτί και η θέση των πινάκων', () => {
    expect(paperSay(blankBuild())).toBe('Όρθιο · γράμματα ' + blankBuild().sz + ' · επικεφαλίδες γκρι');
    expect(paperSay({ land: true, sz: 10, fill: 'none' })).toBe('Οριζόντιο · γράμματα 10 · επικεφαλίδες λευκές');
    expect(paperSay({ land: false, sz: 12, fill: 'olive' })).toBe('Όρθιο · γράμματα 12 · επικεφαλίδες λαδί');
    expect(whereSay([['main'], ['b2']])).toBe('Ο ένας κάτω από τον άλλο');
    expect(whereSay([['main', 'b2']])).toBe('Κάποιοι πίνακες είναι δίπλα δίπλα');
    expect(Object.values(PAGE_ROW)).toEqual([0, 1, 2, 3]);
  });
});

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const draw = (s: Session): string => { s.render(); s.flushEffects(); return s.render(); };
const openPage = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  session.press(/^.Η σελίδα$/); draw(session);
  return session;
};
// the rows of «Η σελίδα»: the name, the value now, and if the row is open
const rows = (out: string) => [...((flat(out).match(/<ul class="reprows"[^>]*>(.*)<\/ul>/) || [])[1] || '').matchAll(/<li class="reprows__row( is-open)?">.*?<div class="reprows__txt"><b>(.*?)<\/b>(?:<span[^>]*>(.*?)<\/span>)?/g)]
  .map(m => ({ open: !!m[1], name: textOfHtml(m[2]), say: textOfHtml(m[3] || '') }));
const named = (out: string) => buttonsOf(out).filter(b => b.attrs['aria-label']).map(b => b.attrs['aria-label']);
const foot = (out: string) => textOfHtml((flat(out).match(/class="repflow__say">(.*?)<\/span>/) || [])[1] || '');
const switches = (out: string) => [...flat(out).matchAll(/<input type="checkbox" class="ui-switch" role="switch" aria-label="([^"]+)" aria-checked="(true|false)"/g)].map(m => [m[1], m[2] === 'true']);

describe('«Η σελίδα»: κάθε απάντηση είναι μια γραμμή με την τιμή της', () => {
  it('το βήμα ρωτά «Πώς είναι η σελίδα;» και δείχνει πέντε γραμμές, όλες κλειστές, με την τιμή τους', () => {
    const out = openPage().render();
    expect(textsIn(out, 'h2')[0]).toBe('Πώς είναι η σελίδα;');
    expect(textOfHtml(flat(out))).toContain('Όλα έχουν ήδη μια τιμή. Άλλαξε μόνο ό,τι θέλεις.');
    const r = rows(out);
    expect(r.map(x => x.name)).toEqual(['Τίτλος της σελίδας', 'Πάνω στη σελίδα', 'Υπογραφές', 'Χαρτί', 'Κι άλλος πίνακας στην ίδια σελίδα']);
    expect(r.every(x => !x.open)).toBe(true);
    expect(r[0].say).toMatch(/^«.+», στο κέντρο$/);
    expect(r[2].say).toMatch(/^Όπως στις Ρυθμίσεις: /);
    expect(r[3].say).toMatch(/^Όρθιο · γράμματα \d+ · επικεφαλίδες /);
    expect(textOfHtml(flat(out))).toContain('Τώρα έχει έναν πίνακα.');
    // no field of a row shows before the user opens one
    expect(flat(out)).not.toContain('id="b-title"');
    expect(named(out)).toEqual(expect.arrayContaining(['Άλλαξε: Τίτλος της σελίδας', 'Άλλαξε: Υπογραφές', 'Άλλαξε: Χαρτί']));
    // a form with one table has no row for the place of the tables
    expect(named(out)).not.toContain('Άλλαξε: Πού κάθεται κάθε πίνακας');
  });
  it('«Άλλαξε» ανοίγει τη γραμμή στη θέση της· ο τίτλος που γράφεις φαίνεται στη γραμμή και στην κάτω μπάρα', () => {
    const s = openPage();
    s.press('Άλλαξε: Τίτλος της σελίδας');
    let out = draw(s);
    expect(rows(out)[0].open).toBe(true);
    expect(flat(out)).toContain('id="b-title"');
    s.type('ΑΓΓΑΡΕΙΑ ΜΑΓΕΙΡΕΙΩΝ', 'Τίτλος της σελίδας'); out = draw(s);
    expect(rows(out)[0].say).toBe('«ΑΓΓΑΡΕΙΑ ΜΑΓΕΙΡΕΙΩΝ», στο κέντρο');
    expect(foot(out)).toMatch(/^Τίτλος «ΑΓΓΑΡΕΙΑ ΜΑΓΕΙΡΕΙΩΝ», /);
    s.press('Αριστερά'); out = draw(s);
    expect(rows(out)[0].say).toBe('«ΑΓΓΑΡΕΙΑ ΜΑΓΕΙΡΕΙΩΝ», αριστερά');
    s.type('', 'Τίτλος της σελίδας'); out = draw(s);
    expect(rows(out)[0].say).toBe('Χωρίς τίτλο');
    s.press('Κλείσε: Τίτλος της σελίδας'); out = draw(s);
    expect(rows(out)[0].open).toBe(false);
  });
  it('μόνο μία γραμμή είναι ανοιχτή: η επόμενη που ανοίγει κλείνει την προηγούμενη', () => {
    const s = openPage();
    s.press('Άλλαξε: Τίτλος της σελίδας'); draw(s);
    s.press('Άλλαξε: Χαρτί');
    const out = draw(s);
    expect(rows(out).filter(x => x.open).map(x => x.name)).toEqual(['Χαρτί']);
    expect(flat(out)).not.toContain('id="b-title"');
  });
  it('«Πάνω στη σελίδα»: δύο διακόπτες, αναμμένοι σε ένα νέο έντυπο· ο καθένας αλλάζει μόνος του', () => {
    const s = openPage();
    let out = s.render();
    expect(switches(out)).toEqual([['Κεφαλίδα μονάδας', true], ['Τόπος και ημερομηνία', true]]);
    s.press('Τόπος και ημερομηνία', { prop: 'onChange', event: { target: { checked: false } } as never }); out = draw(s);
    expect(switches(out)).toEqual([['Κεφαλίδα μονάδας', true], ['Τόπος και ημερομηνία', false]]);
    expect(foot(out)).not.toContain('ημερομηνία');
    expect(foot(out)).toContain('κεφαλίδα');
  });
  it('«Χαρτί»: όρθιο ή οριζόντιο, γράμματα, χρώμα επικεφαλίδων· η γραμμή λέει τη νέα τιμή', () => {
    const s = openPage();
    s.press('Άλλαξε: Χαρτί'); draw(s);
    s.press('Οριζόντια'); draw(s);
    s.press('10'); draw(s);
    s.press('Λαδί');
    const out = draw(s);
    expect(rows(out)[3].say).toBe('Οριζόντιο · γράμματα 10 · επικεφαλίδες λαδί');
    expect(foot(out)).toMatch(/οριζόντιο\.$/);
  });
  it('«Υπογραφές»: «Καμία» φαίνεται στη γραμμή και στην κάτω μπάρα· η επιλογή της επικεφαλίδας δεν είναι εδώ', () => {
    const s = openPage();
    s.press('Άλλαξε: Υπογραφές');
    let out = draw(s);
    const body = (flat(out).match(/<div class="reprows__body">(.*?)<\/li>/) || [])[1] || '';
    expect(body).not.toContain('id="rep-head"');
    expect(body).not.toContain('Θέσεις στο χαρτί');
    s.press('Καμία'); out = draw(s);
    expect(rows(out)[2].say).toBe('Καμία');
    expect(foot(out)).toContain('χωρίς υπογραφές');
  });
  it('«Περισσότερες επιλογές»: η επικεφαλίδα του εντύπου, «Θέσεις στο χαρτί…» και ο δρόμος για το Excel', () => {
    const out = flat(openPage().render());
    const more = (out.match(/<details class="repick__more">(.*?)<\/details>/) || [])[1] || '';
    expect(textOfHtml(more)).toContain('Περισσότερες επιλογές');
    expect(more).toContain('id="rep-head"');
    expect(buttonsOf(more).map(b => b.label)).toEqual(expect.arrayContaining(['Θέσεις στο χαρτί…', 'Άνοιξέ το στο Excel']));
  });
  it('με δύο πίνακες η σελίδα έχει και τη γραμμή «Πού κάθεται κάθε πίνακας», που ανοίγει τη διάταξη', () => {
    const s = openPage();
    s.press('+ Πίνακας'); draw(s);
    s.press(/^.Η σελίδα$/);
    let out = draw(s);
    expect(textOfHtml(flat(out))).toContain('Τώρα έχει 2 πίνακες.');
    expect(rows(out).at(-1)).toEqual({ open: false, name: 'Πού κάθεται κάθε πίνακας', say: 'Ο ένας κάτω από τον άλλο' });
    expect(flat(out)).not.toContain('class="rep-bands');
    s.press('Άλλαξε: Πού κάθεται κάθε πίνακας'); out = draw(s);
    expect(flat(out)).toContain('class="rep-bands');
  });
});
