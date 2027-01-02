// «Ανταλλαγή» says the same soft warnings as the seat of the Θέσεις; it never blocks for them.
import { describe, expect, it } from 'vitest';
import { swapPlan } from '../src/core/duty/swapDuties';
import { NO_WEAPON_TXT } from '../src/core/duty/weaponWarn';
import { postsOn } from '../src/core/duty/posts';
import type { AppState } from '../src/core/model/state';
import { planLines } from '../src/renderer/widgets/swap-duties/model/view';
import { fakeState } from './fixtures';

const T = '2026-11-20';
const WED = '2026-12-02';

/** An armed seat held by man 3, an unarmed one by man 5; man 5 has no weapon number, and the others have one. */
function world() {
  let s: AppState = fakeState(20);
  s = { ...s, settings: { ...s.settings, phase: 'spen' } };
  const posts = postsOn(s.settings, WED);
  const armed = posts.find((p) => p.armed && p.kind !== 'ly')!;
  const unarmed = posts.find((p) => !p.armed && p.kind !== 'ly')!;
  s = {
    ...s,
    people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1', weapon: p.id === 5 ? '' : String(1000 + p.id) })),
    guards: { [WED]: { [armed.k]: 3, [unarmed.k]: 5 } },
  };
  return { s, armed, unarmed };
}

describe('soft warnings of a swap', () => {
  it('names the missing weapon number as the seat line does, and blocks nothing', () => {
    const { s, armed, unarmed } = world();
    const pl = swapPlan(s, { pid: 3, date: WED, k: armed.k }, { pid: 5, date: WED, k: unarmed.k }, T);
    expect(pl.hard).toBeNull();
    expect(pl.soft).toEqual([]);
    expect(pl.notes?.join('|')).toContain(NO_WEAPON_TXT);
    const text = (weapons: boolean) =>
      planLines(pl, String, { leave: true, med: true, outs: true, weapons })
        .map((l) => l.text)
        .join('|');
    expect(text(true)).toContain(NO_WEAPON_TXT);
    expect(text(false)).not.toContain(NO_WEAPON_TXT);
  });

  it('says «Χαλαρά» for an unarmed man on a loose armed seat', () => {
    const { s: a, armed, unarmed } = world();
    const blocksSpen = a.settings.blocksSpen.map((b) => (b.id === armed.block ? { ...b, armLoose: true as const } : b));
    const s = {
      ...a,
      settings: { ...a.settings, blocksSpen },
      people: a.people.map((p) => (p.id === 5 ? { ...p, si: 'Ι3 ΑΟΠΛΟ' } : p)),
    };
    const pl = swapPlan(s, { pid: 3, date: WED, k: armed.k }, { pid: 5, date: WED, k: unarmed.k }, T);
    expect(pl.notes?.join('|')).toContain('Χαλαρά ένοπλη');
  });
});
