// «Αυστηρά άοπλη» υπηρεσία (Michael, 3/12): BlockDef.only = 'unarmed'. Χωρίς όπλο· μπαίνουν πρώτα οι άοπλοι, ένοπλος μόνο αν δεν υπάρχει ελεύθερος
// άοπλος (με προειδοποίηση). Μόνο ψεύτικα ονόματα.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, buildPosts, type AppState, type Status } from '../src/shared/domain';
import { fillStep, monthRange } from '../src/core/cadre/monthFill';
import {
  fillDay,
  guardUnavailable,
  isUnarmed,
  monthPlan,
  nextFor,
  postsOf,
  strictOnly,
  STRICT_ONLY_TXT,
} from '../src/shared/rules';
import { calWarns, daysPlan, seatGroups, warnKey } from '../src/core/cadre/calDuty';
import { fakeState } from './fixtures';

let seq = 0;
const D = '2026-10-14';
const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const run = (s: AppState, cmd: Command) => apply(s, cmd, ctx).state;
const AOPLOI = [2, 4, 7, 11, 13]; // Σ.Ι. Ι3 ΑΟΠΛΟ
// ΣΠΕΝ με ένοπλο οπλοφύλακα (ώστε οι Ι3 ΑΟΠΛΟ να είναι άοπλοι) και μία νέα υπηρεσία «Πύλη» με 1 νούμερο × 2 άτομα, αυστηρά άοπλη
function base(n = 45, only = true): { s: AppState; id: string; ks: string[] } {
  const s0 = fakeState(n);
  const people = s0.people.map((p) => ({
    ...p,
    si: AOPLOI.includes(p.id) ? 'Ι3 ΑΟΠΛΟ' : 'Ι1',
    post: null as string | null,
  }));
  let s: AppState = {
    ...s0,
    people,
    rules: { ...s0.rules, restDays: 1 },
    settings: {
      ...s0.settings,
      phase: 'spen',
      blocksSpen: s0.settings.blocksSpen.map((b) => (b.kind === 'op' ? { ...b, armed: true } : b)),
    },
  };
  s = run(s, {
    t: 'addBlock',
    phase: 'spen',
    name: 'Πύλη',
    kind: 'other',
    armed: false,
    n: 1,
    per: 2,
    hrs: '',
    ...(only ? { only: 'unarmed' } : {}),
  });
  const b = blocksOf(s.settings, 'spen').find((x) => x.name === 'Πύλη')!;
  return { s, id: b.id, ks: b.posts.map((p) => p.k) };
}
const blockOf = (s: AppState, id: string) => blocksOf(s.settings, 'spen').find((x) => x.id === id)!;
const seatsOf = (s: AppState, ks: string[]) => postsOf(s.settings).filter((x) => ks.includes(x.k));

describe('Αυστηρά άοπλη: αποθήκευση', () => {
  it('addBlock και editBlock γράφουν το πεδίο· editBlock με null το σβήνει· η Post το κρατά', () => {
    const { s, id, ks } = base();
    expect(blockOf(s, id).only).toBe('unarmed');
    expect(seatsOf(s, ks).every((x) => x.only === 'unarmed' && !x.armed)).toBe(true);
    const off = run(s, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, only: null });
    expect('only' in blockOf(off, id)).toBe(false);
    expect(seatsOf(off, ks).some((x) => x.only)).toBe(false);
    const on = run(off, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, only: 'unarmed' });
    expect(on.settings).toEqual(s.settings);
  });
  it('editBlock χωρίς το πεδίο το αφήνει όπως είναι· αλλάζουν μόνο οι ρυθμίσεις (η αναίρεση γυρίζει το patch τους)', () => {
    const { s, id } = base();
    const r = apply(s, { t: 'editBlock', phase: 'spen', id, name: 'Πύλη 2', hrs: {} }, ctx);
    expect(blockOf(r.state, id).only).toBe('unarmed');
    expect(r.state.people).toBe(s.people);
    expect(r.state.guards).toBe(s.guards);
    // το πεδίο είναι απλό δεδομένο των ρυθμίσεων: παλιές ρυθμίσεις χωρίς αυτό δεν έχουν «only»
    expect(JSON.stringify(base(45, false).s.settings)).not.toContain('"only"');
  });
  it('ένοπλη ή «Μόνο στελέχη»: το πεδίο δεν ισχύει· setBlock armed το σβήνει', () => {
    const { s, id, ks } = base();
    const armed = run(s, { t: 'setBlock', phase: 'spen', id, patch: { armed: true } });
    expect('only' in blockOf(armed, id)).toBe(false);
    expect(
      run(s, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, armed: true }).settings.blocksSpen.find(
        (b) => b.id === id,
      )!.only,
    ).toBeUndefined();
    // μια ρύθμιση που έμεινε με armed + only (π.χ. από το χέρι) δεν δίνει «only» στην Post
    const raw = blockOf(s, id);
    expect(buildPosts([{ ...raw, armed: true }]).some((x) => x.only)).toBe(false);
    expect(buildPosts([{ ...raw, who: 'cadre' }]).some((x) => x.only)).toBe(false);
    expect(buildPosts([raw]).map((x) => x.k)).toEqual(ks);
  });
});

