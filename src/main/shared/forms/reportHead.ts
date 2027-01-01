// The last step of an Έντυπο sheet (main/reports.ts `fillSheet`): the designed header, the signatures and the moves,
//   the own pictures of the Έντυπο and the print titles.
//
// Purpose: `signReport`.
// Does NOT: fill the tables of the sheet (main/reports.ts does) or decide where the pictures go (Report.images).
// Owner layer: main (architecture), `shared/forms`. Imports core, shared/excel/xlsx and this folder.
// Why: kept out of main/reports.ts so that `fillSheet` (oversize, ratchet baseline) does not grow.
//   @decision Michael 13/11: document headers with pictures; own pictures on the Έντυπα.
// Covering test: test/report-head-images.test.ts, test/head-gaps.test.ts, test/doc-head-excel.test.ts.
import { hkDate, type ISODate } from '../../../core/lib/dates';
import { TODAY, headFor } from '../../../core/forms/docHead';
import type { LayoutSheet } from '../../../core/forms/layout';
import type { AppState } from '../../../core/model/state';
import type { Report } from '../../../core/model/reportTypes';
import type { Sheet, Workbook } from '../excel/xlsx';
import { blockOf } from '../../layout';
import { pictureWarnings } from '../images';
import { applyHead, headBlocks, placeImages, type HeadDone } from './headWrite';
import { signSheets } from './sign';

/** Where the head, date, title and signature names of the sheet are (cell refs). */
export type ReportParts = Record<'head' | 'date' | 'title' | 'names', string[]>;
/** What `fillSheet` hands over: `end` = the last row of the last item; `titles` = [heading row, first data row]. */
export interface ReportSign {
  sheet: string;
  parts: ReportParts;
  end: number;
  d: ISODate;
  headId?: string;
  cols: number;
  warnings: string[];
  titles: [number, number] | null;
}

/**
 * Signs the Έντυπο sheet. A designed header (Settings › Επικεφαλίδες εγγράφων) takes the place of today's header and
 * place/date first; the own pictures go last, so their places are final. Print: the heading row on every page (one
 * table only) and a picture «Σε όλες τις σελίδες» above the table repeats with it.
 */
export async function signReport(
  wb: Workbook,
  ws: Sheet,
  s: AppState,
  r: Report,
  o: ReportSign,
): Promise<LayoutSheet[]> {
  const { parts } = o;
  let end = o.end;
  const hd = headFor(s.settings, 'reports', o.headId ?? r.hdId ?? TODAY);
  let hdone: HeadDone | null = null;
  if (hd) {
    const dateText =
      (parts.date[0] && String(ws.get(parts.date[0]) ?? '')) ||
      (s.settings.place ? s.settings.place + ', ' : '') + hkDate(o.d);
    hdone = await applyHead(wb, ws, s, hd, { cols: o.cols, old: parts.head, dates: parts.date, dateText, day: o.d });
    const k = hdone;
    const sh = (x: string) => x.replace(/\d+$/, (n) => String(k.shift(+n)));
    parts.head = k.head;
    parts.date = k.date;
    parts.title = parts.title.map(sh);
    parts.names = parts.names.map(sh);
    end = k.shift(end);
  }
  o.warnings.push(...pictureWarnings(s.settings, 'reports', o.headId ?? r.hdId ?? TODAY, r.images));
  // signatures: at {ΥΠΟΓΡΑΦΕΣ} (of the Έντυπο or of the Settings), or at the template's signatures if it has its own
  const title = blockOf(ws, 'title', parts.title);
  const more = hdone
    ? [...headBlocks(wb, ws, hdone), title]
    : [blockOf(ws, 'head', parts.head), blockOf(ws, 'date', parts.date), title];
  const part = { ws, key: 'main', more, after: end, names: parts.names, designed: !!hd, spanHead: r.kind === 'blank' };
  const layout = await signSheets(wb, [part], s, 'reports', r.sigs, o.warnings, () => r.layout);
  // in the print only the table shrinks or grows; header, date, title and signatures keep their size
  wb.markFixed(ws.name, layout[0]?.blocks || []);
  // own pictures: last, so the places are final (header, signatures and moves are done)
  const placed = r.images?.length ? placeImages(wb, ws, r.images, end) : [];
  const repeatAll = new Set(
    (r.images || []).flatMap((x, i) => (x.pages === 'all' && x.at.rel === 'top' ? ['img' + i] : [])),
  );
  if (placed.length && layout[0]) {
    layout[0].blocks.push(...placed);
    layout[0].end = end;
  }
  const sh = (n: number) => (hdone ? hdone.shift(n) : n);
  const titleRows = o.titles ? [sh(o.titles[0]), sh(o.titles[1]) - 1] : null;
  if (titleRows) wb.setPrintTitles(o.sheet, titleRows[0], titleRows[1]);
  // a picture «Σε όλες τις σελίδες» above the table: the repeated rows start at the top and take it; else first page only
  if (titleRows && placed.some((b) => repeatAll.has(b.id) && b.r2 < titleRows[0]))
    wb.setPrintTitles(o.sheet, 1, titleRows[1], true);
  return layout;
}
