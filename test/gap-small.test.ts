// biome-ignore-all format: dense test code, one line per check
// Three small rules (brief B5): the cadre «Φεύγει» words (cadreLeaving) and the unarmed man on a «Χαλαρά» armed seat
// (armedRows, dutyPicks, dutyEndOf). The room-mean rule is covered in analytics-findings.test.ts. Only fake names.
import { describe, it, expect } from 'vitest';
import { apply, type Command, type Ctx } from '../src/shared/commands';
import { blocksOf, type AppState } from '../src/shared/domain';
import { postsOf } from '../src/shared/rules';
import { cadreLeaving } from '../src/core/people/leaveGroup';
import { armedRows } from '../src/core/weapons/armed';
import { dutyPicks } from '../src/core/weapons/weaponPick';
import { dutyEndOf } from '../src/core/weapons/dutyEnded';
import { upper } from '../src/core/lib/text';
import { fakeState } from './fixtures';

describe('cadre «Φεύγει»', () => {
  it('names the planned day, the reason and the place', () => {
    const r = cadreLeaving({ active: true, outOn: '2026-12-24', outWhy: 'ΜΕΤΑΘΕΣΗ', outTo: '3ο ΤΑΓΜΑ' }, '2026-12-17');
    expect(r).toEqual({ mark: 'Φεύγει 24/12', line: 'Φεύγει από τη δύναμη στις 24/12: ΜΕΤΑΘΕΣΗ 3ο ΤΑΓΜΑ' });
    expect(cadreLeaving({ active: true, outOn: '2026-12-24' }, '2026-12-17')?.line).toBe('Φεύγει από τη δύναμη στις 24/12');
  });
  it('nothing when not planned, today, past, or already out', () => {
    expect(cadreLeaving({ active: true }, '2026-12-17')).toBeNull();
    expect(cadreLeaving({ active: true, outOn: '2026-12-17' }, '2026-12-17')).toBeNull();
    expect(cadreLeaving({ active: true, outOn: '2026-12-10' }, '2026-12-17')).toBeNull();
    expect(cadreLeaving({ active: false, outOn: '2026-12-24' }, '2026-12-17')).toBeNull();
  });
});

let seq = 0;
const D = '2026-10-14';
const ctx: Ctx = { today: D, newId: () => 'p' + ++seq };
const run = (s: AppState, cmd: Command) => apply(s, cmd, ctx).state;
const AOPLOI = [2, 4, 7, 11, 13];

function world() {
  const s0 = fakeState(45);
  const people = s0.people.map((p) => ({ ...p, si: AOPLOI.includes(p.id) ? 'Ι3 ΑΟΠΛΟ' : 'Ι1', post: null as string | null }));
  let s: AppState = { ...s0, people, settings: { ...s0.settings, phase: 'spen', blocksSpen: s0.settings.blocksSpen.map((b) => (b.kind === 'op' ? { ...b, armed: true } : b)) } };
  s = run(s, { t: 'addBlock', phase: 'spen', name: 'Πύλη', kind: 'other', armed: true, n: 1, per: 2, hrs: '', armLoose: true });
  const b = blocksOf(s.settings, 'spen').find((x) => x.name === 'Πύλη')!;
  const ks = b.posts.map((p) => p.k);
  return { s, ks, id: b.id };
}

describe('unarmed man on a loose armed seat', () => {
  it('draws no weapon move; the armed man on the same duty keeps it', () => {
    const { s, ks, id } = world();
    expect(postsOf(s.settings).find((x) => x.k === ks[0])?.loose).toBe(true);
    const armedMan = 1, unarmedMan = 2;
    const st: AppState = { ...s, guards: { ...s.guards, [D]: { [ks[0]]: armedMan, [ks[1]]: unarmedMan } } };
    const rows = armedRows(st, D);
    expect(rows.map((r) => r.who)).toEqual([armedMan]);
    expect(dutyPicks(st, D).find((p) => p.block === id)?.pids).toEqual([armedMan]);
    const name = blocksOf(st.settings, 'spen').find((b) => b.id === id)!.name; const duty = upper(name);
    expect(dutyEndOf(st, unarmedMan, duty, D)).toBeNull();
    expect(dutyEndOf(st, armedMan, duty, D)).not.toBeNull();
  });
});
