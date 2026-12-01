// Pure rules of the «Ονόματα αρχείων» card: the form of each file name and what is saved from it.
// Purpose: `fileNamesForm` (the saved settings as a form), `fileNamesSaved` (the form as settings, empty parts left
//   out), `sampleName` (the preview of one row).
// Does NOT: render anything or save (FileNamesCard does).
// Owner layer: renderer/pages/settings. Why: so the rules are testable without a render.
// @decision Michael 13/11: own name, separator and date format per file, and one date format for all; empty = the
//   default; old files keep their names.
// Covering test: test/file-names.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { Settings } from '../../../../shared/domain';
import {
  defaultStem,
  fileName,
  type DateFmt,
  type FileId,
  type FileNames,
  type FileSep,
} from '../../../../shared/fileNames';

/** One row of the form; '' = not set (the default). */
export type NameRow = { name: string; sep: FileSep | ''; date: DateFmt | '' };
/** The whole form: the date format for all files and the rows that were touched. */
export type NamesDraft = { date: DateFmt | ''; per: Partial<Record<FileId, NameRow>> };
/** A row nobody touched. */
export const BLANK_ROW: NameRow = { name: '', sep: '', date: '' };

/** The saved settings as a form. */
export const fileNamesForm = (fn?: FileNames): NamesDraft => ({
  date: fn?.date || '',
  per: Object.fromEntries(
    Object.entries(fn?.per || {}).map(([k, v]) => [k, { name: v?.name || '', sep: v?.sep || '', date: v?.date || '' }]),
  ),
});

/** The form as settings: what stayed empty is not saved; with no choice at all, `undefined` (the settings as they were). */
export function fileNamesSaved(d: NamesDraft): FileNames | undefined {
  const per: NonNullable<FileNames['per']> = {};
  for (const [k, v] of Object.entries(d.per) as [FileId, NameRow][]) {
    const x = {
      ...(v.name.trim() ? { name: v.name.trim() } : {}),
      ...(v.sep ? { sep: v.sep } : {}),
      ...(v.date ? { date: v.date } : {}),
    };
    if (Object.keys(x).length) per[k] = x;
  }
  const out: FileNames = { ...(d.date ? { date: d.date } : {}), ...(Object.keys(per).length ? { per } : {}) };
  return Object.keys(out).length ? out : undefined;
}

/** The preview of one row with the draft settings, for the day `day` (ISODate). */
export const sampleName = (st: Settings, draft: FileNames | undefined, id: FileId, ext: string, day: ISODate) =>
  fileName(
    { fileNames: draft },
    id,
    defaultStem(st, id),
    id === 'check' ? { text: 'ΝΟΕΜΒΡΙΟΥ ' + day.slice(0, 4) } : id === 'imer' ? { from: day, to: day } : day,
    ext,
  );
