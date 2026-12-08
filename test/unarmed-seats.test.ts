// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Άοπλες θέσεις σε ένοπλη υπηρεσία (PR 7): PostDef.unarmed, editBlock, αυτόματη συμπλήρωση, όπλο, έντυπα
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { armedRows } from '../src/shared/armed';
import { blocksOf, buildPosts, type AppState } from '../src/shared/domain';
import { candidates, fieldValue, type DutyRow, type Report } from '../src/shared/reports';
import { capBlock, fillDay, postsOf, strictTier } from '../src/shared/rules';
import { fakeState } from './fixtures';

let seq = 0;
const D = '2026-10-14';
const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const run = (s: AppState, cmd: Command) => apply(s, cmd, ctx).state;
const AOPLO = [2, 4, 7];
// ΣΠΕΝ, ένοπλοι οπλοφύλακες, 3 με Σ.Ι. Ι3 ΑΟΠΛΟ, «Αυστηρά Άοπλοι» με σειρά μόνο «2ο-3ο νούμερο»
function base(strict = true): AppState {
  const s = fakeState(20);
  s.people = s.people.map(p => ({ ...p, si: AOPLO.includes(p.id) ? 'Ι3 ΑΟΠΛΟ' : 'Ι1', weapon: String(100 + p.id) }));
  return { ...s, rules: { ...s.rules, strictUnarmed: strict, strictOrder: ['mid'] }, settings: { ...s.settings, phase: 'spen', blocksSpen: s.settings.blocksSpen.map(b => (b.kind === 'op' ? { ...b, armed: true } : b)) } };
}
const withChips = (s: AppState, id: string, unarmed: string[]) => run(s, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, unarmed });
const seat = (s: AppState, k: string) => postsOf(s.settings).find(x => x.k === k)!;

describe('Άοπλες θέσεις: αποθήκευση', () => {
  it('editBlock γράφει PostDef.unarmed ανά θέση και τη σβήνει όταν βγει το chip', () => {
    const s = withChips(base(), 'op', ['op2']);
    const b = blocksOf(s.settings, 'spen').find(x => x.id === 'op')!;
    expect(b.posts.filter(p => p.unarmed).map(p => p.k)).toEqual(['op2']);
    expect(seat(s, 'op2')).toMatchObject({ armed: false, unarmed: true });
    expect(seat(s, 'op1').armed).toBe(true);
    const s2 = withChips(s, 'op', []);
    expect(blocksOf(s2.settings, 'spen').find(x => x.id === 'op')!.posts.some(p => 'unarmed' in p)).toBe(false);
  });
  it('σε νούμερο με 2 άτομα: chip ανά άτομο (α μόνο, όχι β)', () => {
    const s0 = run(base(), { t: 'editBlock', phase: 'spen', id: 'op', name: '', hrs: {}, per: 2 });
    const ks = blocksOf(s0.settings, 'spen').find(x => x.id === 'op')!.posts.filter(p => !p.hidden).map(p => p.k);
    expect(ks).toContain('op1_2');
    const s = withChips(s0, 'op', ['op1']);
    expect(seat(s, 'op1').armed).toBe(false); expect(seat(s, 'op1_2').armed).toBe(true);
  });
  it('σε άοπλη υπηρεσία το chip αγνοείται· πάλι ένοπλη, ξαναισχύει', () => {
    const s = withChips(base(), 'op', ['op2']);
    const off = run(s, { t: 'setBlock', phase: 'spen', id: 'op', patch: { armed: false } });
    expect(seat(off, 'op2').unarmed).toBeUndefined();
    expect(seat(run(off, { t: 'setBlock', phase: 'spen', id: 'op', patch: { armed: true } }), 'op2').armed).toBe(false);
  });
  it('το editBlock αλλάζει μόνο τις ρυθμίσεις· τα παλιά δεδομένα δεν έχουν το πεδίο', () => {
    const s = base(); const r = apply(s, { t: 'editBlock', phase: 'spen', id: 'op', name: '', hrs: {}, unarmed: ['op2'] }, ctx);
    expect(r.state).not.toBe(s);
    expect(blocksOf(r.state.settings, 'spen').find(x => x.id === 'op')!.posts[1].unarmed).toBe(true);
    // το πεδίο είναι απλό δεδομένο των ρυθμίσεων: ο συνηθισμένος μηχανισμός αναίρεσης (patch ρυθμίσεων) το γυρίζει πίσω
    expect(JSON.stringify(s.settings)).not.toContain('unarmed');
  });
  it('buildPosts: θέση άοπλη σαν άοπλης υπηρεσίας', () => {
    const b = blocksOf(withChips(base(), 'op', ['op3']).settings, 'spen').find(x => x.id === 'op')!;
    expect(buildPosts([b]).map(p => p.armed)).toEqual([true, true, false, true]);
  });
});

