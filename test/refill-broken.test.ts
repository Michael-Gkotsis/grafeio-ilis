// biome-ignore-all format: dense test lines, like the other tests of the duty rules
// «Ξαναγέμισε αυτές» (command refillBroken): αδειάζει και γεμίζει ΜΟΝΟ τις επιλεγμένες θέσεις, μία αναίρεση, δεν αλλάζει το παρελθόν.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Store } from '../src/main/shared/db/store';
import { apply } from '../src/shared/commands';
import { shortName, type AppState } from '../src/shared/domain';
import { ruleBreaks } from '../src/core/duty/ruleBreaks';
import { fakeState } from './fixtures';

const T = '2026-11-20', WED = '2026-12-02', THU = '2026-12-03';
const ctx = { today: T, newId: () => 'r1' };
const base = (guards: AppState['guards']): AppState => {
  const s = fakeState(30);
  return { ...s, people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1' })), guards };
};
const broken = () => base({ [WED]: { th1: 3, mg1: 5 }, [THU]: { th2: 3, th3: 7 } }); // 3: ανάπαυση την Πέμπτη

describe('refillBroken', () => {
  it('αλλάζει μόνο τις θέσεις που στάλθηκαν και βγάζει τον κανόνα που έσπαγε', () => {
    const s = broken();
    expect(ruleBreaks(s, [WED, THU]).map((x) => x.key)).toEqual(['th1', 'th2']);
    const r = apply(s, { t: 'refillBroken', seats: [{ date: THU, k: 'th2' }] }, ctx);
    expect(r.state.guards[THU].th2).toBeTruthy();
    expect(r.state.guards[THU].th2).not.toBe(3);
    expect(r.state.guards[THU].th3).toBe(7); // άλλη θέση της ίδιας μέρας: ίδια
    expect(r.state.guards[WED]).toEqual(s.guards[WED]); // άλλη μέρα: ίδια
    expect(ruleBreaks(r.state, [THU])).toEqual([]);
    expect(r.text).toMatch(/^Ξαναγέμισε 1 θέση\. .+ 03\/12: .+ αντί για .+\.$/); // P-218: names who changed
    expect(r.text).toContain(' αντί για ' + shortName(r.state.people.find((p) => p.id === 3)!));
  });
  it('πολλές μέρες μαζί, με το κείμενο «Ξαναγέμισαν N θέσεις.»', () => {
    const r = apply(broken(), { t: 'refillBroken', seats: [{ date: THU, k: 'th2' }, { date: WED, k: 'th1' }] }, ctx);
    expect(r.text).toMatch(/^Ξαναγέμισαν 2 θέσεις\. .+ 02\/12: .+ αντί για .+ · .+ 03\/12: .+ αντί για .+\.$/);
    expect(ruleBreaks(r.state, [WED, THU])).toEqual([]);
  });
  it('κανείς δεν μπορεί: η θέση μένει κενή και το κείμενο τη λέει', () => {
    const s0 = broken();
    const s = { ...s0, caps: Object.fromEntries(s0.people.map((p) => [p.id, { none: 'δοκιμή' }])) } as unknown as AppState;
    const r = apply(s, { t: 'refillBroken', seats: [{ date: THU, k: 'th2' }] }, ctx);
    expect(r.state.guards[THU].th2).toBeFalsy();
    expect(r.text).toMatch(/^Ξαναγέμισαν 0 θέσεις\. 1 έμεινε κενή \(Πέμ 03\/12 .*\): κανείς δεν μπορεί\.$/);
  });
  it('μέρα που πέρασε: αρνείται, και μια θέση που είναι ήδη κενή δεν μετρά', () => {
    expect(() => apply(broken(), { t: 'refillBroken', seats: [{ date: '2026-11-19', k: 'th1' }] }, ctx)).toThrow();
    expect(() => apply(broken(), { t: 'refillBroken', seats: [{ date: THU, k: 'th5' }] }, ctx)).toThrow();
  });
  it('μία αναίρεση τα επαναφέρει όλα', async () => {
    const s = broken();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gipl-'));
    const st = new Store(dir, path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
    await st.open();
    st.commit(s);
    const before = JSON.stringify(st.state.guards);
    const patch = st.commit(apply(s, { t: 'refillBroken', seats: [{ date: THU, k: 'th2' }, { date: WED, k: 'th1' }] }, ctx).state);
    expect(JSON.stringify(st.state.guards)).not.toBe(before);
    st.revert(patch);
    expect(JSON.stringify(st.state.guards)).toBe(before);
    st.close();
  });
  it('P-218 c: ονομάζει ως 5 θέσεις και μετά «και N ακόμα»', () => {
    const days = Array.from({ length: 8 }, (_, i) => '2026-12-' + String(2 + i).padStart(2, '0'));
    const s = base(Object.fromEntries(days.map((d) => [d, { th1: 3 }])));
    const seats = ruleBreaks(s, days).map((x) => ({ date: x.date, k: x.key }));
    expect(seats).toHaveLength(8); // the rest rule breaks both neighbours
    const r = apply(s, { t: 'refillBroken', seats }, ctx);
    expect(r.text.match(/ αντί για /g)).toHaveLength(5);
    expect(r.text).toMatch(/ · και \d+ ακόμα\.$/);
  });
});
