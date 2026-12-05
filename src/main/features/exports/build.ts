// Builds the forms and Excel books of the app in memory: the filled ΦΡΟΥΡΑ / ΗΚΑΙ / Εξοδούχοι and the app's own books.
//
// Purpose: `produce` (a filled form for an export kind), `made` (an own book, signed), `X` (the heavy fillers on the
//   worker thread) and `excel` (the lazily loaded Excel module).
// Does NOT: write any file, ask for confirmation, run commands or remember what was made (service.ts / outs.ts).
// Owner layer: main (architecture), `features/exports`. Imports app/*, shared/*, core files and `forms.ts`.
// Why: the export button, the saved-forms refresh, the print preview of own books and the ESSO copy all need the same
//   bytes. Moved verbatim from main.ts (Phase 4.2b); the output must not change by one byte (CLAUDE.md rule 1).
// Covering test: test/exports*.test.ts, test/golden*.test.ts; `npm run bench:golden` (hashes identical).
import path from 'path';
import { dm, dow, pskDays, type ISODate } from '../../../shared/dates';
import { isOutsAll, type AppState } from '../../../shared/domain';
import { fileNameOf, frouraName } from '../../../shared/fileNames';
import type { AssetRow } from '../../../core/assets/assets';
import type { ImerReq } from '../../../shared/imer';
import type { LayoutSheet } from '../../../shared/layout';
import type { Sig } from '../../../shared/sigs';
import type { ExportKind } from '../../../shared/api';
import type { FormBinding, FormKind } from '../../../shared/sources';
import { fillFroura, fillHkai, fillOuts, signMade } from '../../exports';
import { off } from '../../offload';
import { valuesHash } from '../../sources';
import { mergeFirstSheets, mergeSheets } from '../../xlsx';
import { zipHash } from '../../ziphash';
import { MADE_FORM, type MadeKind } from '../../app/tables';
import { appFormTpl, formBinding, formOf, formTpl } from './forms';
import { xlsxBuffer } from '../../tplAdapt';

// the heavy ExcelJS is loaded only when it is needed
const nodeRequire: NodeRequire = require;
/** The Excel-making module (`excel.ts`), loaded on first use. */
export const excel = (): typeof import('../../excel') => nodeRequire(path.join(__dirname, 'excel.js'));
// The heavy form work on the Excel thread (offload.ts), with state s; when the thread is not running, here as before
/** The form fillers and hashes, each run on the Excel worker thread when it is up, else in this process. */
export const X = {
  froura: (buf: Buffer, s: AppState, d: ISODate, sheet?: string, sigs?: Sig[] | null, headId?: string | null) =>
    off(
      'fillFroura',
      [buf, d, undefined, sheet, sigs, headId],
      () => fillFroura(buf, s, d, undefined, sheet, sigs, headId),
      s,
    ),
  hkai: (buf: Buffer, s: AppState, d: ISODate, opts: Parameters<typeof fillHkai>[3]) =>
    off('fillHkai', [buf, d, opts], () => fillHkai(buf, s, d, opts), s),
  outs: (
    buf: Buffer,
    s: AppState,
    d: ISODate,
    sheets: Parameters<typeof fillOuts>[3],
    sigs?: Sig[] | null,
    headId?: string | null,
  ) => off('fillOuts', [buf, d, sheets, sigs, headId], () => fillOuts(buf, s, d, sheets, sigs, headId), s),
  merge: (bufs: Buffer[], names: string[], pick?: string) =>
    off('mergeFirstSheets', [bufs, names, pick], () => mergeFirstSheets(bufs, names, pick)),
  mergeSheets: (bufs: Buffer[], picks: string[][], names: string[][]) =>
    off('mergeSheets', [bufs, picks, names], () => mergeSheets(bufs, picks, names)),
  zipHash: (b: Buffer) => off('zipHash', [b], () => zipHash(b)),
  valuesHash: (b: Buffer) => off('valuesHash', [b], () => valuesHash(b)),
};
// The Excel files the app makes (excel.ts), with their signatures and whatever was moved on the paper (Michael, 22/10)
/**
 * Builds one of the app's own Excel books and signs it.
 * @param date ISODate, local time
 * @param sigs signatures for this time only (else Settings')
 */
