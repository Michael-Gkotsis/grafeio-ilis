// biome-ignore-all format: dense test code, kept line for line as in main
// Δυναμολόγιο ΑΛΛΗΣ μονάδας (phase 4), εγγραφή πίσω: μόνο αντιστοιχισμένες στήλες/γραμμές, τύποι και σύνοψη άθικτα, κανένα σβήσιμο, κύκλος
// εγγραφής-ανάγνωσης. Χωριστά από την ανάγνωση (test/roster-unit.test.ts) μόνο για να τρέχουν παράλληλα. FUZZ_N όπως εκεί (προεπιλογή 30, εδώ ως 20).
import { describe, it, expect, afterAll } from 'vitest';
import { Workbook } from '../src/main/xlsx';
import { safeWrite } from '../src/main/safeWrite';
import { genUnitRoster } from './mockgen';
import { emptyState, type AppState } from '../src/core/model/state';
import { apply } from '../src/core/commands';
import type { RawSheet } from '../src/core/excel-in/roster';
import { readOwnRoster } from '../src/core/excel-in/rosterUnit';
import { buildRosterModel, ownBinding, rosterProfileFrom } from '../src/core/excel-in/rosterUnitModel';
import { planOwnWrite, ownSnap } from '../src/core/excel-in/rosterUnitWrite';
import type { RosterProfile } from '../src/core/model/tplStore';
import { personVals } from '../src/core/excel-in/peopleSnap';
import { cellText } from '../src/core/excel-in/cellText';
import { N, TODAY, load, ctx, stat, userProfile, withSubs } from './roster-unit-setup';

afterAll(() => { console.log('ROSTER-UNIT-WRITE ' + JSON.stringify(stat)); });

