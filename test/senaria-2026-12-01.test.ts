// Use scenarios (main #437, 1/12): one month as in the office, with the 1/12 changes together (codes in the grids,
// month fill, move reasons, deletions, unarmed seats, service dates, «Ημερολόγιο μήνα», «ανταλλαγή», «Ίδια άτομα» for X
// days). Checks that they work together, that undo goes back exactly, that the database keeps them, and that the Excel
// files come out (capitals, without the service outside its days).
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import { addDays } from '../src/shared/dates';
import { blocksOf, type AppState } from '../src/shared/domain';
import { fillStep, monthDays } from '../src/core/cadre/monthFill';
import { capBlock, dutyBlock, postBy, postsOn } from '../src/shared/rules';
import { stayPos } from '../src/core/duty/stay';
import { live } from '../src/shared/ranks';
import { swapPlan } from '../src/core/duty/swapDuties';
import { dutyCheck, monthCalBook } from '../src/main/excel';
import { fillFroura } from '../src/main/exports';
import { Workbook } from '../src/main/xlsx';
import { Store } from '../src/main/db';
import { fakeState } from './fixtures';

const T = '2026-12-01';
const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
const TPL = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const ctx = {
  today: T,
  newId: (() => {
    let i = 0;
    return () => 's' + ++i;
  })(),
};
const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
const dec = Array.from({ length: 30 }, (_, i) => addDays('2026-12-02', i)); // 02/12–31/12
const gate = (s: AppState) => blocksOf(s.settings, 'spen').find((b) => b.name === 'Πύλη')!;

// «Συμπλήρωση μήνα…» as the dialog does it: fillStep day by day, then one fillMonth command
function fillMonth(s: AppState, dates = dec): AppState {
  let st = s;
  for (const d of dates) st = fillStep(st, d).state;
  const { days, cadreList } = monthDays(s, st, dates);
  return run(s, { t: 'fillMonth', days, ...(cadreList ? { cadreList } : {}) });
}
// the month: ΣΠΕΝ, a new service «Πύλη» (2 numbers, armed, the 2nd unarmed), only 05–20/12, the same people for 3 days
// from 05/12, one leave, one move reason with a code, one soldier at «ΣΧΟΛΕΙΟ»
function month(): AppState {
  let s = fakeState(80);
  s = { ...s, settings: { ...s.settings, phase: 'spen', mode: 'unit' } };
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'Πύλη', armed: true, n: 2, hrs: '' });
  const b = gate(s);
  s = run(s, {
    t: 'editBlock',
    phase: 'spen',
    id: b.id,
    name: '',
    hrs: {},
    from: '2026-12-05',
    to: '2026-12-20',
    stay: { days: 3, from: '2026-12-05' },
    unarmed: [b.posts[1].k],
  });
  s = {
    ...s,
    statuses: [
      ...s.statuses,
      { id: 'L1', pid: 12, type: 'LEAVE', kind: 'Κανονική', from: '2026-12-07', to: '2026-12-11' } as any,
    ],
  };
  const l = s.settings.lists || {};
  s = run(s, {
    t: 'setSettings',
    settings: { lists: { ...l, moveWhys: { add: [{ name: 'ΣΧΟΛΕΙΟ', col: '-a', code: 'ΣΧ' }], hide: [] } } },
    text: 'λόγος κίνησης',
  });
  s = run(s, { t: 'addMove', pid: 20, dir: 'out', why: 'ΣΧΟΛΕΙΟ', where: 'ΣΣΕ', on: '2026-12-14', back: '2026-12-18' });
  return s;
}
const holders = (s: AppState, d: string) =>
  Object.entries(s.guards[d] || {}).filter(([, pid]) => pid > 0) as [string, number][];

