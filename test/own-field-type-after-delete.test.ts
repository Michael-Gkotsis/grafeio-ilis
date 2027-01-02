// An own field can change its type again when the only person who had a value is deleted.
// Why: the stored value of the deleted person stayed, so the type stayed locked for ever.
import { describe, expect, it } from 'vitest';
import { apply, type Command } from '../src/shared/commands';
import { draftOf } from '../src/renderer/features/own-fields/model/view';
import type { AppState } from '../src/shared/domain';
import { fakeState } from './fixtures';

let n = 0;
const run = (s: AppState, c: unknown): AppState =>
  apply(s, c as Command, { today: '2026-12-16', newId: () => 'o' + ++n }).state;
const field = (over: object = {}) => ({ name: 'ΣΧΟΛΗ', kind: 'text', who: 'pc', desk: 'main', ...over });
const withValue = (key: (s: AppState) => string): AppState => {
  const s = run(fakeState(4), { t: 'saveOwnField', field: field() });
  return run(s, { t: 'setOwnVals', who: key(s), vals: { [s.ownFields![0].id]: 'ΤΕΧΝΙΚΗ' } });
};
const retype = (s: AppState): AppState =>
  run(s, { t: 'saveOwnField', field: field({ id: s.ownFields![0].id, kind: 'date' }) });

const cadre = (s: AppState): AppState =>
  run(s, { t: 'saveCadre', cadre: { rank: 'ΛΧΙΑΣ', last: 'ΔΟΚΙΜΟΣ', first: 'ΝΙΚΟΣ', hk: 'Λοχίας' } });

describe('own field type after a delete', () => {
  it('unlocks when the only holder, a cadre member, is deleted', () => {
    let s = cadre(fakeState(4));
    const id = s.cadreList.at(-1)!.id;
    s = run(s, { t: 'saveOwnField', field: field() });
    s = run(s, { t: 'setOwnVals', who: 'c:' + id, vals: { [s.ownFields![0].id]: 'ΤΕΧΝΙΚΗ' } });
    expect(() => retype(s)).toThrow('Το είδος δεν αλλάζει');
    s = retype(run(s, { t: 'deleteCadre', id }));
    expect(s.ownFields![0].kind).toBe('date');
    expect(s.ownFields![0].vals).toEqual({});
  });

  it('unlocks when the only holder, a soldier, is deleted', () => {
    const s = withValue((x) => 'p:' + x.people[0].id);
    expect(() => retype(s)).toThrow('Το είδος δεν αλλάζει');
    const gone = retype(run(s, { t: 'deletePerson', pid: s.people[0].id }));
    expect(gone.ownFields![0].kind).toBe('date');
  });

  it('lets a choice go that only a deleted person holds', () => {
    let s = run(fakeState(4), { t: 'saveOwnField', field: field({ kind: 'list', items: ['ΑΛΦΑ', 'ΒΗΤΑ'] }) });
    s = run(s, { t: 'setOwnVals', who: 'p:' + s.people[0].id, vals: { [s.ownFields![0].id]: 'ΑΛΦΑ' } });
    expect(draftOf(s.ownFields![0], s).choices[0].used).toBe(true);
    s = run(s, { t: 'deletePerson', pid: s.people[0].id });
    expect(draftOf(s.ownFields![0], s).choices[0].used).toBe(false);
  });
});
