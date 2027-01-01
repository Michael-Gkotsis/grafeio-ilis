// The rows of «Ποιοι μπαίνουν» for conditions on own fields (model/ownPick.ts): what is offered and how it changes.
import { describe, expect, it } from 'vitest';
import { choiceList, opsOf, toggleChoice } from '../src/renderer/entities/own-field';
import {
  addOwnCond,
  dropOwnCond,
  freeOwnFields,
  ownCondRows,
  setOwnRule,
} from '../src/renderer/pages/reports/model/ownPick';
import { extraClear, extrasOf } from '../src/renderer/pages/reports/model/pickRows';
import { OWN_MARK } from '../src/core/reports/ownConds';
import { defaultPick } from '../src/shared/reports';
import { run, world } from './support/of-s3a-world';

describe('own conditions of the step', () => {
  it('offers the fields of the kind of person, each once', () => {
    const { s, keys } = world();
    const names = (soldiers: boolean, pk = defaultPick()) => freeOwnFields(s, pk, soldiers).map((f) => 'of:' + f.id);
    expect(names(true)).not.toContain(keys.cad);
    expect(names(false)).toContain(keys.cad);
    const f = s.ownFields!.find((x) => 'of:' + x.id === keys.one)!;
    const pk = addOwnCond(defaultPick(), f);
    expect(names(true, pk)).not.toContain(keys.one);
    expect(ownCondRows(s, pk)).toMatchObject([{ k: keys.one, rule: { op: 'any' } }]);
    expect(pk.eids).toEqual([OWN_MARK]);
    expect(dropOwnCond(pk, keys.one)).toEqual(defaultPick());
  });
  it('«Όλα» only for many; chips: the list, then old names still held', () => {
    const { s, keys } = world();
    const field = (k: string, st = s) => st.ownFields!.find((x) => 'of:' + x.id === k)!;
    expect(opsOf(field(keys.one))).not.toContain('all');
    expect(opsOf(field(keys.many))).toContain('all');
    const f = field(keys.one);
    const less = run(s, { t: 'saveOwnField', field: { ...f, items: ['Β', 'Δ'] } });
    expect(choiceList(field(keys.one, less))).toEqual(['Β', 'Δ', 'Γ']);
    const r = toggleChoice(f, { op: 'any' }, 'Γ');
    expect(r.v).toEqual(['Γ']);
    expect(toggleChoice(f, r, 'Γ').v).toEqual([]);
    const pk = setOwnRule(addOwnCond(defaultPick(), f), keys.one, r);
    expect(pk.own?.list[0].rule.v).toEqual(['Γ']);
  });
  it('«Βγάλε» of the specialty keeps the own conditions', () => {
    const { s, keys } = world();
    const f = s.ownFields!.find((x) => 'of:' + x.id === keys.yes)!;
    const pk = { ...addOwnCond({ ...defaultPick(), eids: ['ΟΔΗΓΟΣ'] }, f) };
    expect(extrasOf(s, pk, true).find((x) => x.id === 'eids')?.has).toBe(true);
    const next = { ...pk, ...extraClear('eids', pk) };
    expect(next.own?.list).toHaveLength(1);
    expect(next.own?.eids).toBeUndefined();
  });
});