export async function made(
  what: MadeKind,
  date: ISODate,
  s: AppState,
  sigs?: Sig[] | null,
  arg?: MadeArg,
  headId?: string | null,
): Promise<{ name: string; data: Buffer; warnings: string[]; layout: LayoutSheet[] }> {
  const m = await makeBook(what, date, s, arg);
  const form = MADE_FORM[what];
  const r = await off(
    'signMade',
    [m.data, form, m.marks, sigs, headId, date],
    () => signMade(m.data, s, form, m.marks, sigs, headId, date),
    s,
  );
  return { name: m.name, ...r };
}
// What an Excel needs besides the date: Ημερολόγιο (ImerReq), Άδειες (year, member), Πρόγραμμα αδειών (month, filter), Μητρώο οπλισμού (the rows of the screen)
export type MadeArg = ImerReq | { year: number; cid?: string } | { ym: string; filter?: string } | { rows: AssetRow[] };
// The Excel module of the app's own books, before the signatures
async function makeBook(what: MadeKind, date: ISODate, s: AppState, arg?: MadeArg) {
  const x = excel();
  switch (what) {
    case 'check':
      return off('dutyCheck', [date.slice(0, 7)], () => x.dutyCheck(s, date.slice(0, 7)), s);
    case 'lists':
      return x.rosterLists(s, date);
    case 'rosterPrint':
      return x.rosterPrint(s, date);
    case 'rosterPreview':
      return x.rosterPreview(s, date);
    case 'cadre':
      return x.cadreLists(s, date);
    case 'imer':
      return x.imerBook(s, arg as ImerReq);
    case 'cadreLeave':
      return x.cadreLeaveBook(s, (arg as { year: number }).year, date, (arg as { cid?: string }).cid);
    case 'cadrePlan':
      return x.cadrePlanBook(s, (arg as { ym: string }).ym, date, (arg as { filter?: string }).filter);
    case 'cadreDuty':
      return x.cadreDutyBook(s, (arg as { ym: string }).ym, date);
    case 'monthCal':
      return x.monthCalBook(s, (arg as { ym: string }).ym, date);
    case 'assets':
      return x.assetBook(s, (arg as { rows: AssetRow[] }).rows, date);
    case 'vehicles':
      return x.vehicleBook(s, date);
    case 'weapons':
      return x.weaponsBook(s, date);
  }
}
// The filled form (without writing it): the same for the button and for the automatic refresh of those already made
// sigs: signatures for this time only (else Settings' or the form's)
/**
 * Fills the form of `kind` for `date` from `s` and answers the file name and bytes; writes nothing.
 * @param appTpl this time the form of the app and no binding, although the unit chose its own file («Βγάλ' το με το
 *   έντυπο της εφαρμογής», when its template is not ready)
 */
export async function produce(
  kind: ExportKind,
  date: ISODate,
  s: AppState,
  sigs?: Sig[] | null,
  headId?: string,
  appTpl?: boolean,
): Promise<{ name: string; data: Buffer; warnings?: string[]; layout?: LayoutSheet[]; empty?: string[]; sheet?: string }> {
  const form = formOf(kind, s);
  if (kind === 'check') return made('check', date, s, sigs, undefined, headId);
  const b: FormBinding = appTpl ? {} : formBinding(form);
  const tplForm = form as Exclude<FormKind, 'check'>;
  // .xls (the unit's ΗΚΑΙ/ΗΚΑΛ): through the converter; the original never changes
  const buf = await xlsxBuffer(appTpl ? appFormTpl(tplForm) : formTpl(tplForm));
  if (kind === 'frouraPsk' || kind === 'outsPsk') {
    // ΠΣΚ: one file, one sheet per day (Fri, Sat, Sun)
    const fr = kind === 'frouraPsk';
    const days = pskDays(date);
    const parts = await Promise.all(
      days.map((d) =>
        fr
          ? X.froura(buf, s, d, b.sheet, sigs, headId)
          : X.outs(buf, s, d, { outs: b.sheet, stay: b.sheet2 }, sigs, headId),
      ),
    );
    const tabs = days.map((d) => dow(d).toUpperCase() + ' ' + dm(d).replace('/', '-'));
    // «Όλη η δύναμη»: two sheets per day, «ΠΑΡ 30-10» (outs) and «ΠΑΡ 30-10 ΔΥΝ» (the rest of the force); else the
    // first sheet of each day
    const two = !fr && isOutsAll(s.settings) && parts.every((x) => x.sheets && x.sheets.length === 2);
    const data = two
      ? await X.mergeSheets(
          parts.map((x) => x.data),
          parts.map((x) => x.sheets!),
          tabs.map((n) => [n, n + ' ΔΥΝ']),
        )
      : await X.merge(
          parts.map((x) => x.data),
          tabs,
          parts[0].sheet || (fr ? b.sheet : undefined),
        );
    const when = { from: days[0], to: days[2], psk: true as const };
    return {
      name: fr ? frouraName(s.settings, s.settings.phase || 'sven', when) : fileNameOf(s.settings, 'outs', when),
      data,
      warnings: [...new Set(parts.flatMap((x) => x.warnings || []))],
    };
  }
  if (kind === 'froura') return X.froura(buf, s, date, b.sheet, sigs, headId);
  // ΗΚΑΙ: the positions are found from the texts of the form (and of your own in the templates folder), and on top of
  // that whatever you corrected
  if (kind === 'hkai') return X.hkai(buf, s, date, { front: b.sheet, back: b.sheet2, cells: b.cells, sigs, headId });
  return X.outs(buf, s, date, { outs: b.sheet, stay: b.sheet2 }, sigs, headId);
}
