// The early departure («προαναχώρηση») of a leave in the Excel «Άδειες».
//
// Purpose: `parsePre` (a cell «30/11/2026 14:00» to a day and an optional time), `candPre` (the early departure of a
//   row read from the Excel) and `timesPatch` (the changes of the departure time, the return time and the early
//   departure between a row of the Excel and a record of the app).
// Does NOT: read the table (statusesIn.ts) or decide which records are new (statusDiff.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React); imports core/statuses and core/model.
// Why: Michael 28/11: the column ΠΡΟΑΝΑΧΩΡΗΣΗ is appended only when a leave has an early departure; «ΑΠΟ» is then the
//   official first day, and the «Ώρα αναχώρησης» stays empty (the time is in the early departure column).
// Covering tests: test/proanaxorisi-excel.test.ts.
import type { ISODate } from '../lib/dates';
import type { CellValue } from './roster';
import type { Status, TypeKey } from '../model/status';
import { cellTime, lvStart, normTime, preOf, timeNames } from '../statuses/hours';
import { parseDate } from './cellText';
import { type StatusKind, TIME_KINDS } from './fields';

/** The part of a row read from the Excel (`Cand` of statusesIn.ts) that the times and the early departure use. */
interface PreCand {
  from: ISODate;
  leaveFrom?: ISODate;
  fromTime?: string;
  toTime?: string;
  noEnd?: boolean;
}
/** «30/11/2026 14:00», «30/11/2026» or an Excel date (with a time) to a day and an optional time; null when empty. */
export function parsePre(v: CellValue): { date: ISODate; time: string } | null {
  if (v == null || v === '') return null;
  if (v instanceof Date) {
    const d = parseDate(v);
    const t = cellTime(v);
    return d ? { date: d, time: t && t !== '00:00' ? t : '' } : null;
  }
  const m = /^(.*?)\s+(\d{1,2}\s*[:.]\s*\d{2})$/.exec(String(v).trim());
  const date = parseDate(m ? m[1] : v);
  if (!date) return null;
  return { date, time: m ? normTime(m[2].replace(/\s+/g, '')) || '' : '' };
}
/**
 * The early departure of a leave row: «ΑΠΟ» is the official day, the early departure is in its own column (before
 * «ΑΠΟ», at most 3 days). Changes `c` in place: `from` becomes the early departure and `leaveFrom` the official day.
 */
export function candPre(c: PreCand, cell: CellValue, from: ISODate): void {
  const pre = parsePre(cell);
  if (!pre || pre.date >= from || Date.parse(from) - Date.parse(pre.date) > 4 * 86400000) return;
  c.leaveFrom = from;
  c.from = pre.date;
  if (pre.time) c.fromTime = pre.time;
  else delete c.fromTime;
}
/**
 * The time changes of a row against a record (`patch` and `what` are filled in place): the early departure changes
 * the departure day (`from`), the official day (`leaveFrom`) and the departure time together; otherwise the
 * departure time and the return time, each only when the Excel has its column.
 */
export function timesPatch(
  kind: StatusKind,
  has: (k: string) => boolean,
  c: PreCand,
  cur: Status,
  type: TypeKey,
  patch: Partial<Status>,
  what: string[],
): void {
  const tn = timeNames(type),
    timed = TIME_KINDS.includes(kind);
  const curPre = preOf(cur),
    newPre = c.leaveFrom ? { date: c.from, time: c.fromTime || '' } : null;
  const preCh =
    kind === 'leave' &&
    has('pre') &&
    ((curPre?.date || '') !== (newPre?.date || '') || (curPre?.time || '') !== (newPre?.time || ''));
  if (preCh) {
    patch.from = newPre ? newPre.date : lvStart(cur);
    patch.leaveFrom = newPre ? c.leaveFrom! : '';
    patch.fromTime = newPre ? newPre.time : has('tout') ? c.fromTime || '' : '';
    what.push(
      newPre
        ? 'προαναχώρηση ' +
            newPre.date.slice(8) +
            '/' +
            newPre.date.slice(5, 7) +
            (newPre.time ? ' ' + newPre.time : '')
        : 'χωρίς προαναχώρηση',
    );
  }
  if (timed && has('tout') && !preCh && (c.fromTime || '') !== (cur.fromTime || '')) {
    patch.fromTime = c.fromTime || '';
    what.push(c.fromTime ? tn.from + ' ' + c.fromTime : 'χωρίς ώρα ' + tn.fromG);
  }
  if (timed && has('tin') && !c.noEnd && (c.toTime || '') !== (cur.toTime || '')) {
    patch.toTime = c.toTime || '';
    what.push(c.toTime ? tn.to + ' ' + c.toTime : 'χωρίς ώρα ' + tn.toG);
  }
}
