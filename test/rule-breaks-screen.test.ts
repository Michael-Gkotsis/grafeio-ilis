// biome-ignore-all format: dense test lines, like the other screen tests
// Θέσεις που σπάνε κανόνα στην οθόνη «Υπηρεσίες»: μια πλήρης μέρα με θέσεις που σπάνε κανόνα δεν λέει «πλήρης ✓».
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { postsOf } from '../src/shared/rules';
import { GuardScreen } from '../src/renderer/screens/guard';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import * as H from './support/screens-harness';
import { textOfHtml } from './support/html';
import { BreaksDialog } from '../src/renderer/pages/guard/ui/BreaksDialog';
import { seatMap } from '../src/shared/rules';
import { loadWorld } from './support/behaviour';

vi.mock('react', async orig => (await import('./support/ssr-shims')).mockReactProbe(orig));
vi.mock('react-dom', async orig => (await import('./support/ssr-shims')).mockReactDom(orig));
vi.mock('react/jsx-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));
vi.mock('react/jsx-dev-runtime', async orig => (await import('./support/ssr-shims')).mockJsxRuntime(orig));

let world: H.World;
beforeAll(async () => { world = (await loadWorld()).world; });
const withDay = (guards: Record<string, number>): H.World => {
  const state = { ...world.state, guards: { ...world.state.guards, [H.TOMORROW]: guards } };
  return { ...world, state, store: { ...world.store, state } };
};
const page = (w: H.World) => textOfHtml(H.renderIn(w, 'guard', { guardDate: H.TOMORROW }, createElement(GuardScreen as never)));

describe('Υπηρεσίες: μέρα πλήρης αλλά με θέσεις που σπάνε κανόνα', () => {
  it('ένας στρατιώτης σε όλες τις θέσεις: ο τίτλος λέει «σπάνε κανόνα», όχι «πλήρης», και τα κουμπιά υπάρχουν', () => {
    const posts = postsOf(world.state.settings);
    const w = withDay(Object.fromEntries(posts.map(x => [x.k, world.state.people[0].id])));
    const k = ruleBreaks(w.state, [H.TOMORROW]).length;
    expect(k).toBeGreaterThan(0);
    const t = page(w);
    expect(t).toContain('Όλες οι ' + posts.length + ' θέσεις έχουν άτομο, αλλά ' + (k === 1 ? '1 σπάει κανόνα' : k + ' σπάνε κανόνα'));
    expect(t).not.toContain('Η μέρα είναι πλήρης');
    expect(t).toContain('Ξαναγέμισε αυτές τις ' + k);
    expect(t).toMatch(/Δες όλες από \d\d\/\d\d \(\d+\)/); // P-218 d: from the day the list starts, not «του μήνα»
    expect(t).toContain('⚠ ' + (k === 1 ? '1 σπάει κανόνα' : k + ' σπάνε κανόνα')); // η λωρίδα των ημερών
    expect(t).toContain('πλήρης · ⚠'); // κλειστή γραμμή / μπάρα
  });
  it('μέρα με κενές θέσεις: καμία αλλαγή, δεν λέει «σπάνε κανόνα»', () => {
    const t = page(withDay({}));
    expect(t).not.toContain('σπάνε κανόνα');
    expect(t).toContain('Λείπουν');
  });
  it('μέρα με κενές θέσεις και κάποιον εκτός δύναμης: η λίστα ανοίγει και από εδώ', () => {
    const k = postsOf(world.state.settings)[0].k;
    const w = withDay({ [k]: world.state.people[0].id });
    const people = w.state.people.map((p, i) => (i ? p : { ...p, active: false, outOn: H.TOMORROW }));
    const state = { ...w.state, people };
    const t = page({ ...w, state, store: { ...w.store, state } });
    expect(t).toContain('Λείπουν');
    expect(t).toContain('1 θέση θέλει άλλο άτομο.');
    expect(t).toMatch(/Δες όλες από \d\d\/\d\d \(\d+\)/);
  });
  it('η λίστα: τίτλος με το εύρος και τον αριθμό, μία γραμμή ανά θέση με «Πήγαινε», κουμπί για όλες', () => {
    const posts = postsOf(world.state.settings);
    const w = withDay(Object.fromEntries(posts.map(x => [x.k, world.state.people[0].id])));
    const month = ruleBreaks(w.state, [H.TOMORROW]);
    const G = { month, state: w.state, pm: seatMap(w.state), setBreaksOpen() {}, setDate() {}, setFold() {}, setPickK() {}, setTab() {}, refillBroken: async () => {} };
    const t = textOfHtml(H.renderIn(w, 'guard', {}, createElement(BreaksDialog as never, { G })));
    expect(t).toContain('Θέσεις που σπάνε κανόνα · ');
    expect(t).toContain(' έως ');
    expect(t).toContain(' · ' + month.length);
    expect(t.split('Πήγαινε').length - 1).toBe(month.length);
    expect(t).toContain('Ξαναγέμισε τις ' + month.length + ' θέσεις');
    expect(t).toContain(month[0].why);
  });
  it('οι θέσεις της σημερινής μέρας δεν είναι τικαρισμένες και έχουν σημείωση (P-218 b)', () => {
    const posts = postsOf(world.state.settings);
    const w = withDay(Object.fromEntries(posts.map(x => [x.k, world.state.people[0].id])));
    const month = ruleBreaks(w.state, [H.TOMORROW]);
    const mk = (today: string) => ({ month, state: w.state, pm: seatMap(w.state), today, setBreaksOpen() {}, setDate() {}, setFold() {}, setPickK() {}, setTab() {}, refillBroken: async () => {} });
    const isToday = textOfHtml(H.renderIn(w, 'guard', {}, createElement(BreaksDialog as never, { G: mk(H.TOMORROW) })));
    expect(isToday).toContain('σήμερα: το χαρτί έχει ήδη τυπωθεί');
    expect(isToday).toContain('Ξαναγέμισε τις 0 από ' + month.length + ' θέσεις');
    const other = textOfHtml(H.renderIn(w, 'guard', {}, createElement(BreaksDialog as never, { G: mk('2000-01-01') })));
    expect(other).not.toContain('σήμερα: το χαρτί');
    expect(other).toContain('Ξαναγέμισε τις ' + month.length + ' θέσεις');
  });
});
