// «Ξαναγέμισε» says «Χωρίς άλλη επιλογή» as the day fill does, so the toast shows the list.
import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/commands';
import { NO_WEAPON_TXT } from '../src/core/duty/weaponWarn';
import { postsOn } from '../src/core/duty/posts';
import type { AppState } from '../src/core/model/state';
import { splitFill, warnParts } from '../src/renderer/entities/fill-warn';
import { refillToast } from '../src/renderer/pages/guard/model/refillToast';
import { fakeState } from './fixtures';

const T = '2026-11-20';
const WED = '2026-12-02';
const THU = '2026-12-03';
const ctx = { today: T, newId: () => 'r1' };

function world() {
  let s: AppState = fakeState(30);
  s = { ...s, settings: { ...s.settings, phase: 'spen' } };
  const armed = postsOn(s.settings, WED).find((p) => p.armed && p.kind !== 'ly')!;
  // only man 3 has a weapon number, and he may not serve any more
  s = {
    ...s,
    people: s.people.map((p) => ({ ...p, post: null, si: 'Ι1', weapon: p.id === 3 ? '100' : '' })),
    caps: { 3: { none: 'δοκιμή' } } as unknown as AppState['caps'],
    guards: { [WED]: { [armed.k]: 3 }, [THU]: { [armed.k]: 3 } },
  };
  return { s, armed };
}

describe('the text of refillBroken', () => {
  it('ends with the warnings of the fill, in the form the toast reads', () => {
    const { s, armed } = world();
    const r = apply(s, { t: 'refillBroken', seats: [{ date: WED, k: armed.k }] }, ctx);
    const { items } = splitFill(r.text);
    expect(items).toHaveLength(1);
    expect(items[0]).toContain(NO_WEAPON_TXT);
    expect(warnParts(items[0]).day).toBeUndefined();
    const toast = refillToast(s, r.text, 1);
    expect(toast.tone).toBe('warn');
    expect(toast.items).toHaveLength(1);
    expect(toast.text).toMatch(/^Ξαναγέμισε 1 θέση\..*\.$/);
  });

  it('says the day of each warning when it fills more than one day', () => {
    const { s, armed } = world();
    const seats = [WED, THU].map((date) => ({ date, k: armed.k }));
    const { items } = splitFill(apply(s, { t: 'refillBroken', seats }, ctx).text);
    expect(items.map((x) => warnParts(x).day)).toEqual(['02/12', '03/12']);
  });
});