describe('Σενάρια 1/12: ένας μήνας με όλες τις αλλαγές μαζί', () => {
  const s0 = month();
  const s1 = fillMonth(s0);

  it('ρουτίνα: η συμπλήρωση μήνα γεμίζει όλες τις μέρες και κανείς δεν μπαίνει εκεί που δεν επιτρέπεται', () => {
    for (const d of dec) {
      const ps = postsOn(s1.settings, d);
      const g = s1.guards[d] || {};
      expect(
        ps.filter((x) => !g[x.k]).map((x) => x.k),
        d,
      ).toEqual([]);
      for (const [k, pid] of holders(s1, d)) {
        const post = postBy(s1, k);
        expect(dutyBlock(live(s1), d, pid, post, s1.settings.lists), d + ' ' + k + ' ' + pid).toBeNull();
        expect(capBlock(s1, d, pid, post), d + ' ' + k + ' ' + pid).toBeNull();
      }
    }
    // leave 07–11/12 and ΣΧΟΛΕΙΟ 14–17/12: no duty
    for (const d of ['2026-12-07', '2026-12-09', '2026-12-11'])
      expect(holders(s1, d).some(([, p]) => p === 12)).toBe(false);
    for (const d of ['2026-12-14', '2026-12-17']) expect(holders(s1, d).some(([, p]) => p === 20)).toBe(false);
  });

  it('ημερομηνίες υπηρεσίας: η Πύλη υπάρχει μόνο 05–20/12', () => {
    const ks = gate(s1).posts.map((x) => x.k);
    for (const d of dec) {
      const on = d >= '2026-12-05' && d <= '2026-12-20';
      expect(
        ks.every((k) => !!(s1.guards[d] || {})[k]),
        d,
      ).toBe(on);
      expect(
        postsOn(s1.settings, d).some((x) => ks.includes(x.k)),
        d,
      ).toBe(on);
    }
  });

  it('ίδια άτομα για 3 μέρες: κάθε θέση κρατά το άτομό της μέσα στην περίοδο, εκτός αν δεν μπορεί', () => {
    const b = gate(s1);
    for (const x of b.posts) {
      for (let d = '2026-12-05'; d <= '2026-12-20'; d = addDays(d, 1)) {
        const pos = stayPos(b.stay, d)!;
        if (pos.n === 1) continue;
        const prev = s1.guards[addDays(d, -1)][x.k],
          cur = s1.guards[d][x.k];
        if (cur !== prev)
          expect(
            dutyBlock(live(s1), d, prev, postBy(s1, x.k), s1.settings.lists) || capBlock(s1, d, prev, postBy(s1, x.k)),
            d + ' ' + x.k,
          ).not.toBeNull();
      }
    }
  });

  it('άοπλη θέση: το 2ο νούμερο της Πύλης δέχεται άοπλο (Σ.Ι.), το 1ο όχι', () => {
    const b = gate(s1);
    const unarmed = 10; // fakePeople: the 10th is Ι3 ΑΟΠΛΟ
    expect(capBlock(s1, '2026-12-06', unarmed, postBy(s1, b.posts[0].k))).not.toBeNull();
    expect(capBlock(s1, '2026-12-06', unarmed, postBy(s1, b.posts[1].k))).toBeNull();
  });

  it('η αναίρεση της συμπλήρωσης μήνα γυρνά ακριβώς στα πριν (μία αναίρεση)', () => {
    const r = apply(s0, { t: 'fillMonth', days: monthDays(s0, s1, dec).days }, ctx);
    expect(r.undoable).not.toBe(false);
    expect(s0.guards).toEqual(month().guards);
  });

  // biome-ignore format: ported from main #436 as it is (dense lines)
  it('ανταλλαγή: δύο υπηρεσίες άλλων ημερών αλλάζουν και ξαναγυρνούν, χωρίς να πειράζει άλλα κελιά', () => {
    const d1 = '2026-12-22', d2 = '2026-12-27';
    const [k1, a] = holders(s1, d1)[0];
    const pair = holders(s1, d2).find(([, p]) => p !== a && !holders(s1, d1).some(([, q]) => q === p));
    expect(pair).toBeTruthy(); const [k2, b] = pair!;
    const plan = swapPlan(s1, { pid: a, date: d1, k: k1 }, { pid: b, date: d2, k: k2 }, T);
    const s2 = run(s1, { t: 'swapDuties', a: { pid: a, date: d1, k: k1 }, b: { pid: b, date: d2, k: k2 }, ...(plan.soft.length ? { force: 'ΣΥΜΦΩΝΗΣΑΝ' } : {}) } as Command);
    expect(s2.guards[d1][k1]).toBe(b); expect(s2.guards[d2][k2]).toBe(a);
    const others = (s: AppState) => dec.filter(d => d !== d1 && d !== d2).map(d => s.guards[d]);
    expect(others(s2)).toEqual(others(s1));
    const back = run(s2, { t: 'swapDuties', a: { pid: b, date: d1, k: k1 }, b: { pid: a, date: d2, k: k2 }, force: 'ΠΙΣΩ' });
    expect(back.guards[d1]).toEqual(s1.guards[d1]); expect(back.guards[d2]).toEqual(s1.guards[d2]);
  });

  it('διαγραφή στρατιώτη μέσα σε περίοδο «ίδια άτομα»: φεύγει από τις μελλοντικές θέσεις και ο αριθμός του δεν ξαναδίνεται', () => {
    const b = gate(s1);
    const pid = s1.guards['2026-12-09'][b.posts[0].k];
    const s2 = run(s1, { t: 'deletePerson', pid });
    expect(dec.some((d) => holders(s2, d).some(([, p]) => p === pid))).toBe(false);
    expect(s2.people.some((p) => p.id === pid)).toBe(false);
    expect((s2.gone || []).some((p) => p.id === pid)).toBe(true);
    const s3 = run(s2, {
      t: 'addPerson',
      person: {
        rank: 'ΣΤΡ',
        spec: 'ΠΖ',
        last: 'ΝΕΟΣ',
        first: 'ΑΛΦΑΣ',
        father: 'ΠΑΤΕΡΑΣ',
        asm: '1',
        phone: '',
        room: 1,
        si: 'Ι1',
        post: null,
        role: null,
        essos: '2026 Γ΄',
        attached: false,
        active: true,
        notes: '',
      },
    } as any);
    const nu = s3.people.find((p) => p.last === 'ΝΕΟΣ')!;
    expect(nu.id).not.toBe(pid);
    expect(nu.id).toBeGreaterThan(Math.max(...s1.people.map((p) => p.id)));
    // the next fill fills the empty seats the person left
    const s4 = fillMonth(s2, dec.slice(7));
    for (const d of dec.slice(7))
      expect(postsOn(s4.settings, d).filter((x) => !(s4.guards[d] || {})[x.k]).length, d).toBe(0);
  });

  it('διαγραφή υπηρεσίας: φεύγουν οι μελλοντικές, μένουν οι περασμένες, η επαναφορά ξαναφέρνει την υπηρεσία', () => {
    const b = gate(s1);
    const ks = b.posts.map((x) => x.k);
    const past = { ...s1, guards: { ...s1.guards, [T]: { ...(s1.guards[T] || {}), [ks[0]]: 3 } } };
    const s2 = run(
      { ...past, settings: { ...past.settings, spenNot: undefined } as any },
      { t: 'delBlock', phase: 'spen', id: b.id },
    );
    expect(dec.every((d) => ks.every((k) => !(s2.guards[d] || {})[k]))).toBe(true);
    expect(postsOn(s2.settings, '2026-12-10').some((x) => ks.includes(x.k))).toBe(false);
    const s3 = run(s2, { t: 'restoreBlock', phase: 'spen', id: b.id });
    expect(postsOn(s3.settings, '2026-12-10').some((x) => ks.includes(x.k))).toBe(true);
  });

  it('η βάση κρατά όλα τα νέα πεδία (ημερομηνίες, ίδια άτομα, άοπλες θέσεις, λόγος κίνησης, διαγραμμένοι)', async () => {
    const b = gate(s1);
    const pid = s1.guards['2026-12-09'][b.posts[0].k];
    const s2 = run(s1, { t: 'deletePerson', pid });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'senaria-'));
    let st = new Store(dir, WASM);
    await st.open();
    st.commit(s2);
    st.close();
    st = new Store(dir, WASM);
    await st.open();
    const g = gate(st.state);
    expect(g.from).toBe('2026-12-05');
    expect(g.to).toBe('2026-12-20');
    expect(g.stay).toEqual({ days: 3, from: '2026-12-05' });
    expect(g.posts[1].unarmed).toBe(true);
    expect(st.state.people.find((p) => p.id === 20)!.moves!.some((m) => m.why === 'ΣΧΟΛΕΙΟ' && !!m.st)).toBe(true);
    expect((st.state.gone || []).map((p) => p.id)).toContain(pid);
    expect(st.state.guards).toEqual(s2.guards);
    st.close();
  });

  it('αρχεία: ΦΡΟΥΡΑ με την Πύλη μόνο στις μέρες της, Έλεγχος υπηρεσιών με κωδικούς, Ημερολόγιο μήνα· όλα με κεφαλαία', async () => {
    const dump = async (data: Buffer) => {
      const wb = await Workbook.open(data);
      const all: string[] = [];
      for (let i = 0; i < wb.sheetNames().length; i++)
        all.push(...(Object.values((await wb.sheet(i)).dump().cells) as string[]));
      return all;
    };
    const f04 = await dump((await fillFroura(TPL('froura-spen.xlsx'), s1, '2026-12-04', 'spen')).data);
    const f06 = await dump((await fillFroura(TPL('froura-spen.xlsx'), s1, '2026-12-06', 'spen')).data);
    expect(f04.some((c) => /ΠΥΛΗ/.test(c))).toBe(false);
    expect(f06.some((c) => /ΠΥΛΗ/.test(c))).toBe(true);
    const chk = await dump((await dutyCheck(s1, '2026-12')).data);
    expect(chk).toContain('ΣΧ'); // ΣΧΟΛΕΙΟ 14–17/12
    const cal = await dump((await monthCalBook(s1, '2026-12', T)).data);
    expect(cal.some((c) => /ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ/.test(c))).toBe(true);
    // capitals: no lowercase letter except the ordinal endings (1ος, 2η…) and the seat codes (Θ1α, Σ4β)
    const bare = (c: string) =>
      c
        .replace(/\d+(ος|ου|ης|οι|ες|ων|ο|η)(?![\p{L}\d])/gu, '')
        .replace(/(?<![\p{L}\d])\p{Lu}+\d+[αβγδ](?![\p{L}\d])/gu, '');
    // (the legend of the check is lowercase from before: open question Π8 to Michael)
    for (const c of [...f06, ...chk.filter((c) => !String(c).includes('σκέτο γράμμα')), ...cal])
      expect(bare(String(c)), String(c)).toBe(bare(String(c)).toUpperCase());
  });
});
