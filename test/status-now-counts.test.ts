// «Ιατρικά» and «Ποινές»: the tab, the menu, the list and the tile count the same people. Made-up people only.
import { describe, expect, it } from 'vitest';
import { statusCounts } from '../src/renderer/pages/statuses/model/view';
import { pageItems, tilesOf } from '../src/renderer/pages/statuses/model/whoView';
import { recordCounts, recordRows } from '../src/renderer/widgets/status-lists/model/view';
import type { Status } from '../src/shared/domain';
import { personMap } from '../src/shared/rules';
import { fakeState } from './fixtures';

const TODAY = '2027-01-05';
const NOW = 9 * 60;

// man 0: in force; man 1: starts tomorrow; man 2: out of the strength; man 3: in force and in strength
const world = (type: 'EY' | 'PUN') => {
  const state = fakeState(10);
  const [a, b, c] = state.people;
  c!.active = false;
  const st = (id: string, pid: number, from: string): Status => ({ id, pid, type, from, to: '2027-01-09' }) as Status;
  state.statuses = [st('now', a!.id, TODAY), st('later', b!.id, '2027-01-06'), st('gone', c!.id, '2027-01-02')];
  return { state, pm: personMap(state.people) };
};

describe.each([
  ['med', 'EY'],
  ['pun', 'PUN'],
] as const)('%s', (page, type) => {
  it('tab, menu row and tile count only what is in force now; the list also shows what comes later', () => {
    const { state, pm } = world(type);
    const n = recordCounts(state, pm, TODAY, NOW, false);
    const [now, later] = page === 'med' ? [n.nMed, n.nMedLater] : [n.nPun, n.nPunLater];
    const tile = tilesOf(pageItems(state, pm, page, TODAY, NOW), 's', TODAY)[0]!;
    expect([now, later, tile.n, statusCounts(state, pm, TODAY, NOW)[page]]).toEqual([1, 1, 1, 1]);
    const rows = recordRows({
      state,
      pm,
      mode: page,
      tab: page,
      today: TODAY,
      now: NOW,
      query: '',
      medF: '',
      chDay: TODAY,
    });
    expect(rows.map((s) => s.id).sort()).toEqual(['later', 'now']);
  });
});
