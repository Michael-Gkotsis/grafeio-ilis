// The first version of a service is deleted: the camp still offers the service and keeps its links.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/core/commands';
import { campChoices, linkPosts } from '../src/core/camp/links';
import { postsOn, seatAlias } from '../src/core/duty/posts';
import { blocksOf } from '../src/core/model/settingsAccess';
import type { AppState } from '../src/core/model/state';
import { serviceSeats } from '../src/renderer/widgets/camp/model/draw';
import { fakeState } from './fixtures';

const run = (s: AppState, c: Command) => apply(s, c, { today: '2027-01-02', newId: () => 'n1' }).state;

describe('deleted first version', () => {
  it('the service stays a choice under the same id, with its seats', () => {
    let s = fakeState(8);
    const phase = s.settings.phase;
    const first = blocksOf(s.settings).find((b) => b.kind !== 'ly' && !b.hidden)!;
    const keys = postsOn(s.settings, '2027-01-02')
      .filter((p) => p.block === first.id)
      .map((p) => p.k);
    s = run(s, { t: 'blockVersion', phase, id: first.id, from: '2027-01-10' });
    s = run(s, { t: 'delBlock', phase, id: first.id });
    const choice = campChoices(s.settings).find((c) => c.name === first.name);
    expect(choice?.id).toBe(first.id);
    const link = { t: 'svc' as const, id: first.id, name: first.name };
    const day = postsOn(s.settings, '2027-01-12');
    const alias = seatAlias(s.settings, phase);
    expect(linkPosts(link, day, alias)).toHaveLength(keys.length);
    expect(linkPosts({ ...link, seats: [keys[0]] }, day, alias)).toHaveLength(1);
    expect(serviceSeats(s.settings, first.id)).toHaveLength(keys.length);
    // when the version is deleted too, this set no longer has the service (another set may)
    const version = blocksOf(s.settings).find((b) => b.of === first.id)!;
    s = run(s, { t: 'delBlock', phase, id: version.id });
    expect(campChoices(s.settings).some((c) => c.id === first.id && !c.set)).toBe(false);
  });
});