describe('Αυστηρά άοπλη: συμπλήρωση', () => {
  const day = (i: number) => new Date(Date.parse(D) + i * 864e5).toISOString().slice(0, 10);
  it('30 μέρες: ένοπλος μπαίνει στη θέση μόνο όταν κανένας ελεύθερος άοπλος δεν μπορεί (ανάπαυση, καταστάσεις), και τότε υπάρχει προειδοποίηση', () => {
    const { s: s0, ks } = base();
    let s = s0;
    let seats = 0,
      armedIn = 0;
    for (let i = 0; i < 30; i++) {
      const d = day(i);
      const r = fillDay(s, d);
      const g = r.guards[d] || {};
      for (const k of ks) {
        const pid = g[k];
        if (!pid) continue;
        seats++;
        if (isUnarmed(s, d, pid)) continue;
        armedIn++;
        // ο ένοπλος μπήκε: κάθε άοπλος είτε έχει άλλη θέση σήμερα είτε δεν επιτρέπεται στη θέση (ανάπαυση κ.λπ.)
        const w: AppState = { ...s, guards: { ...s.guards, [d]: { ...g } } };
        delete (w.guards[d] as Record<string, number>)[k];
        for (const a of AOPLOI) expect(Object.values(g).includes(a) || !!guardUnavailable(w, d, a, k)).toBe(true);
        expect(r.warn).toContain(
          postsOf(s.settings).find((x) => x.k === k)!.label + ': μπήκε ένοπλος, κανένας άοπλος ελεύθερος',
        );
      }
      s = { ...s, guards: r.guards };
    }
    expect(seats).toBe(60);
    // με ανάπαυση 1 μέρα οι 5 άοπλοι (2 θέσεις τη μέρα) φτάνουν για τις περισσότερες μέρες
    expect(armedIn).toBeLessThan(seats / 2);
  });
  it('χωρίς ελεύθερο άοπλο μπαίνει ένοπλος, με προειδοποίηση· η θέση μένει κενή μόνο όταν δεν μπορεί κανείς', () => {
    const { s: s0, ks } = base(45);
    const leave = (p: number) =>
      ({
        id: 'l' + p,
        pid: p,
        type: 'LEAVE',
        kind: 'Κανονική',
        from: D,
        fromTime: '06:00',
        to: '2026-12-31',
        toTime: '06:00',
      }) as never;
    const s: AppState = { ...s0, statuses: AOPLOI.map(leave) };
    const r = fillDay(s, D);
    const label = (k: string) => postsOf(s.settings).find((x) => x.k === k)!.label;
    for (const k of ks) {
      expect(isUnarmed(s, D, r.guards[D][k])).toBe(false);
      expect(r.warn).toContain(label(k) + ': μπήκε ένοπλος, κανένας άοπλος ελεύθερος');
    }
    // χωρίς τη ρύθμιση δεν υπάρχει τέτοια προειδοποίηση
    const plain = base(45, false);
    expect(fillDay({ ...plain.s, statuses: s.statuses }, D).warn.some((x) => x.includes('μπήκε ένοπλος'))).toBe(false);
    // κανείς δεν μπορεί: όλοι σε άδεια
    const e = fillDay({ ...s0, statuses: s0.people.map((p) => leave(p.id)) }, D);
    expect(ks.every((k) => e.empty.includes(k))).toBe(true);
  });
  it('οι θέσεις της αυστηρά άοπλης γεμίζουν πρώτες: οι άοπλοι δεν χρησιμοποιούνται πρώτα αλλού', () => {
    const { s, ks } = base(45);
    const g = fillDay(s, D).guards[D];
    expect(ks.every((k) => AOPLOI.includes(g[k]))).toBe(true);
  });
  it('χωρίς υπηρεσία με τη ρύθμιση η συμπλήρωση δεν αλλάζει: ίδιες θέσεις και προειδοποιήσεις', () => {
    const { s } = base(45, false);
    const a = fillDay(s, D);
    const b = fillDay({ ...s, settings: { ...s.settings } }, D);
    expect(b.guards).toEqual(a.guards);
    expect(b.warn).toEqual(a.warn);
    expect(a.warn.some((x) => x.includes('άοπλ'))).toBe(false);
  });
});

