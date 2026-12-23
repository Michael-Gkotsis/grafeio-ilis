// «Εξαγωγή καρτέλας»: the rules of the ticks.
//
// Purpose: sections, «Όλα» / «Κανένα», what is remembered, hidden sections, counts and the title.
// Covering for: src/renderer/features/card-export/model/.
import { describe, expect, it } from 'vitest';
import { cardMenu } from '../src/core/card';
import { cardName } from '../src/renderer/features/card-export/model/name';
import * as P from '../src/renderer/features/card-export/model/pick';
import { TODAY, richState } from './support/card-world';

const s = richState();
const menu = cardMenu(s, { k: 'p', id: 1 }, { k: 'all' }, TODAY);
const sec = (id: string) => menu.sections.find((x) => x.id === id)!;
const info = sec('info');

describe('ticks', () => {
  it('keeps only what differs from the default', () => {
    const on = info.items.find((i) => i.on)!;
    const off = P.setItems(P.NO_TICKS, [on], false);
    expect(off).toEqual({ off: [on.id], on: [] });
    expect(P.isOn(off, on)).toBe(false);
    expect(P.setItems(off, [on], true)).toEqual(P.NO_TICKS);
  });
  it('gives a section all, some or none, and a press turns a half section on', () => {
    const none = P.setItems(P.NO_TICKS, info.items, false);
    expect(P.sectionState(none, info)).toBe('none');
    const some = P.setItems(none, [info.items[0]], true);
    expect(P.sectionState(some, info)).toBe('some');
    const all = P.toggleSection(some, info);
    expect(P.sectionState(all, info)).toBe('all');
    expect(P.sectionState(P.toggleSection(all, info), info)).toBe('none');
  });
  it('«Όλα» and «Κανένα» never tick a sensitive row', () => {
    const all = P.setAll(P.NO_TICKS, menu, true);
    const pick = P.pickOf(menu, all, new Set(), { k: 'all' }, []);
    expect(pick.items.length).toBe(menu.sections.flatMap((x) => x.items).length);
    expect(pick.private).toEqual([]);
    const none = P.pickOf(menu, P.setAll(all, menu, false), new Set(), { k: 'all' }, []);
    expect(P.nothingPicked(none)).toBe(true);
  });
  it('sends a ticked sensitive row only when it has something to write', () => {
    const secrets = menu.sections.flatMap((x) => x.private);
    expect(secrets.length).toBeGreaterThan(0);
    const got = P.privateOn(menu, new Set(secrets.map((r) => r.id)));
    expect(got).toEqual(secrets.filter((r) => !r.empty).map((r) => r.id));
  });
  it('reads bad or forbidden stored ticks as nothing', () => {
    expect(P.readTicks(undefined)).toEqual(P.NO_TICKS);
    expect(P.readTicks({ off: 'x', on: [1, null] })).toEqual(P.NO_TICKS);
    const secret = menu.sections.flatMap((x) => x.private)[0].id;
    expect(P.readTicks({ on: [secret, 'info.a'], off: [secret] })).toEqual({ off: [], on: ['info.a'] });
  });
});

describe('closed functions', () => {
  it('closes nothing when nothing is hidden', () => {
    expect(P.closedParts({}, 'p')).toEqual([]);
  });
  it('closes the parts of a closed function, for its own kind of person', () => {
    const closed = (ids: string[], k: 'p' | 'c') => P.closedParts({ hide: ['@2', ...ids] }, k);
    expect(closed(['guard'], 'p')).toEqual(['duty', 'skips']);
    expect(closed(['guard'], 'c')).toEqual([]);
    expect(closed(['cadre.duty'], 'c')).toEqual(['duty', 'info.group', 'info.limit', 'info.si']);
    expect(closed(['records'], 'c')).toEqual(['leave', 'apal', 'pun', 'med', 'other']);
    expect(closed(['weapons', 'outs'], 'p')).toEqual(['outs', 'wmoves', 'info.dn', 'info.weapon', 'info.material']);
  });
  it('a closed row leaves the menu and its section stays', () => {
    const rows = (closed: string[]) =>
      cardMenu(s, { k: 'p', id: 1 }, { k: 'all' }, TODAY, closed)
        .sections.find((x) => x.id === 'info')!
        .items.map((i) => i.id);
    expect(rows([])).toContain('info.weapon');
    expect(rows(['info.weapon'])).toEqual(rows([]).filter((i) => i !== 'info.weapon'));
  });
  it('«Ιατρικά» closed: the health note leaves the sensitive rows of a soldier, the other notes stay', () => {
    const closed = P.closedParts({ hide: ['@2', 'records.med'] }, 'p');
    const notes = (c: string[]) =>
      cardMenu(s, { k: 'p', id: 1 }, { k: 'all' }, TODAY, c)
        .sections.find((x) => x.id === 'notes')!
        .private.map((i) => i.id);
    expect(notes([])).toContain('notes.health');
    expect(notes(closed)).toEqual(notes([]).filter((i) => i !== 'notes.health'));
  });
});

describe('words', () => {
  it('counts fields, lists and signatures', () => {
    expect(P.sectionCount(P.NO_TICKS, info, 0).text).toMatch(/^\d+ από \d+$/);
    expect(P.sectionCount(P.NO_TICKS, sec('sig'), 2)).toEqual({ text: '2', open: true });
  });
  it('says the person with rank and initial', () => {
    expect(cardName({ rank: 'ΣΤΡ', spec: 'ΤΘ', last: 'ΔΕΙΓΜΑΤΑΣ', first: 'ΝΙΚΟΣ' })).toBe('ΣΤΡ (ΤΘ) ΔΕΙΓΜΑΤΑΣ Ν.');
  });
});
