// More than four θάλαμοι in one print: every sheet of the file goes to the preview, the PDF and the printer.
// Why: a file with more than four sheets used to open on its first sheet only, and the saved choice of sheets of an
//   earlier print did the same.
import { describe, expect, it } from 'vitest';
import { paperRooms } from '../src/core/rooms/paper';
import { previewOf, printSetup } from '../src/main/features/print/formPreview';
import { ROOMS_PRINT } from '../src/main/features/roomPrint/words';
import { roomsBook } from '../src/main/excelRooms';
import { openBook } from '../src/main/shared/print/render';
import { roomPlan, world } from './support/room-world';

const ROOMS = 6;
const sixRooms = () => {
  const s = world([1, 2, 3, 4, 5, 6], {
    roomPlans: Array.from({ length: ROOMS }, (_, i) => roomPlan('r' + i, i + 1, 1, 0)),
  });
  return roomsBook(s, { what: 'plan', rooms: paperRooms(s).map((r) => r.key), day: '2027-01-01', pics: [] });
};

describe('a print of six θάλαμοι', () => {
  it('has all six in the print window, also when an earlier print had chosen one sheet', async () => {
    const { data } = await sixRooms();
    const book = await openBook(data);
    const names = book.sheets.map((x) => x.name);
    expect(names).toHaveLength(ROOMS);
    for (const saved of [undefined, { sheets: [names[1]] }]) {
      const su = await printSetup(book, 'x.xlsx', saved, undefined, undefined, undefined, ROOMS_PRINT);
      expect(su.want).toEqual(names);
      expect(su.opts.sheets).toBeUndefined();
    }
  });
  it('shows all six in the preview', async () => {
    const { data } = await sixRooms();
    const pv = await previewOf({ name: 'x.xlsx', data } as never, undefined, undefined, ROOMS_PRINT);
    expect(pv.sheets).toHaveLength(ROOMS);
  });
});
