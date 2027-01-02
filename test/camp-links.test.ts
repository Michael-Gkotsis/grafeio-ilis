// The pieces of the camp and which seats a link of a place means (core/camp/{pieces,links}.ts).
import { describe, expect, it } from 'vitest';
import { campChoices, linkPosts, sameLink } from '../src/core/camp/links';
import { CAMP_PIECES, isPlace, spotOf } from '../src/core/camp/pieces';
import type { Post } from '../src/core/model/duty';
import type { PlanItem } from '../src/core/plan/types';
import { emptyState } from '../src/core/model/state';

const item = (x: Partial<PlanItem>): PlanItem => ({ id: 'a', k: 'place', x: 0, y: 0, w: 40, h: 40, ...x });
const post = (k: string, block: string, of?: string) => ({ k, block, ...(of && { of }) }) as Post;

describe('the pieces of the camp', () => {
  it('are all loose, each kind once', () => {
    expect(CAMP_PIECES.every((p) => p.loose)).toBe(true);
    expect(new Set(CAMP_PIECES.map((p) => p.k)).size).toBe(CAMP_PIECES.length);
    expect(CAMP_PIECES.filter((p) => isPlace(item({ k: p.k }))).map((p) => p.k)).toEqual(['place', 'route']);
  });
  it('put the mark of a place in its middle and that of a route half way along it', () => {
    expect(spotOf(item({ x: 100, y: 200 }))).toEqual({ x: 120, y: 220 });
    const route = item({
      k: 'route',
      x: 10,
      y: 10,
      w: 100,
      h: 300,
      pts: [
        [0, 0],
        [100, 0],
        [100, 300],
      ],
    });
    expect(spotOf(route)).toEqual({ x: 110, y: 110 });
  });
});

describe('the links of a place', () => {
  it('offer each service once, never a deleted one or a newer version', () => {
    const { settings } = emptyState();
    const list = campChoices(settings);
    const ids = list.filter((c) => c.t === 'svc').map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const [first, second, ...rest] = settings.blocks;
    const changed = {
      ...settings,
      blocks: [{ ...first!, hidden: true }, { ...second!, id: 'v2', of: second!.id }, ...rest],
    };
    const after = campChoices({ ...changed, blocksSpen: [] }).map((c) => c.id);
    expect(after).not.toContain(first!.id);
    expect(after).not.toContain('v2');
    expect(sameLink({ t: 'svc', id: ids[0]!, name: '' }, list[0]!)).toBe(true);
  });
  it('mean every seat of the service, also of its newer version', () => {
    const posts = [post('a1', 'A'), post('b1', 'B'), post('a2', 'A2', 'A')];
    expect(linkPosts({ t: 'svc', id: 'A', name: '' }, posts).map((p) => p.k)).toEqual(['a1', 'a2']);
    const alias = new Map([['n1', 'a1']]);
    const now = [post('n1', 'A2', 'A'), post('n2', 'A2', 'A')];
    expect(linkPosts({ t: 'svc', id: 'A', seats: ['a1'], name: '' }, now, alias).map((p) => p.k)).toEqual(['n1']);
    expect(linkPosts({ t: 'cadre', id: 'A', name: '' }, posts)).toEqual([]);
  });
});
