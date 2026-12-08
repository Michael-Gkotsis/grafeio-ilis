// P-200 (map part): «Κρύψε τις γραμμές μόνο τις μέρες που δεν έχει θέσεις» = the change `hide` of the rows of a service.
import { describe, expect, it } from 'vitest';
import { apply, type Ctx } from '../src/core/commands';
import { asRowOps, cellMapsOf, type CellMap, type MapSlot, type RowOp } from '../src/core/excel-in/cellMap';
import { aheadOnRows, aheadText } from '../src/core/excel-in/cellMapHide';
import { mapServices } from '../src/core/excel-in/cellMapEdit';
import { backOp, copyInfo, hideOps, rowAfter, shiftSlots } from '../src/core/excel-in/cellMapShift';
import { opsText } from '../src/renderer/features/cell-map/model/rows';
import { fakeState } from './fixtures';

const ctx: Ctx = { today: '2026-10-12', newId: () => 'h1' };
const HIDE: RowOp = { t: 'hide', r: 7, n: 2, svc: 'blk:x' };

describe('the change `hide` (P-200)', () => {
  it('reads only a full change; a map with it is read, and keeps it', () => {
    expect(asRowOps([HIDE])).toEqual([HIDE]);
    expect(asRowOps([{ t: 'hide', r: 7, n: 2 }])).toBeNull();
    expect(asRowOps([{ t: 'hide', r: 0, n: 2, svc: 'blk:x' }])).toBeNull();
    const map: CellMap = {
      id: 'a',
      kind: 'services',
      phase: 'sven',
      name: 'x',
      sheet: 'S',
      hash: 'h',
      done: true,
      slots: [],
      ops: [HIDE],
    };
    expect(cellMapsOf({ cellMaps: [map] })[0].ops).toEqual([HIDE]);
  });

  it('no row and no cell moves; the undo is the same change', () => {
    expect(rowAfter(HIDE, 7)).toBe(7);
    expect(rowAfter(HIDE, 20)).toBe(20);
    const slots: MapSlot[] = [{ ref: 'E7', t: 'seat', k: 'a', part: 'name' }];
    expect(shiftSlots(slots, HIDE)).toEqual(slots);
    expect(shiftSlots(slots, backOp(HIDE))).toEqual(slots);
  });

  it('`copyInfo` lists the hidden rows with their service and never asks about their texts', () => {
    const info = copyInfo([HIDE]);
    expect([...info.keys()]).toEqual([7, 8]);
    expect(info.get(7)).toMatchObject({ svc: 'blk:x', ask: false });
    // a later change moves them with their rows; a deleted row is no longer hidden
    expect([...copyInfo([HIDE, { t: 'del', r: 3, n: 1 }]).keys()]).toEqual([6, 7]);
    expect([...copyInfo([HIDE, { t: 'del', r: 8, n: 1 }]).keys()]).toEqual([7]);
  });

  it('`hideOps` = every row to hide as it is after all the changes, rows next to each other in one change', () => {
    expect(hideOps([HIDE, { t: 'del', r: 3, n: 1 }])).toEqual([{ t: 'hide', r: 6, n: 2, svc: 'blk:x' }]);
    expect(hideOps([{ t: 'del', r: 1, n: 1 }])).toEqual([]);
    // the rows of a copy made for a service are hidden the same way
    expect(hideOps([{ t: 'copy', r: 4, n: 2, to: 5, times: 1, svc: 'blk:y' }])).toEqual([
      { t: 'hide', r: 6, n: 2, svc: 'blk:y' },
    ]);
  });

  it('words: the changes in a line', () => {
    expect(opsText([HIDE])).toBe('κρύβονται 2 γραμμές όταν δεν έχει θέσεις');
    expect(opsText([{ t: 'del', r: 1, n: 1 }, HIDE])).toBe('έφυγαν 1 γραμμή, κρύβονται 2 γραμμές όταν δεν έχει θέσεις');
  });
});

/** «ΚΑΨΙΜΙ» with 2 seats and no dates. */
function dated() {
  let s = apply(
    fakeState(60),
    { t: 'addBlock', phase: 'sven', name: 'ΚΑΨΙΜΙ', kind: 'other', armed: false, n: 2, hrs: '24ωρη' },
    ctx,
  ).state;
  return s;
}

describe('the question before the rows of a service that still has seats go', () => {
  const rowsOf = (s: ReturnType<typeof dated>, name: string) => {
    const svcs = mapServices(s, 'sven');
    const svc = svcs.find((x) => x.label === name)!;
    const slots: MapSlot[] = svc.seats.map((seat, i) => ({ ref: 'E' + (7 + i), t: 'seat', k: seat.k, part: 'name' }));
    return { svcs, slots, svc };
  };

  it('a service with an end day in the future: asked, with its last day', () => {
    let s = dated();
    const id = s.settings.blocks.find((b) => b.name === 'ΚΑΨΙΜΙ')!.id;
    s = apply(s, { t: 'editBlock', phase: 'sven', id, name: 'ΚΑΨΙΜΙ', hrs: {}, to: '2026-10-14' }, ctx).state;
    const { svcs, slots, svc } = rowsOf(s, 'ΚΑΨΙΜΙ');
    const list = aheadOnRows(s, 'sven', slots, { r: 7, n: 2 }, svcs, '2026-10-12');
    expect(list.map((x) => x.value)).toEqual([svc.value]);
    expect(aheadText(list[0])).toBe('Η ΚΑΨΙΜΙ έχει θέσεις ως 14/10.');
    // the rows of another place, or a day after the last day: no question
    expect(aheadOnRows(s, 'sven', slots, { r: 20, n: 2 }, svcs, '2026-10-12')).toEqual([]);
    expect(aheadOnRows(s, 'sven', slots, { r: 7, n: 2 }, svcs, '2026-10-15')).toEqual([]);
  });

  it('a service with no dates: no question (the unit does not have it, or has it always)', () => {
    const s = dated();
    const { svcs, slots } = rowsOf(s, 'ΚΑΨΙΜΙ');
    expect(aheadOnRows(s, 'sven', slots, { r: 7, n: 2 }, svcs, '2026-10-12')).toEqual([]);
  });
});
