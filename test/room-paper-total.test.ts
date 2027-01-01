// «ΚΑΛΥΨΗ ΘΑΛΑΜΩΝ» of a total says the same lines and numbers as the table of the screen with every line open.
import { describe, expect, it } from 'vitest';
import { officeNodes, type OrgFile } from '../src/core/org';
import { coverCells } from '../src/core/rooms/paper';
import { coverOffice, totalCoverTable } from '../src/core/rooms/paperTotal';
import { roomStates } from '../src/core/rooms/offices';
import { upper } from '../src/core/lib/text';
import { officeCovers, totalTable } from '../src/renderer/pages/rooms/model/total';
import { roomsBook } from '../src/main/excelRooms';
import { DAY, SELF, joinedRooms, office, offices } from './support/room-offices';

const ORG: OrgFile = {
  self: office(SELF, 'Μονάδα'),
  children: [office('a', '1ος Λόχος'), office('b', '2ος Λόχος')],
  below: [{ ...office('c', '1η Διμοιρία'), up: 'b', via: 'b' }],
  remindDays: 1,
};

function both(kind?: 's' | 'c') {
  const covers = officeCovers(roomStates(joinedRooms().joined), DAY, kind);
  const nodes = officeNodes(ORG, true);
  const screen = totalTable(nodes, covers, new Set([SELF, 'a', 'b', 'c']));
  const paper = totalCoverTable(nodes, new Map(offices().map((o) => [o.office.id, coverOffice(o.state, DAY, kind)])));
  return { screen, paper };
}

describe.each([undefined, 's', 'c'] as const)('the paper of a total (side %s)', (kind) => {
  it('has the lines of the screen and its numbers', () => {
    const { screen, paper } = both(kind);
    const extra = { hold: screen.hold, off: screen.off };
    expect(paper.rows.map((r) => [String(r[0]).trim(), ...r.slice(1)])).toEqual(
      screen.lines.map((l) => [
        upper(l.line.name),
        ...coverCells(l.line, l.line.drawn && !l.line.rest, extra, l.line.tonight.in),
      ]),
    );
    expect(paper.total.slice(1)).toEqual(coverCells(screen.total, true, extra, screen.total.tonight.in));
    expect(paper.strong).toEqual(screen.lines.flatMap((l, i) => (l.room ? [] : [i])));
  });
});

describe('the book', () => {
  it('writes the offices and the total', async () => {
    const { paper } = both();
    const made = await roomsBook(offices()[0].state, { what: 'cover', rooms: [], day: DAY }, paper);
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(made.data as never);
    const first: string[] = [];
    wb.worksheets[0].eachRow((row) => first.push(String(row.getCell(1).value ?? '')));
    expect(first).toEqual(expect.arrayContaining(['ΓΡΑΦΕΙΟ', '1ος ΛΟΧΟΣ', '2ος ΛΟΧΟΣ', '   1η ΔΙΜΟΙΡΙΑ', 'ΣΥΝΟΛΟ']));
  });
});