describe('Άοπλες θέσεις: συμπλήρωση', () => {
  it('Ι3 ΑΟΠΛΟ δεν επιτρέπεται στις ένοπλες θέσεις αλλά επιτρέπεται στην άοπλη', () => {
    const s = withChips(base(), 'op', ['op2']);
    expect(capBlock(s, D, 2, seat(s, 'op1'))).toBeTruthy();
    expect(capBlock(s, D, 2, seat(s, 'op2'))).toBeNull();
  });
  it('με «Αυστηρά Άοπλοι» οι άοπλοι μπαίνουν και στην άοπλη θέση του ένοπλου, όχι στις ένοπλες', () => {
    const s = withChips(base(), 'op', ['op2']);
    expect(strictTier(seat(s, 'op2'), ['mid'])).toBe(1);
    const g = fillDay(s, D).guards[D];
    const un = (k: string) => AOPLO.includes(g[k]);
    expect(['th2', 'th3', 'op2'].every(un)).toBe(true);
    expect(['op1', 'op3', 'op4', 'sk3a', 'sk3b', 'tae'].some(un)).toBe(false);
    // χωρίς chip ο οπλοφύλακας 2ος είναι ένοπλος: δεν παίρνει άοπλο
    expect(AOPLO.includes(fillDay(base(), D).guards[D].op2)).toBe(false);
  });
  it('το chip που μπαίνει αργότερα δεν σβήνει θέσεις που έχουν ήδη μπει', () => {
    const s0 = { ...base(), guards: { [D]: { op2: 1 } } };
    expect(withChips(s0, 'op', ['op2']).guards).toBe(s0.guards);
  });
});

describe('Άοπλες θέσεις: όπλο και έντυπα', () => {
  it('η κίνηση όπλου βγαίνει μόνο για τις ένοπλες θέσεις', () => {
    const s = { ...withChips(base(), 'op', ['op2']), guards: { [D]: { op1: 1, op2: 3 } } };
    const rows = armedRows(s, D);
    expect(new Set(rows.map(r => r.post))).toEqual(new Set(['op1']));
    expect(armedRows({ ...base(), guards: s.guards }, D).some(r => r.post === 'op2')).toBe(true);
  });
  it('Έντυπα, στήλη «Ένοπλη»: άοπλη θέση κενή', () => {
    const s = { ...withChips(base(), 'op', ['op2']), guards: { [D]: { op1: 1, op2: 3 } } };
    const rows = candidates(s, { id: 'r', name: 'Θέσεις', tpl: 't', kind: 'duty', sheet: '', head: 1, cols: [], cells: [], pick: { from: 'all', mode: 'all' }, sort: 'name', day: 'today', out: 'file' } as unknown as Report, D) as DutyRow[];
    const val = (k: string) => fieldValue(s, 'duty', rows.find(x => x.seat.k === k)!, 'armed', 0, D);
    expect(val('op1')).toBe('ΝΑΙ'); expect(val('op2')).toBe('');
  });
});
