// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step F (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.6, picture 09): the step «Πού
// βγαίνει». The name of the form at the whole width (never required: Michael 29/10), the four places as large choices
// with one sentence each, «Ένα χαρτί ή πολλά», and the rare choices behind «Περισσότερες επιλογές». First the words
// (pure), then the screen. Only made-up names.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { ReportsScreen } from '../src/renderer/screens/reports';
import { newForm } from '../src/shared/repPage';
import { OUT_CHOICES, outChoice, planLine, splitSay } from '../src/renderer/pages/reports/model/pageRows';
import { outText } from '../src/renderer/pages/reports/model/text';
import { defaultPick, type Report } from '../src/shared/reports';
import * as H from './support/screens-harness';
import { loadWorld, type BehaviourWorld } from './support/behaviour';
import { flat, textOfHtml, textsIn } from './support/html';
import { startSession, type Session } from './support/probe';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

const rep = (x: Partial<Report> = {}): Report => ({ id: 'r1', name: 'Αγγαρεία', tpl: 't1', kind: 'people', sheet: '', head: 1, cols: [], cells: [], pick: defaultPick(), sort: 'name', day: 'today', out: 'file', ...x });

describe('«Πού βγαίνει»: οι λέξεις', () => {
  it('τέσσερα μέρη, το καθένα με μία πρόταση', () => {
    expect(OUT_CHOICES.map(o => o.t)).toEqual(['Νέο αρχείο Excel', 'Μόνο εκτύπωση', 'Φύλλο στο Δυναμολόγιο', 'Φύλλο σε άλλο Excel…']);
    for (const o of OUT_CHOICES) expect(o.h.length, o.t).toBeGreaterThan(20);
  });
  it('ποιο από τα τέσσερα έχει το έντυπο τώρα', () => {
    expect(outChoice(rep())).toBe('file');
    expect(outChoice(rep({ out: 'print' }))).toBe('print');
    expect(outChoice(rep({ out: 'sheet', target: { to: 'people', sheet: '' } }))).toBe('people');
    expect(outChoice(rep({ out: 'sheet', target: { to: 'file', sheet: '', file: 'C:\\a\\b.xlsx' } }))).toBe('other');
    // a sheet with no target yet goes to the Δυναμολόγιο, as the save does
    expect(outChoice(rep({ out: 'sheet' }))).toBe('people');
  });
  it('«Ένα χαρτί ή πολλά»: τι δίνει κάθε επιλογή, με παράδειγμα για το {ΟΜΑΔΑ}', () => {
    expect(splitSay(rep())).toBe('Όλοι σε ένα φύλλο.');
    expect(splitSay(rep({ split: 'none' }))).toBe('Όλοι σε ένα φύλλο.');
    expect(splitSay(rep({ split: 'room' }))).toBe('Ένα φύλλο για κάθε θάλαμο, με το ίδιο πρότυπο. Βάλε {ΟΜΑΔΑ} σε ένα κελί του προτύπου για να γράφεται εκεί π.χ. «ΘΑΛΑΜΟΣ 3».');
    expect(splitSay(rep({ split: 'si', out: 'print' }))).toContain('Ένα φύλλο (και σελίδα στην εκτύπωση) για κάθε Σ.Ι.');
    expect(splitSay(rep({ split: 'sub' }))).toContain('«Α ΛΟΧΟΣ»');
  });
  it('όταν κανείς δεν περνά τους όρους και δεν υπάρχει πίνακας με αριθμούς, λέει ότι δεν βγαίνει χαρτί (όχι ότι φτιάχνεται αρχείο)', () => {
    const plan = 'Φτιάχνεται το αρχείο «Α.xlsx» στον φάκελο των Excel, και ανοίγει.';
    expect(planLine(plan, 12, false)).toBe(plan);
    expect(planLine(plan, 0, true)).toBe(plan);   // the table of numbers comes out with nobody in the list
    expect(planLine(plan, 0, false)).toBe('Τώρα κανείς δεν περνά τους όρους, άρα δεν βγαίνει χαρτί. Το έντυπο αποθηκεύεται κανονικά.');
  });
  it('το όνομα του φύλλου στις λέξεις της λίστας είναι όπως το γράφει η εφαρμογή: κεφαλαία χωρίς τόνους', () => {
    expect(outText(rep({ name: 'Ονομαστική θαλάμων', out: 'sheet', target: { to: 'people', sheet: '' } }))).toBe('φύλλο ΟΝΟΜΑΣΤΙΚΗ ΘΑΛΑΜΩΝ στο Δυναμολόγιο');
  });
});