describe('Αυστηρά άοπλη: λίστα επιλογής', () => {
  it('candidates (μέσω nextFor): πρώτα οι άοπλοι, ένοπλοι μετά· σημείωση για τον ένοπλο, καμία για τον άοπλο', () => {
    const { s, ks } = base(45);
    const x = postsOf(s.settings).find((p) => p.k === ks[0])!;
    const order: number[] = [];
    let skip: number[] = [];
    for (let i = 0; i < 8; i++) {
      const n = nextFor(s, D, ks[0], skip);
      if (!n) break;
      order.push(n);
      skip = [...skip, n];
    }
    expect(order.slice(0, AOPLOI.length).sort((a, b) => a - b)).toEqual([...AOPLOI].sort((a, b) => a - b));
    expect(order.slice(AOPLOI.length).every((p) => !isUnarmed(s, D, p))).toBe(true);
    expect(strictOnly(s, D, AOPLOI[0], x)).toBeNull();
    expect(strictOnly(s, D, 1, x)).toBe(STRICT_ONLY_TXT);
    expect(STRICT_ONLY_TXT).toBe('Αυστηρά άοπλη: ένοπλος μόνο αν δεν υπάρχει άοπλος');
  });
});

// «Συμπλήρωση μήνα»: ματιά μπροστά
const T = '2026-11-28';
describe('Αυστηρά άοπλη: monthPlan', () => {
  const mk = (only: boolean) => {
    const b = base(45, only);
    return { ...b, s: { ...b.s, rules: { ...b.s.rules, restDays: 0, noConsecHol: false, numRest: 0 } } as AppState };
  };
  it('χωρίς αυστηρή υπηρεσία το σχέδιο είναι ίδιο με πριν (ούτε το πεδίο, ούτε το «only: null»)', () => {
    const a = mk(false).s;
    const r = monthRange(a, 'next', T);
    const p = monthPlan(a, r.dates)!;
    // η υπηρεσία χωρίς τη ρύθμιση είναι κοινή υπηρεσία: ίσος στόχος για όλους (με τις ίδιες μέρες)
    const t = [...p.m.values()].map((e) => e.target);
    expect(Math.max(...t) - Math.min(...t)).toBeLessThan(1e-6);
  });
  it('με αυστηρή υπηρεσία οι άοπλοι έχουν υψηλότερο στόχο· το άθροισμα των στόχων μένει ίσο με τις θέσεις', () => {
    const a = mk(false).s,
      b = mk(true).s;
    const r = monthRange(b, 'next', T);
    const pa = monthPlan(a, r.dates)!,
      pb = monthPlan(b, r.dates)!;
    for (const id of AOPLOI) expect(pb.m.get(id)!.target).toBeGreaterThan(pa.m.get(id)!.target);
    const armed = [1, 3, 5].map((id) => pb.m.get(id)!.target);
    for (const t of armed) expect(t).toBeLessThan(pa.m.get(1)!.target);
    const sum = (p: typeof pa) => [...p.m.values()].reduce((x, e) => x + e.target, 0);
    expect(Math.abs(sum(pb) - sum(pa))).toBeLessThan(1);
  });
  it('η συμπλήρωση του μήνα γεμίζει τις αυστηρές θέσεις με άοπλους όσο φτάνουν', () => {
    const b = mk(true);
    const r = monthRange(b.s, 'next', T);
    const p = monthPlan(b.s, r.dates);
    void p;
    let st = b.s;
    for (const d of r.dates) st = fillStep(st, d, null).state;
    let armedIn = 0,
      seats = 0;
    for (const d of r.dates)
      for (const k of b.ks) {
        const pid = (st.guards[d] || {})[k];
        if (pid) {
          seats++;
          if (!isUnarmed(st, d, pid)) armedIn++;
        }
      }
    expect(seats).toBe(r.dates.length * b.ks.length);
    // 5 άοπλοι για 2 θέσεις τη μέρα, ανάπαυση 0: ο ένοπλος μπαίνει σπάνια
    expect(armedIn).toBeLessThanOrEqual(Math.floor(seats * 0.2));
  });
});

