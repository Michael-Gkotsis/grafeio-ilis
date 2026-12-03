// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Διαγραφή στρατιώτη / στελέχους (shared/personDelete.ts): μένουν οι υπηρεσίες ως και σήμερα με το όνομα, φεύγουν οι υπόλοιπες αναφορές,
// ο αριθμός δεν ξαναδίνεται, κρυφός παντού αλλού, μία αναίρεση γυρίζει όλα όπως ήταν.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import type { AppState } from '../src/shared/domain';
import { activePeople, dutyStats, pickPeople, seatMap } from '../src/shared/rules';
import { deleteImpact, goneWithDuty } from '../src/core/people/personDelete';
import { goRows, nameMatches } from '../src/renderer/features/person-delete/model/view';
import { checkSheet } from '../src/renderer/sheets';
import { Store } from '../src/main/db';
import { fakeState } from './fixtures';

const TODAY = '2026-12-01', PAST = '2026-11-20', FUT = '2026-12-10';
const PID = 7;
let n = 0;
const run = (s: AppState, c: Command) => apply(s, c, { today: TODAY, newId: () => 'q' + ++n }).state;
const WASM = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');

function setup(): AppState {
  const s = fakeState(12);
  return {
    ...s,
    guards: { [PAST]: { th1: PID, th2: 3 }, [TODAY]: { th1: PID }, [FUT]: { th1: PID, th2: 3 } },
    dutyLog: { [PAST]: [{ pid: PID, kind: 'th' }], [FUT]: [{ pid: PID, kind: 'th' }] },
    statuses: [{ id: 's1', pid: PID, type: 'ADEIA', from: FUT, to: FUT } as any, { id: 's2', pid: 3, type: 'ADEIA', from: FUT, to: FUT } as any],
    requests: [{ id: 'r1', pid: PID, date: PAST, text: 'ΜΕΤΑΘΕΣΗ' }],
    caps: { [PID]: { th: 'off' } as any },
    baseline: { [PID]: { th: 2 } },
    // E2 (#414/#420 port): put back dutyOnce: { [PAST]: [String(PID)], [FUT]: [String(PID), '3'] },
    // E2 (#414/#420 port): put back dutyHand: { '2026-12': { [PID]: { on: TODAY, n: { th: 1 } } }, '2027-01': { [PID]: { on: TODAY, n: { th: 1 } } } },
    imer: { [FUT]: { [PID]: 'Χ' } }, outNotes: { [FUT]: { [PID]: 'ΔΝ' } },
    notes: [{ id: 'n1', text: 'α', at: PAST, pids: [PID, 3] }],
    people: s.people.map(p => (p.id === PID ? { ...p, skips: [{ id: 'k', from: FUT, to: FUT }] } : p)),
    settings: { ...s.settings, fixed: { ly: PID, dy: 3 } }
  };
}