let bw: BehaviourWorld;
beforeAll(async () => { bw = await loadWorld(); });
let session: Session | null = null;
afterEach(() => { session?.stop(); session = null; });
const draw = (s: Session): string => { s.render(); s.flushEffects(); return s.render(); };
const openOut = (): Session => {
  session?.stop();
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  session.press(/^.Πού βγαίνει$/); draw(session);
  return session;
};
// the four large choices: the name of each, and the one that is chosen
const tiles = (out: string) => [...((flat(out).match(/<section class="repout__where"[^>]*>(.*?)<\/section>/) || [])[1] || '').matchAll(/class="repkind__tile" aria-pressed="(true|false)"[^>]*><b>(.*?)<\/b><small>(.*?)<\/small>/g)]
  .map(m => ({ on: m[1] === 'true', name: textOfHtml(m[2]), say: textOfHtml(m[3]) }));
const help = (out: string) => textOfHtml((flat(out).match(/<div class="repout__name">.*?<span class="field__help">(.*?)<\/span>/) || [])[1] || '');
const foot = (out: string) => textOfHtml((flat(out).match(/class="repflow__say">(.*?)<\/span>/) || [])[1] || '');
const more = (out: string) => (flat(out).match(/<details class="repick__more">(.*?)<\/details>/) || [])[1] || '';
const checks = (html: string) => [...html.matchAll(/<label class="ui-checkrow"><input type="checkbox" class="ui-check"[^>]*>(.*?)<\/label>/g)].map(m => textOfHtml(m[1]));

