// Λ/Υ and Δ/Υ as two services: how old data reads (core/model/splitLy.ts) and what a write of caps keeps for an older app.
import { describe, it, expect } from 'vitest';
import { lyPick, lyWrite, splitLy, svcIds } from '../src/core/model/splitLy';
import { blocksOf, everyBlock, type BlockDef } from '../src/shared/domain';
import { postsOf } from '../src/shared/rules';
import { fakeState } from './fixtures';

const joint = (over: Partial<BlockDef> = {}, posts: Partial<BlockDef['posts'][number]>[] = []): BlockDef =>
  ({
    id: 'ly',
    kind: 'ly',
    name: 'Λ/Υ και Δ/Υ',
    posts: [
      { k: 'ly', label: 'Λ/Υ', code: 'ΛΥ', ...posts[0] },
      { k: 'dy', label: 'Δ/Υ', code: 'ΔΥ', ...posts[1] },
    ],
    ...over,
  }) as BlockDef;
const halves = (b: BlockDef) => splitLy([b]);

describe('splitLy', () => {
  it('two services with the post keys of before, in the place of the joint one', () => {
    const list = fakeState(3).settings.blocks;
    const out = splitLy(list);
    expect(out.slice(0, 2).map((b) => [b.id, b.name, b.posts.map((p) => p.k)])).toEqual([
      ['ly1', 'Λ/Υ', ['ly']],
      ['dy1', 'Δ/Υ', ['dy']],
    ]);
    expect(out.slice(2)).toEqual(list.filter((b) => b.id !== 'ly'));
  });
  it('the same list gives the same list; a list with no joint block comes back itself', () => {
    const list = [joint()];
    expect(splitLy(list)).toBe(splitLy(list));
    const out = splitLy(list);
    expect(splitLy(out)).toBe(out);
    const s = fakeState(3);
    expect(blocksOf(s.settings)).toBe(blocksOf(s.settings));
    expect(everyBlock(s.settings).some((b) => b.id === 'ly')).toBe(false);
    expect(
      postsOf(s.settings)
        .slice(0, 2)
        .map((p) => p.k),
    ).toEqual(['ly', 'dy']);
  });
  it('marks of the block go to both; a post mark goes to its own service', () => {
    for (const b of halves(joint({ hidden: true }))) expect(b.hidden).toBe(true);
    for (const b of halves(joint({ gone: '2026-10-01' })))
      expect(b).toMatchObject({ gone: '2026-10-01', hidden: true });
    const [ly, dy] = halves(joint({}, [{ gone: '2026-10-01', hidden: true }, {}]));
    expect(ly).toMatchObject({ gone: '2026-10-01', hidden: true });
    expect(ly.posts[0]).toMatchObject({ gone: '2026-10-01', hidden: true });
    expect(dy.hidden).toBeUndefined();
    expect(dy.gone).toBeUndefined();
    const [l2, d2] = halves(joint({}, [{}, { hidden: true }]));
    expect([l2.hidden, d2.hidden]).toEqual([undefined, true]);
  });
  it('every other setting of the block goes to both; the seat keeps its own words', () => {
    const out = halves(joint({ armed: true, from: '2026-01-01', weight: 2, hkCol: 'ka' } as Partial<BlockDef>));
    for (const b of out) expect(b).toMatchObject({ armed: true, from: '2026-01-01', weight: 2, hkCol: 'ka' });
    expect(out.map((b) => b.posts[0].code)).toEqual(['ΛΥ', 'ΔΥ']);
  });
});

describe('the old id `ly`', () => {
  it('stands for both services', () => {
    expect(svcIds('ly')).toEqual(['ly1', 'dy1']);
    expect(svcIds('th')).toEqual(['th']);
  });
  it('a joint value counts only while neither service has its own', () => {
    expect(lyPick({ ly: 'off' }, 'ly1')).toBe('off');
    expect(lyPick({ ly: 'off', ly1: 'on' }, 'ly1')).toBe('on');
    expect(lyPick({ ly: 'off', ly1: 'on' }, 'dy1')).toBeUndefined();
  });
  it('a write spreads the joint value first and keeps the stricter one for an older app', () => {
    const bars = (v: string) => v === 'off';
    expect(lyWrite({ ly: 'off' }, 'ly1', 'on', bars)).toEqual({ ly1: 'on', dy1: 'off', ly: 'off' });
    expect(lyWrite({}, 'ly1', 'off', bars)).toEqual({ ly1: 'off', ly: 'off' });
    expect(lyWrite({ ly: 'off' }, 'ly', undefined, bars)).toEqual({});
  });
});