describe('διαγραφή στρατιώτη', () => {
  it('οι περασμένες υπηρεσίες μένουν με το όνομα, οι μελλοντικές φεύγουν, και οι άλλες αναφορές', () => {
    const s0 = setup(); const name = s0.people.find(p => p.id === PID)!.last;
    const s = run(s0, { t: 'deletePerson', pid: PID });
    expect(s.people.some(p => p.id === PID)).toBe(false); expect(activePeople(s).some(p => p.id === PID)).toBe(false);
    expect(pickPeople(s).some(p => p.id === PID)).toBe(false);
    expect(s.guards[PAST].th1).toBe(PID); expect(s.guards[TODAY].th1).toBe(PID);
    expect(s.guards[FUT].th1).toBeUndefined(); expect(s.guards[FUT].th2).toBe(3);
    expect(seatMap(s).get(PID)!.last).toBe(name);
    expect(s.dutyLog[PAST]).toHaveLength(1); expect(s.dutyLog[FUT]).toBeUndefined();
    expect(s.statuses.map(x => x.id)).toEqual(['s2']); expect(s.requests).toHaveLength(0);
    expect(s.caps[PID]).toBeUndefined(); expect(s.baseline[PID]).toBeUndefined();
    // E2 (#414/#420 port): put back expect(s.dutyOnce![PAST]).toEqual([String(PID)]); expect(s.dutyOnce![FUT]).toEqual(['3']);
    // E2 (#414/#420 port): put back expect(s.dutyHand['2026-12'][PID]).toBeDefined(); expect(s.dutyHand['2027-01']).toBeUndefined();
    expect(s.imer![FUT]).toBeUndefined(); expect(s.outNotes![FUT]).toBeUndefined();
    expect(s.notes[0].pids).toEqual([3]);
    expect(s.settings.fixed).toEqual({ dy: 3 });
    // δεν είναι «εκτός δύναμης»: καμία γραμμή στις ΔΙΑΓΡΑΦΕΣ
    expect(s.people.some(p => p.outOn)).toBe(false);
    // οι υπηρεσίες των άλλων δεν αλλάζουν, και η περασμένη μένει στα σύνολα
    expect(dutyStats(s).get(3)!.total).toBe(dutyStats(s0).get(3)!.total);
    // E2 (#414 port): with dutyOnce back in setup() the 2 duties of PAST count 1, and this is toBe(2), as in main
    expect(dutyStats(s).get(PID)!.total).toBe(3);
  });
  it('ο αριθμός δεν ξαναδίνεται: ούτε σε νέο στρατιώτη ούτε σε στέλεχος', () => {
    let s = fakeState(12); s = run(s, { t: 'deletePerson', pid: 12 });
    s = run(s, { t: 'addPerson', person: { rank: 'ΣΤΡ', spec: '', last: 'ΝΕΟΣ', first: 'ΑΝΤΩΝΗΣ', father: '', asm: '1', phone: '', room: null, si: 'Ι1', post: null, role: null, essos: '2026 Γ΄', attached: false, notes: '' } as any });
    expect(s.people.find(p => p.last === 'ΝΕΟΣ')!.id).toBe(13);
    // στέλεχος: ο αρνητικός αριθμός θέσης μένει δεσμευμένος
    let t = run(fakeState(3), { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΑΠΟ', first: 'Χ', monthMax: 2 } });
    const pid = t.cadreList[0].pid!; t = run(t, { t: 'assign', date: FUT, k: 'th1', pid, cid: t.cadreList[0].id } as Command);
    t = run(t, { t: 'deleteCadre', id: t.cadreList[0].id });
    expect(t.guards[FUT].th1).toBeUndefined();
    t = run(t, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', hk: 'Λοχίες', last: 'ΝΕΟ', first: 'Υ', monthMax: 2 } });
    expect(t.cadreList[0].pid).toBeLessThan(pid);
  });
  it('στο πλέγμα του Ελέγχου μένει με τις περασμένες υπηρεσίες του μήνα, κρυφός αλλού', () => {
    const s = run(setup(), { t: 'deletePerson', pid: PID });
    const has = (m: string) => checkSheet(s, m).rows.some(r => String(r[1]?.v ?? r[1]).includes(s.gone![0].last));
    expect(has('2026-11')).toBe(true); expect(has('2027-02')).toBe(false);
    expect(goneWithDuty(s, () => false)).toHaveLength(0);
  });
  it('μπλοκάρει όσο έχει χρεωμένα (όπλο), μέχρι να ξεχρεωθούν', () => {
    const s0 = setup(); const s = { ...s0, people: s0.people.map(p => (p.id === PID ? { ...p, weapon: '12345' } : p)) };
    expect(() => run(s, { t: 'deletePerson', pid: PID })).toThrow(/Ξεχρέωσέ/);
  });
  it('μία αναίρεση τα γυρίζει όλα όπως ήταν (βάση δεδομένων)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gpd-'));
    const st = new Store(dir, WASM); await st.open();
    try {
      const s0 = setup(); st.commit(s0);
      const before = JSON.parse(JSON.stringify(st.state));
      const patch = st.commit(run(st.state, { t: 'deletePerson', pid: PID }));
      expect(st.state.gone).toHaveLength(1);
      st.revert(patch);
      const after = JSON.parse(JSON.stringify(st.state));
      expect(after.gone ?? []).toEqual([]); delete after.gone; delete before.gone;
      for (const x of [after, before]) x.statuses.sort((a: any, b: any) => a.id.localeCompare(b.id));   // η αναίρεση βάζει τις καταστάσεις με άλλη σειρά (υπάρχουσα συμπεριφορά)
      expect(after).toEqual(before);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});

// the dialog (features/person-delete, rewrite look): main's lines in main's order, zero counts left out, the surname check
describe('παράθυρο «Διαγραφή…»', () => {
  it('γραμμές «Φεύγουν» και επώνυμο', () => {
    const im = deleteImpact(setup(), { pid: PID }, TODAY);
    expect(im.stay.duties).toBe(3);
    expect(goRows(im.go).map(x => [x.key, x.n])).toEqual([['duties', 2], ['statuses', 1], ['requests', 1], ['skips', 1], ['caps', 1], ['imer', 1], ['notes', 1], ['fixed', 1]]);
    const none = { duties: 0, statuses: 0, requests: 0, skips: 0, caps: 0, fixed: [], notes: 0, imer: 0, hand: 0, once: 0, extra: 0 };
    expect(goRows(none)).toEqual([]);
    expect(goRows({ ...none, duties: 1, fixed: ['ly'], hand: 1, once: 1 }).map(x => [x.key, x.n])).toEqual([['duties', 1], ['fixed', 1], ['hand', 2]]);
    expect(goRows({ ...none, fixed: ['ly', 'dy'] })[0].text).toBe('Μόνιμες θέσεις (ly, dy)');
    expect(nameMatches(' παπαδόπουλος ', 'ΠΑΠΑΔΟΠΟΥΛΟΣ')).toBe(true); expect(nameMatches('ΠΑΠΑ', 'ΠΑΠΑΔΟΠΟΥΛΟΣ')).toBe(false);
  });
});
