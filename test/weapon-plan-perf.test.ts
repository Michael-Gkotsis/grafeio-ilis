// PERF: the places of a big weapons room.
// Purpose: 3 000 weapons on 60 racks are placed in under 30 ms.
import { describe, expect, it } from 'vitest';
import { armoryOf, type PlanWeapon } from '../src/core/armory/places';
import { starterPlan } from '../src/core/armory/starter';

describe('the places of 3 000 weapons', () => {
  it('under 30 ms', () => {
    const letters = [...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'];
    const weapons: PlanWeapon[] = Array.from({ length: 3000 }, (_, i) => ({
      assetKey: 'a' + i,
      weapon: String(100000 + i),
      type: '',
      rack: letters[i % letters.length]!,
      wpos: String(Math.floor(i / letters.length) + 1),
      out: i % 7 === 0,
      why: '',
    }));
    let n = 0;
    const plans = [starterPlan(weapons, () => 'n' + n++)];
    armoryOf(plans, weapons);
    const t = performance.now();
    const a = armoryOf(plans, weapons);
    expect(performance.now() - t).toBeLessThan(30);
    expect(a.off).toHaveLength(0);
  });
});
