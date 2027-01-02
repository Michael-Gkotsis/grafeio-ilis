// A new penalty never shares served days with one an older version stored without `fit`, which never moves. Made-up
// people only.
import { describe, expect, it } from 'vitest';
import { emptyState, type AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { punPlace } from '../src/core/statuses/punServe';

const old = (id: string, kind: string, from: string, to: string): Status => ({
  id,
  pid: 1,
  type: 'PUN',
  kind,
  from,
  to,
});
const world = (...statuses: Status[]): AppState => ({ ...emptyState(), statuses });
const OLD = [old('a', 'Κράτηση', '2027-01-15', '2027-01-19')];
const place = (statuses: Status[], from: string, to: string, kind = 'Κράτηση') =>
  punPlace(world(...statuses), { kind, from, to }, 1, 'after');

describe('a new penalty and an old one without fit', () => {
  it('starts after it when its days would run into it', () => {
    const fit = { ...old('f', 'Φυλάκιση', '2027-01-12', '2027-01-14'), days: 3, fit: true as const };
    // «μετά»: after the φυλάκιση means 15–17, which are days of the old κράτηση
    expect(place([fit, ...OLD], '2027-01-12', '2027-01-14')).toMatchObject({ from: '2027-01-20', to: '2027-01-22' });
  });
  it('also when only its last days would run into it', () => {
    const p = punPlace(world(...OLD), { kind: 'Κράτηση', from: '2027-01-13', to: '2027-01-14' }, 1, 'fek');
    expect(p).toMatchObject({ from: '2027-01-13', to: '2027-01-14' });
    const hosp: Status = { id: 'n', pid: 1, type: 'NOS', from: '2027-01-14', to: '2027-01-14' };
    expect(place([hosp, ...OLD], '2027-01-13', '2027-01-14')).toMatchObject({ from: '2027-01-20', to: '2027-01-21' });
  });
});
