// biome-ignore-all format: dense test code, one line per check
// A table of records on the screens of «Έντυπα»: «Ποιους αφορά» offers the things in three groups with their counts,
// «Ποια μπαίνουν» has the sentence, the days, the conditions and the order, «Στήλες» opens with the columns of the
// thing, and the switch back to a list leaves nothing behind. Only made-up names.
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
const openKind = (): Session => {
  session = startSession(() => H.renderIn(bw.world, 'reports', newForm({}), createElement(ReportsScreen as never), {}, {}));
  session.render(); session.flushEffects();
  session.press(/^Απλή λίστα/); draw(session);
  return session;
};
const question = (out: string) => textsIn(out, 'h2')[0];
const things = (out: string) => [...flat(out).matchAll(/class="repkind__thing"[^>]*><b>(.*?)<\/b><em>(\d+)<\/em>/g)].map(m => ({ name: textOfHtml(m[1]), n: +m[2] }));
const labels = (out: string) => buttonsOf(out).filter(b => !b.disabled).map(b => b.label);

describe('a table of records on the screens', () => {
  it('«Ποιους αφορά» has three groups; a thing of a kind of list is not there a second time', () => {
    const out = openKind().render();
    expect(textsIn(out, 'h3').slice(0, 3)).toEqual(['Άτομα', 'Καταστάσεις και υπηρεσίες', 'Υλικό και γραφείο']);
    const names = things(out).map(t => t.name);
    expect(names).toContain('Εξοδούχοι');
    for (const covered of ['Στελέχη', 'Καταστάσεις', 'Κινήσεις όπλων']) expect(names).not.toContain(covered);
    expect(new Set(names).size).toBe(names.length);
  });
  it('a thing goes through «Ποια μπαίνουν» and «Στήλες» with its own words, and back to a list', () => {
    const s = openKind();
    const first = things(s.render()).find(t => t.name === 'Εξοδούχοι')!;
    s.press(/^Εξοδούχοι/);
    const kind = draw(s);
    expect(textOfHtml(kind)).not.toContain('Κενός πίνακας.');
    s.press(/^Επόμενο: Ποι\S+ μπαίνουν/);
    const pick = draw(s), text = textOfHtml(pick);
    expect(question(pick)).toMatch(/^Ποι\S+ \S+ μπαίνουν;$/);
    expect(text).toContain('Για ποιες μέρες στο χαρτί');
    expect(text).toContain('Σειρά');
    expect(labels(pick)).toContain('+ Όρος');
    expect(labels(pick).some(l => l.endsWith('μπαίνουν (' + first.n + ')'))).toBe(true);
    s.press(/^Επόμενο: Στήλες/);
    const cols = draw(s);
    expect(textOfHtml(cols)).toContain('Α/Α');
    expect(labels(cols)).toContain('+ Πρόσθεσε στήλη');
    // the same list of columns as for soldiers: groups, search, the hand columns last
    s.press('+ Πρόσθεσε στήλη');
    const add = draw(s);
    expect(textsIn(add, 'h4').at(-1)).toBe('Άλλα');
    expect(labels(add)).toEqual(expect.arrayContaining(['‹ Πίσω στις στήλες', 'Κενή στήλη', 'Συνδυασμός στοιχείων']));
    s.press('Κενή στήλη');
    expect(textOfHtml(draw(s))).toContain('Έβαλες «Κενή στήλη»');
    s.press('‹ Πίσω στις στήλες');
    draw(s);
    s.press(/Ποιους αφορά$/);
    draw(s);
    s.press(/^Στρατιώτες/);
    const back = draw(s);
    expect(flat(back)).not.toContain('class="repkind__thing" aria-pressed="true"');
    s.press('Επόμενο: Ποιοι μπαίνουν ›');
    expect(question(draw(s))).toBe('Ποιοι στρατιώτες μπαίνουν;');
  });
});