describe('«Πού βγαίνει»: το όνομα και τα τέσσερα μέρη', () => {
  it('το βήμα ρωτά «Πώς το λες και πού βγαίνει;»· το όνομα είναι πρώτο και, όσο είναι κενό, λέει ποιο όνομα θα πάρει', () => {
    const s = openOut();
    let out = s.render();
    expect(textsIn(out, 'h2')[0]).toBe('Πώς το λες και πού βγαίνει;');
    expect(flat(out)).toMatch(/<div class="repout"><div class="repout__name">/);
    expect(help(out)).toMatch(/^Αν το αφήσεις κενό, θα το πω «.+»\.$/);
    s.type('Ονομαστική θαλάμων 3 και 7', 'Όνομα εντύπου'); out = draw(s);
    expect(help(out)).toBe('Με αυτό το βρίσκεις και στην αναζήτηση (Ctrl+K).');
    expect(textOfHtml((flat(out).match(/<h1 class="repflow__title">(.*?)<\/h1>/) || [])[1] || '')).toContain('Ονομαστική θαλάμων 3 και 7');
  });
  it('με κενό όνομα το αρχείο και το φύλλο λέγονται με το όνομα που θα πάρει το έντυπο, όχι «ΕΝΤΥΠΟ»', () => {
    const s = openOut();
    let out = s.render();
    const auto = (help(out).match(/θα το πω «(.+)»\.$/) || [])[1] || '';
    expect(auto).not.toBe('');
    const plan = () => textOfHtml((flat(out).match(/<ul class="rep-plan">(.*?)<\/ul>/) || [])[1] || '');
    expect(plan()).toContain('Φτιάχνεται το αρχείο «' + auto + ' ');
    expect(plan()).not.toContain('ΕΝΤΥΠΟ');
    s.press(/^Φύλλο στο Δυναμολόγιο/); out = draw(s);
    expect(textOfHtml((flat(out).match(/<p class="repout__sheet">(.*?)<\/p>/) || [])[1] || '')).toContain('Φύλλο «' + auto + '» στο Δυναμολόγιο');
    expect(plan()).not.toContain('ΕΝΤΥΠΟ');
  });
  it('τα τέσσερα μέρη είναι μεγάλες επιλογές με μία πρόταση· ένα νέο έντυπο βγαίνει σε νέο αρχείο Excel', () => {
    const out = openOut().render();
    const t = tiles(out);
    expect(t.map(x => x.name)).toEqual(['Νέο αρχείο Excel', 'Μόνο εκτύπωση', 'Φύλλο στο Δυναμολόγιο', 'Φύλλο σε άλλο Excel…']);
    expect(t.map(x => x.on)).toEqual([true, false, false, false]);
    expect(t.every(x => x.say.length > 20)).toBe(true);
    expect(foot(out)).toBe('Νέο αρχείο Excel.');
    // the old radio buttons are gone
    expect(flat(out)).not.toContain('type="radio"');
  });
  it('«Μόνο εκτύπωση» και «Φύλλο στο Δυναμολόγιο»: η επιλογή φαίνεται, και το φύλλο λέει το όνομά του όπως θα γραφτεί', () => {
    const s = openOut();
    s.type('Ονομαστική θαλάμων', 'Όνομα εντύπου'); draw(s);
    s.press(/^Μόνο εκτύπωση/);
    let out = draw(s);
    expect(tiles(out).map(x => x.on)).toEqual([false, true, false, false]);
    expect(foot(out)).toBe('Μόνο εκτύπωση.');
    expect(flat(out)).not.toContain('repout__sheet');
    s.press(/^Φύλλο στο Δυναμολόγιο/); out = draw(s);
    expect(tiles(out).map(x => x.on)).toEqual([false, false, true, false]);
    expect(textOfHtml((flat(out).match(/<p class="repout__sheet">(.*?)<\/p>/) || [])[1] || '')).toContain('Φύλλο «ΟΝΟΜΑΣΤΙΚΗ ΘΑΛΑΜΩΝ» στο Δυναμολόγιο');
    expect(foot(out)).toBe('Φύλλο ΟΝΟΜΑΣΤΙΚΗ ΘΑΛΑΜΩΝ στο Δυναμολόγιο.');
  });
  it('«Ένα χαρτί ή πολλά» έχει την τιμή του και μία πρόταση· ένα έντυπο στρατιωτών μπορεί να χωριστεί', () => {
    const out = flat(openOut().render());
    const split = (out.match(/<div class="repout__split">(.*?)<\/div>/) || [])[1] || '';
    expect(textOfHtml(split)).toContain('Ένα χαρτί ή πολλά');
    expect(textOfHtml(split)).toContain('Όλοι σε ένα φύλλο.');
  });
  it('«Περισσότερες επιλογές»: τα χαρτιά της μέρας και τα σταθερά γράμματα· το όνομα του φύλλου και η ενημέρωση μόνο για φύλλο', () => {
    const s = openOut();
    let out = s.render();
    expect(textOfHtml(more(out))).toContain('Περισσότερες επιλογές');
    expect(checks(more(out)).map(x => x.slice(0, 26))).toEqual(['Βγαίνει και από «Τα χαρτιά', 'Σταθερό μέγεθος γραμμάτων']);
    expect(more(out)).not.toContain('id="o-sheet"');
    s.press(/^Φύλλο στο Δυναμολόγιο/); out = draw(s);
    expect(more(out)).toContain('id="o-sheet"');
    expect(checks(more(out)).at(-1)).toBe('Ενημερώνεται μόνο του μετά από κάθε αλλαγή');
  });
  it('ό,τι είναι αναμμένο στις «Περισσότερες επιλογές» φαίνεται στην κλειστή γραμμή τους', () => {
    const s = openOut();
    const sum = (out: string) => textOfHtml((more(out).match(/<summary>.*?<span class="muted">(.*?)<\/span>/) || [])[1] || '');
    expect(sum(s.render())).toBe('χαρτιά της μέρας, σταθερά γράμματα');
    s.press('Σταθερό μέγεθος γραμμάτων', { prop: 'onChange', event: { target: { checked: true } } as never });
    expect(sum(draw(s))).toBe('Τώρα: σταθερά γράμματα');
  });
  it('το βήμα λέει με απλά λόγια τι θα γίνει με «Αποθήκευση και Βγάλε»', () => {
    const text = textOfHtml(flat(openOut().render()));
    expect(text).toContain('Τι θα γίνει με «Αποθήκευση και Βγάλε»');
    expect(text).toMatch(/\d+ άτομα, για σήμερα\./);
  });
});
