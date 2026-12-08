// biome-ignore-all format: dense test code, one line per check
// PR 1.3: the end of «Συμπλήρωση μήνα…» says the spread: «Από X ως Y υπηρεσίες ο καθένας · Ανάπαυση: τηρήθηκε παντού» and names each
// man out of the range with the reason («άδεια 10 μέρες», «μόνιμη θέση …», «νέος από …»). Pure: `monthSpread`, `spreadLines`. Made-up names.
import { describe, expect, it } from 'vitest';
import { fillStep, monthRange } from '../src/core/cadre/monthFill';
import { monthSpread, spreadLines } from '../src/core/cadre/monthSpread';
import { postsOf } from '../src/shared/rules';
import type { AppState, Status } from '../src/shared/domain';
import { fakeState } from './fixtures';

const T = '2026-11-28';
const leave = (pid: number): Status => ({ id: 'l' + pid, pid, type: 'LEAVE', kind: 'Κανονική', from: '2026-12-05', fromTime: '06:00', to: '2026-12-14', toTime: '06:00' }) as never;
function filled(s: AppState) {
  const dates = monthRange(s, 'next', T).dates; let st = s;
  for (const d of dates) st = fillStep(st, d).state;
  return { st, dates };
}

describe('η εικόνα του μήνα', () => {
  const s0 = fakeState(40);
  const holder = postsOf(s0.settings).find((x) => x.kind === 'ly')!;
  const s: AppState = { ...s0, statuses: [leave(3), leave(4)], settings: { ...s0.settings, fixed: { [holder.k]: 9 } }, rules: { ...s0.rules, restDays: 1 } };
  const { st, dates } = filled(s);
  const sp = monthSpread(st, dates);
  it('το εύρος μετριέται στους στρατιώτες που μπορούσαν όλες τις μέρες', () => {
    expect(sp.max).toBeGreaterThanOrEqual(sp.min);
    expect(sp.max - sp.min).toBeLessThanOrEqual(2);
    expect(sp.restBroken).toEqual([]);
  });
  it('όποιος έχει άδεια 10 μέρες ονομάζεται με τον λόγο όταν είναι έξω από το εύρος', () => {
    const a = sp.out.find((o) => o.pid === 3);
    if (a) { expect(a.why).toMatch(/^άδεια (9|10) μέρες$/); expect(a.count < sp.min || a.count > sp.max).toBe(true); }
    // the same man with fewer duties than the range: named
    expect(sp.out.every((o) => o.count < sp.min || o.count > sp.max || /μόνιμη/.test(o.why))).toBe(true);
  });
  it('ο μόνιμος ονομάζεται με τη θέση του', () => {
    const h = sp.out.find((o) => o.pid === 9);
    expect(h?.why).toMatch(/^μόνιμη θέση /);
  });
  it('οι γραμμές: «Από X ως Y υπηρεσίες ο καθένας · Ανάπαυση: τηρήθηκε παντού»', () => {
    const l = spreadLines({ ...sp, min: 4, max: 6, out: [{ pid: 3, name: 'ΣΤΡ ΛΕΚΚΑΣ Μ.', count: 2, why: 'άδεια 10 μέρες' }], restBroken: [] }, 1);
    expect(l.head).toBe('Από 4 ως 6 υπηρεσίες ο καθένας · Ανάπαυση: τηρήθηκε παντού');
    expect(l.out).toEqual(['ΣΤΡ ΛΕΚΚΑΣ Μ. · 2 υπηρεσίες · άδεια 10 μέρες']);
    expect(spreadLines({ ...sp, min: 5, max: 5, out: [], restBroken: [] }, 1).head).toBe('Ακριβώς 5 υπηρεσίες ο καθένας · Ανάπαυση: τηρήθηκε παντού');
    expect(spreadLines({ ...sp, min: 4, max: 6, out: [], restBroken: ['ΣΤΡ ΖΑΧΟΣ Κ.'] }, 1).head).toBe('Από 4 ως 6 υπηρεσίες ο καθένας · Ανάπαυση: δεν τηρήθηκε για ΣΤΡ ΖΑΧΟΣ Κ.');
    expect(spreadLines({ ...sp, min: 4, max: 6, out: [], restBroken: [] }, 0).head).toBe('Από 4 ως 6 υπηρεσίες ο καθένας');
    const many = Array.from({ length: 11 }, (_, i) => ({ pid: i, name: 'Χ' + i, count: 1, why: 'άδεια 1 μέρα' }));
    const m = spreadLines({ ...sp, out: many }, 1).out;
    expect(m).toHaveLength(9); expect(m[8]).toBe('και 3 ακόμα');
  });
  it('ένας στρατιώτης με υπηρεσίες πιο κοντά από την ανάπαυση (με το χέρι) φαίνεται, ο μόνιμος και η ομάδα «Ίδια άτομα» όχι', () => {
    const k = postsOf(s.settings).find((x) => x.kind !== 'ly')!.k;
    const g = { ...s.guards, '2026-12-01': { [k]: 5 }, '2026-12-02': { [k]: 5 }, '2026-12-03': { [k]: 5 } };
    const x = monthSpread({ ...s, guards: g }, ['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(x.restBroken).toHaveLength(1);
  });
});
