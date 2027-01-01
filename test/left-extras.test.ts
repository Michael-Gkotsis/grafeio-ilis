// biome-ignore-all format: dense test lines, like the other desk tests
// Step 3, point 4: what stays with a man who left or was deleted when another desk owns it. Made-up data only.
import { describe, expect, it } from 'vitest';
import { addDesk, maskChange, readOrg, type DeskArea, type OrgFile } from '../src/core/org';
import { leftExtras } from '../src/core/duty/leftExtras';
import { preflight } from '../src/core/forms/preflight';
import { heldTask } from '../src/renderer/pages/today/model/heldTask';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import type { Nav } from '../src/renderer/shared/model';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

const TODAY = '2026-12-16', D = '2026-12-20';
let n = 0;
const ctx: Ctx = { today: TODAY, newId: () => 'x' + ++n };
/** This PC is the main desk; «3ο Γραφείο» owns `areas`. */
const orgOf = (areas: DeskArea[]): OrgFile => {
  const a = addDesk({ ...readOrg(null, () => 'office-1'), desk: 'main' }, '3ο Γραφείο', areas, 'd3');
  if (!a.ok) throw new Error(a.error);
  return a.org;
};
const member = { id: 'c1', rank: 'ΛΧΙΑΣ', last: 'ΔΟΚΙΜΟΣ', first: 'Α', hk: 'Λοχίες', active: true, pid: -1 } as AppState['cadreList'][number];
const base = (): AppState => {
  const s = fakeState(8);
  return {
    ...s,
    people: s.people.map((p) => (p.id === 3 ? { ...p, weapon: 'A123' } : p)),
    settings: { ...s.settings, fixed: { th1: 3 } },
    guards: { [D]: { th2: 3, mg1: -1 } },
    caps: { 3: { th: 'Δεν κάνει' } } as AppState['caps'],
    statuses: [{ id: 'o', pid: 3, type: 'OUT', from: D, to: D }],
    cadreList: [member],
    cadreDuties: [{ id: 'k', date: D, svc: 'ay', cid: 'c1' }],
  };
};
const LEAVE: Command = { t: 'leaveStrength', pids: [3], on: TODAY, at: '00:00', why: 'μετάθεση', unassign: true } as Command;
/** What of the man is still there after `cmd`, run on the main desk while 3ο owns `area`. */
const kept = (cmd: Command, area: DeskArea | null, from: AppState = base()) => {
  const done = apply(from, cmd, ctx).state;
  const org = area ? orgOf([area]) : null;
  const m = org ? maskChange(org, from, done) : null;
  if (m && !m.ok) throw new Error(m.error);
  const s = m?.ok ? m.state : done;
  return {
    seats: Object.values(s.guards[D] ?? {}).filter((p) => p === 3 || p === -1).length,
    fixed: s.settings.fixed?.th1 === 3,
    caps: !!s.caps[3],
    exits: s.statuses.some((x) => x.pid === 3 && x.type === 'OUT'),
    cadreDuties: (s.cadreDuties ?? []).length,
  };
};

describe('what the desk mask keeps, for each owner area', () => {
  it('«Εκτός δύναμης» of a soldier', () => {
    // one PC: the seat and the exit go; the permanent post and the wishes stay there too
    expect(kept(LEAVE, null)).toEqual({ seats: 1, fixed: true, caps: true, exits: false, cadreDuties: 1 });
    expect(kept(LEAVE, 'duty')).toEqual({ seats: 2, fixed: true, caps: true, exits: false, cadreDuties: 1 });
    expect(kept(LEAVE, 'status')).toEqual({ seats: 1, fixed: true, caps: true, exits: true, cadreDuties: 1 });
  });
  it('«Διαγραφή» of a soldier: only the duty desk keeps the permanent post and the wishes', () => {
    const DEL = { t: 'deletePerson', pid: 3 } as Command;
    const from = { ...base(), people: fakeState(8).people };
    expect(kept(DEL, null, from)).toEqual({ seats: 1, fixed: false, caps: false, exits: false, cadreDuties: 1 });
    expect(kept(DEL, 'duty', from)).toEqual({ seats: 2, fixed: true, caps: true, exits: false, cadreDuties: 1 });
    expect(kept(DEL, 'status', from)).toMatchObject({ fixed: false, exits: true });
  });
  it('a cadre member: «Εκτός δύναμης» keeps his schedule on one PC too, «Διαγραφή» only under a duty desk', () => {
    const OUT = { t: 'leaveCadre', cid: 'c1', on: TODAY, why: 'μετάθεση' } as Command;
    const DEL = { t: 'deleteCadre', id: 'c1' } as Command;
    expect(kept(OUT, null).cadreDuties).toBe(1);
    expect(kept(OUT, 'duty').cadreDuties).toBe(1);
    expect(kept(DEL, null).cadreDuties).toBe(0);
    expect(kept(DEL, 'duty').cadreDuties).toBe(1);
  });
  it('an exit that stays is on no paper: the man is not in the strength', () => {
    const done = apply(base(), LEAVE, ctx).state;
    const s = { ...done, statuses: base().statuses };
    expect(preflight('outs', s, D)).toEqual(preflight('outs', done, D));
  });
});

describe('the lines under the list of seats', () => {
  it('permanent post and cadre duty of men who left; nothing while they are in', () => {
    expect(leftExtras(base(), TODAY)).toEqual([]);
    const s = apply(apply(base(), LEAVE, ctx).state, { t: 'leaveCadre', cid: 'c1', on: TODAY, why: 'μετάθεση' } as Command, ctx).state;
    const lines = leftExtras(s, TODAY);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Μόνιμη θέση .+ · Εκτός δύναμης από 16\/12$/);
    expect(lines[1]).toMatch(/^Υπηρεσία στελεχών .+ 20\/12: .+ΔΟΚΙΜΟΣ · Εκτός δύναμης από 16\/12$/);
  });
  it('a deleted member with no record keeps a plain word', () => {
    const s = { ...base(), cadreList: [], settings: fakeState(8).settings };
    expect(leftExtras(s, TODAY)[0]).toMatch(/στέλεχος · Διαγράφηκε$/);
  });
});

describe('«Σήμερα»: items of a man who left', () => {
  const s = { ...base(), people: base().people.map((p) => (p.id === 3 ? { ...p, active: false } : p)) };
  const seen: unknown[] = [];
  const nav = { go: (...a: unknown[]) => seen.push(a) } as unknown as Nav;
  it('a line on the desk that owns «Υλικό», which opens the register on the filter', () => {
    const [job] = heldTask(s, orgOf(['duty']), TODAY, nav);
    expect(job.title).toBe('Χρεωμένα σε άτομο εκτός δύναμης: 1');
    job.fn();
    expect(seen).toEqual([['weapons', { wtab: 'mitroo', afilter: 'out' }]]);
  });
  it('none on one PC, none on a desk that does not own «Υλικό»', () => {
    expect(heldTask(s, null, TODAY, nav)).toEqual([]);
    expect(heldTask(s, readOrg(null, () => 'office-1'), TODAY, nav)).toEqual([]);
    expect(heldTask(s, orgOf(['assets']), TODAY, nav)).toEqual([]);
  });
});
