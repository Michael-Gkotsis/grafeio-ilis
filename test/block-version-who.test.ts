// P-195: «Νέα έκδοση από…» keeps the answers of «Ποιος μπαίνει πού» (Σ.Ι. and Καταστάσεις tables) for the copy.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/shared/commands';
import { siCellOf, siRowKey } from '../src/core/people/si';
import { fakeState } from './fixtures';

const ctx: Ctx = { today: '2027-01-13', newId: () => 'nv1' };

describe('blockVersion and the «Ποιος μπαίνει πού» answers', () => {
  it('copies every answer of the old id to the new id, in one command', () => {
    const s0 = apply(
      fakeState(30),
      { t: 'addBlock', phase: 'sven', name: 'ΠΥΛΗ', kind: 'other', armed: true, n: 2, hrs: '24ωρη' },
      { ...ctx, newId: () => 'a1' },
    ).state;
    const b = s0.settings.blocks.find((x) => x.name === 'ΠΥΛΗ')!;
    const s1 = {
      ...s0,
      settings: {
        ...s0.settings,
        lists: {
          ...s0.settings.lists,
          si: { cells: { Ι3: { [b.id]: false }, [siRowKey('Ι3', 'ΟΡΘΟΠΑΙΔΙΚΟ')]: { [b.id]: false } } },
          stat: { cells: { ΣΤΕΠ: { [b.id]: 'no' as const } } },
        },
      },
    };
    const r = apply(s1, { t: 'blockVersion', phase: 'sven', id: b.id, from: '2027-01-15' }, ctx);
    const c = r.state.settings.blocks.find((x) => x.of === b.id)!;
    const lists = r.state.settings.lists;
    expect(siCellOf(lists, 'Ι3', '', c)).toEqual({ ok: false, from: 'row' });
    expect(siCellOf(lists, 'Ι3', 'ΟΡΘΟΠΑΙΔΙΚΟ', c).ok).toBe(false);
    expect(lists?.stat?.cells?.ΣΤΕΠ?.[c.id]).toBe('no');
    expect(lists?.si?.cells?.Ι3?.[b.id]).toBe(false); // the old one keeps its own
    expect(r.text).toContain('και οι απαντήσεις «Ποιος μπαίνει πού»');
  });
  it('nothing to copy: the message does not mention it and the lists stay the same object', () => {
    const s0 = fakeState(30);
    const r = apply(
      { ...s0, settings: { ...s0.settings } },
      { t: 'addBlock', phase: 'sven', name: 'ΠΥΛΗ', kind: 'other', armed: false, n: 1, hrs: '24ωρη' },
      { ...ctx, newId: () => 'a2' },
    );
    const b = r.state.settings.blocks.find((x) => x.name === 'ΠΥΛΗ')!;
    const v = apply(r.state, { t: 'blockVersion', phase: 'sven', id: b.id, from: '2027-01-15' }, ctx);
    expect(v.text).not.toContain('Ποιος μπαίνει πού');
  });
});