// Αυστηρά άοπλη + «Ίδια άτομα» στην ίδια υπηρεσία: την 1η μέρα της περιόδου ο κανόνας του όπλου μετρά πρώτος (συντονιστής, 3/12):
// άοπλος ελεύθερος μόνο σε μέρος της περιόδου μπαίνει πριν από ένοπλο ελεύθερο όλες τις μέρες· ο ένοπλος μένει τελευταία επιλογή
describe('Αυστηρά άοπλη μαζί με «Ίδια άτομα»', () => {
  const mk = (only: boolean) => {
    const { s: s0, id, ks } = base(45, only);
    let s = run(s0, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, stay: { days: 4, from: D } });
    const plus = (i: number) => new Date(Date.parse(D) + i * 864e5).toISOString().slice(0, 10);
    let n = 0;
    const leave = (pid: number, from: string, to: string) =>
      ({ id: 'LV' + ++n, pid, type: 'LEAVE', kind: 'Κανονική', from, to }) as Status;
    s = {
      ...s,
      statuses: [
        ...s.statuses,
        leave(2, plus(2), plus(10)),
        ...[4, 7, 11, 13].map((pid) => leave(pid, plus(-1), plus(10))),
      ],
    };
    return { s, ks };
  };
  it('χωρίς «Αυστηρά άοπλη» ο άοπλος που λείπει από την 3η μέρα πάει πίσω (ισχύει ο κανόνας των «Ίδια άτομα»)', () => {
    const { s, ks } = mk(false);
    expect(ks.map((k) => fillDay(s, D).guards[D][k])).not.toContain(2);
  });
  it('1η μέρα: άοπλος με μέρος της περιόδου πριν από ένοπλο, ένοπλος μόνο για τη θέση που μένει, με προειδοποίηση', () => {
    const { s: s0, id, ks } = base();
    let s = run(s0, { t: 'editBlock', phase: 'spen', id, name: '', hrs: {}, stay: { days: 4, from: D } });
    expect(blockOf(s, id).stay).toEqual({ days: 4, from: D });
    expect(blockOf(s, id).only).toBe('unarmed');
    // ο άοπλος 2 φεύγει σε άδεια την 3η μέρα· οι άλλοι άοπλοι σε άδεια όλη την περίοδο
    const plus = (i: number) => new Date(Date.parse(D) + i * 864e5).toISOString().slice(0, 10);
    let n = 0;
    const leave = (pid: number, from: string, to: string) =>
      ({ id: 'LV' + ++n, pid, type: 'LEAVE', kind: 'Κανονική', from, to }) as Status;
    s = {
      ...s,
      statuses: [
        ...s.statuses,
        leave(2, plus(2), plus(10)),
        ...[4, 7, 11, 13].map((pid) => leave(pid, plus(-1), plus(10))),
      ],
    };
    expect(isUnarmed(s, D, 2)).toBe(true);
    const r = fillDay(s, D);
    const team = ks.map((k) => r.guards[D][k]);
    expect(team).toContain(2); // ο άοπλος μπαίνει, παρότι λείπει από την 3η μέρα
    const other = team.find((pid) => pid !== 2)!;
    expect(other).toBeTruthy();
    expect(isUnarmed(s, D, other)).toBe(false); // η δεύτερη θέση: ένοπλος (κανένας άλλος άοπλος)
    expect(r.warn.some((w) => w.includes('μπήκε ένοπλος, κανένας άοπλος ελεύθερος'))).toBe(true);
  });
});

describe('Αυστηρά άοπλη: Ημερολόγιο μήνα (main #527, calDuty.ts)', () => {
  it('ένοπλος σε θέση της: σημείωση στην επιλογή θέσης, στο πλάνο ημερών και ⚠ όταν μπει', () => {
    const { s, ks } = base();
    const seat = (pid: number) =>
      seatGroups(s, D, pid)
        .flatMap((g) => g.seats)
        .find((x) => x.post.k === ks[0])!;
    expect(seat(1).note).toBe(STRICT_ONLY_TXT);
    expect(seat(2).note).not.toBe(STRICT_ONLY_TXT);
    expect(daysPlan(s, 1, ks[0], [D], new Set([D]))[0].note).toBe(STRICT_ONLY_TXT);
    const placed: AppState = { ...s, guards: { ...s.guards, [D]: { ...(s.guards[D] || {}), [ks[0]]: 1 } } };
    expect(calWarns(placed, [D], placed.people).cells.get(warnKey(1, D))).toContain(STRICT_ONLY_TXT);
  });
});