describe('εγγραφή πίσω', () => {
  it('μόνο αντιστοιχισμένες στήλες/γραμμές, τύποι και σύνοψη άθικτα, κανένα σβήσιμο, κύκλος', async () => {
    let did = 0;
    for (let seed = 1; seed <= Math.min(N, 20); seed++) {
      const g = await genUnitRoster(seed); const { wb, sheets } = await load(g); const st0 = withSubs(g); const ros = userProfile(g);
      const master = sheets.find(s => s.name === g.master)!;
      const prof = rosterProfileFrom(buildRosterModel({ settings: st0, people: [], sheets, ros }), ros, null);
      let state: AppState = { ...emptyState(), settings: { ...st0, tplProfiles: [prof] } };
      const rd = readOwnRoster(master, { settings: state.settings, people: [], ros }); const b = ownBinding(rd, 'x.xlsx');
      state = apply(state, { t: 'importPeople', rows: rd.rows, source: 'x', deactivateMissing: false }, ctx()).state;
      const snap = ownSnap(master, b, state.people);
      expect(Object.keys(snap).length).toBe(state.people.length);
      // αλλαγές στην εφαρμογή: ΙΛΗ και βαθμός ενός, νέος στρατιώτης, και ένας που άλλαξε το κελί του ο ίδιος ο χρήστης
      const [a, c] = state.people; const present = [...new Set(g.people.map(p => p.code))]; const mine = g.people.find(p => p.last === a.last)!.code;
      const alt = present.find(x => x !== mine); if (!alt) continue; const other = 'ΙΛΗ ' + alt.replace(/[^Α-Ω0-9]/g, '');
      const edited = { ...a, sub: other, rank: a.rank === 'ΣΤΡ' ? 'ΔΝΕΑΣ' : 'ΣΤΡ' };
      const fresh = { id: 900, rank: 'ΣΤΡ', spec: 'ΠΖ', last: 'ΝΕΟΣΥΝΤΑΧΘΕΙΣ', first: 'ΚΩΣΤΑΣ', father: '', asm: '', phone: '', room: null, si: '', post: null, role: null, essos: '', attached: false, active: true, notes: '', added: '2026-11-10', sub: other } as never;
      const tr = master.rows[g.people.find(p => p.last === c.last)!.r]; // ο χρήστης έγραψε δικό του κείμενο στο κελί βαθμού του c
      void tr;
      const mod = master.rows.map(r => [...(r || [])]); const cr = g.people.find(p => p.last === c.last)!.r; mod[cr][b.cols.rank] = 'ΔΙΚΟ ΜΟΥ ΚΕΙΜΕΝΟ';
      const sheet2: RawSheet = { ...master, rows: mod };
      state = { ...state, people: [...state.people.map(p => (p.id === a.id ? edited : p.id === c.id ? { ...p, rank: p.rank === 'ΣΤΡ' ? 'ΔΝΕΑΣ' : 'ΣΤΡ' } : p)), fresh] };
      const plan = planOwnWrite(sheet2, b, state, { snap }, TODAY, sheets);
      const recRows = new Set(g.people.map(p => p.r)); const mapped = new Set(Object.values(b.cols));
      const rep = await safeWrite(wb, plan.sets.map(x => ({ sheet: g.master, r: x.r, c: x.c, value: x.v as never })), { dataBoxes: plan.sets.map(x => ({ sheet: g.master, r1: x.r, c1: x.c, r2: x.r, c2: x.c })), margin: 60 });
      for (const x of plan.sets) { stat.writes++; const isNew = x.r > Math.max(...g.people.map(p => p.r)); if (!mapped.has(x.c) || !(recRows.has(x.r) || isNew) || master.fx?.has(x.r + ':' + x.c)) stat.outside++; expect(x.r).not.toBe(cr + 0 * 0 && x.r === cr && x.c === b.cols.rank ? x.r : -5); }
      expect(plan.sets.some(x => x.r === cr && x.c === b.cols.rank), 'δικό σου κείμενο μένει').toBe(false);
      expect(plan.conflicts!.length).toBeGreaterThan(0);
      stat.refused += rep.refused.length;
      // νέος: στην πρώτη κενή αριθμημένη γραμμή μετά τους ανθρώπους
      const nr = plan.sets.filter(x => x.c === b.cols.last || x.c === b.cols.first || x.c === b.cols.name); expect(nr.length).toBeGreaterThan(0); stat.news++;
      const lastP = Math.max(...g.people.map(p => p.r)); expect(Math.min(...nr.map(x => x.r))).toBe(lastP + 1);
      const out = await Workbook.open(await wb.save()); const after = await out.values(g.master, 2000, 200);
      // τίποτα εκτός σχεδίου δεν άλλαξε· καμία γραμμή δεν χάθηκε
      const planned = new Set(plan.sets.map(x => x.r + ':' + x.c));
      for (let r = 0; r < master.rows.length; r++) for (let cc = 0; cc < (master.rows[r] || []).length; cc++) if (!planned.has(r + ':' + cc)) expect(cellText(after[r]?.[cc]), 'seed ' + seed + ' ' + r + ':' + cc).toBe(cellText(master.rows[r][cc]));
      expect(g.people.every(p => cellText(after[p.r]?.[b.cols.aa]) !== '' )).toBe(true);
      // σύνοψη: ο τύπος μένει
      const sm = out.sheetNames().includes(g.summary); expect(sm).toBe(true);
      for (const ref of g.formulaCells) expect((await out.sheet(g.summary)).hasFormula(ref), ref).toBe(true);
      expect(plan.other!.length).toBe(0);
      // κύκλος: διαβάζοντας ξανά βρίσκουμε τα ίδια πρόσωπα με τις αλλαγές
      const rd2 = readOwnRoster({ name: g.master, rows: after }, { settings: state.settings, people: state.people, ros });
      const back = rd2.rows.find(r => r.last === a.last)!; expect(back.sub).toBe(other); expect(rd2.rows.some(r => r.last === 'ΝΕΟΣΥΝΤΑΧΘΕΙΣ')).toBe(true);
      // ό,τι έγραψε η εφαρμογή είναι με κεφαλαία
      for (const w of rep.written) if (typeof w.value === 'string') expect(w.value).toBe(w.value.toUpperCase());
      void personVals; did++;
    }
    expect(did).toBeGreaterThan(0); expect(stat.outside).toBe(0);
  }, 600000);
  it('λίστες απόντων / παρόντων: μόνο αν τσεκαριστούν, μόνο κατάσταση και ΙΛΗ, χωρίς μετακίνηση γραμμών', async () => {
    const g = await genUnitRoster(4); const { sheets } = await load(g); const st0 = withSubs(g); const ros = { ...userProfile(g), roles: { [g.abs]: 'abs', [g.pres]: 'pres' } as RosterProfile['roles'] };
    const master = sheets.find(s => s.name === g.master)!;
    const prof = rosterProfileFrom(buildRosterModel({ settings: st0, people: [], sheets, ros }), ros, null);
    let state: AppState = { ...emptyState(), settings: { ...st0, tplProfiles: [prof] } };
    const rd = readOwnRoster(master, { settings: state.settings, people: [], ros }); const b = ownBinding(rd, 'x.xlsx');
    state = apply(state, { t: 'importPeople', rows: rd.rows, source: 'x', deactivateMissing: false }, ctx()).state;
    const snap = ownSnap(master, b, state.people);
    const off = planOwnWrite(master, b, state, { snap }, TODAY, sheets); expect(off.other!.length).toBe(0);
    const on = { ...state, settings: { ...state.settings, tplProfiles: [{ ...prof, ros: { ...prof.ros!, roles: ros.roles, refill: [g.abs, g.pres] } }] } };
    const p1 = planOwnWrite(master, b, on, { snap }, TODAY, sheets);
    for (const x of p1.other!) { const sh = sheets.find(s => s.name === x.sheet)!; expect([g.abs, g.pres]).toContain(x.sheet); expect(sh.fx?.has(x.r + ':' + x.c) ?? false).toBe(false); }
  });
});
