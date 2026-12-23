// Reads a made «Ατομική καρτέλα» and checks that every text has room in its cell (test helper).
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { lineH, linesOf } from '../../src/main/textfit';
import { personCardBook } from '../../src/main/excelCard';
import { finishCard } from '../../src/main/excelCardPages';
import { signMade } from '../../src/main/exports';
import type { AppState } from '../../src/shared/domain';
import type { CardPick, CardWho } from '../../src/core/card';
import { TODAY } from './card-world';

/** The whole file as the export makes it: the book, signatures (when ticked) and the pages. */
export async function cardFile(s: AppState, who: CardWho, pick: CardPick) {
  const m = await personCardBook(s, who, pick, TODAY);
  const g = await signMade(m.data, s, 'personCard', m.marks, m.signed ? undefined : [], undefined, TODAY);
  return { name: m.name, made: m, data: await finishCard(g.data, m.card), warnings: g.warnings };
}

export async function readSheet(data: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data as never);
  return wb.worksheets[0];
}

/** Every XML of the file as one text. */
export async function allXml(data: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(data);
  const parts = await Promise.all(
    Object.values(zip.files)
      .filter((f) => !f.dir)
      .map((f) => f.async('string')),
  );
  return parts.join('\n');
}

const colPx = (ws: ExcelJS.Worksheet, c: number) => Math.floor((ws.getColumn(c).width ?? 8.43) * 7);

/** Problems of fit: one line per cell that has no room, and per merge that lies on another. Empty = all good. */
export function fitProblems(ws: ExcelJS.Worksheet): string[] {
  const merges = ((ws.model as { merges?: string[] }).merges || []).map((m) => {
    const [a, b] = m.split(':').map((x) => ws.getCell(x));
    return { r1: +a.row, c1: +a.col, r2: +b.row, c2: +b.col, m };
  });
  const overlaps = merges.flatMap((a, i) =>
    merges
      .slice(i + 1)
      .filter((b) => a.r1 <= b.r2 && b.r1 <= a.r2 && a.c1 <= b.c2 && b.c1 <= a.c2)
      .map((b) => a.m + ' πάνω στο ' + b.m),
  );
  const cells: string[] = [];
  ws.eachRow((row) =>
    row.eachCell((cell) => {
      if (cell.value === null || (cell.isMerged && cell.master.address !== cell.address)) return;
      const merge = merges.find((m) => m.r1 === +cell.row && m.c1 === +cell.col);
      const [c2, r2] = merge ? [merge.c2, merge.r2] : [+cell.col, +cell.row];
      let w = 0;
      for (let c = +cell.col; c <= c2; c++) w += colPx(ws, c);
      let h = 0;
      for (let r = +cell.row; r <= r2; r++) h += ws.getRow(r).height ?? 15;
      const font = { name: cell.font?.name || 'Calibri', sz: cell.font?.size || 11, b: !!cell.font?.bold };
      const indent = cell.alignment?.indent ? 10 : 0;
      const lines = linesOf(String(cell.value), font, w - 8 - indent);
      if (!(lines * lineH(font) <= h)) cells.push(cell.address + ' ' + lines + ' γραμμές σε ' + h + ': ' + cell.value);
    }),
  );
  return [...overlaps, ...cells];
}
