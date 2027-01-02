// Builds the forms and Excel books of the app in memory: the filled ΦΡΟΥΡΑ / ΗΚΑΙ / Εξοδούχοι and the app's own books.
//
// Purpose: `produce` (a filled form for an export kind; when the unit's file changed after its template map was made,
//   the file and the map `mapSource` gives), `made` (an own book, signed), `X` (the heavy fillers on the worker thread),
//   `excel` (the lazily loaded Excel module) and `mapName` (the name a template map takes from its file).
// Does NOT: write any file, ask for confirmation, run commands or remember what was made (service.ts / outs.ts).
// Owner layer: main (architecture), `features/exports`. Imports app/*, shared/*, core files and `forms.ts`.
// Why: the export button, the saved-forms refresh, the print preview of own books and the ESSO copy all need the same
//   bytes. Moved verbatim from main.ts (Phase 4.2b); the output must not change by one byte (CLAUDE.md rule 1).
// Covering test: test/exports*.test.ts, test/golden*.test.ts; `npm run bench:golden` (hashes identical).
import fs from 'fs';
import path from 'path';
import { dm, dow, pskDays, type ISODate } from '../../../shared/dates';
import { isOutsAll, type AppState } from '../../../shared/domain';
import { poolsNow } from '../org/poolCache';
import { dutyState } from './dutyState';
import { withRanksOn } from '../../../core/people/rankNext';
import { fileNameOf, frouraName } from '../../../shared/fileNames';
import type { AssetRow } from '../../../core/assets/assets';
import type { ImerReq } from '../../../shared/imer';
import type { WeaponPaper } from '../../../core/armory/paper';
import type { CampPaper } from '../../../core/camp/paper';
import type { CampPlan } from '../../../core/camp/types';
import type { CoverTable, RoomPaper } from '../../../core/rooms/paper';
import type { DutyTotalsAsk } from '../../excelDutyTotals';
import type { UnitSumLine } from '../../../core/org';
import type { CardPick, CardWho } from '../../../core/card';
import { finishCard } from '../../excelCardPages';
import type { LayoutSheet } from '../../../shared/layout';
import type { Sig } from '../../../shared/sigs';
import type { ExportKind } from '../../../shared/api';
import type { FormBinding, FormKind } from '../../../shared/sources';
import { pictureWarnings } from '../../shared/images';
import { fillFroura, fillHkai, fillOuts, signMade } from '../../exports';
import { off } from '../../offload';
import { valuesHash } from '../../sources';
import { mergeFirstSheets, mergeSheets } from '../../xlsx';
import { zipHash } from '../../ziphash';
import { MADE_FORM, type MadeKind } from '../../app/tables';
import { appFormTpl, exportBinding, formOf, formTplOf, OwnOnlyError } from './forms';
import { hasAppForm } from '../../../shared/unit';
import { HK_OWN_GONE, tryHkOwn } from './hkOwn';
import { keptForMissing, keptWarning } from './keptTpl';
import { xlsxBuffer } from '../../tplAdapt';
import { cellMapsOf, type CellMap } from '../../../core/excel-in/cellMap';
import { mapSource, type MapSource } from '../../cellMapCarry';
import { TPL_DIR } from '../../app/paths';

// the heavy ExcelJS is loaded only when it is needed
const nodeRequire: NodeRequire = require;
/** The Excel-making module (`excel.ts`), loaded on first use. */
export const excel = (): typeof import('../../excel') => nodeRequire(path.join(__dirname, 'excel.js'));
// The heavy form work on the Excel thread (offload.ts), with state s; when the thread is not running, here as before
/** The form fillers and hashes, each run on the Excel worker thread when it is up, else in this process. */
export const X = {
  froura: (
    buf: Buffer,
    s: AppState,
    d: ISODate,
    sheet?: string,
    sigs?: Sig[] | null,
    headId?: string | null,
    cellMap?: CellMap | null,
  ) =>
    off(
      'fillFroura',
      [buf, d, undefined, sheet, sigs, headId, cellMap],
      () => fillFroura(buf, s, d, undefined, sheet, sigs, headId, cellMap),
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
    cellMap?: CellMap | null,
  ) =>
    off(
      'fillOuts',
      [buf, d, sheets, sigs, headId, cellMap],
      () => fillOuts(buf, s, d, sheets, sigs, headId, cellMap),
      s,
    ),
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
  const card = 'card' in m ? (m as Awaited<ReturnType<ReturnType<typeof excel>['personCardBook']>>) : null;
  // «Υπογραφές» not ticked on a card, or a paper of the θάλαμοι that is not signed: none
  const list = 'signed' in m && !m.signed ? [] : sigs;
  const r = await off(
    'signMade',
    [m.data, form, m.marks, list, headId, date],
    () => signMade(m.data, s, form, m.marks, list, headId, date),
    s,
  );
  // a book may have warnings of its own (e.g. «ΜΕΡΕΣ» cut to 24 months)
  const own = (m as { warnings?: string[] }).warnings ?? [];
  // the pages of a card are cut when the header and the signatures are in the file
  const data = card ? await finishCard(r.data, card.card) : r.data;
  return { name: m.name, ...r, data, warnings: [...own, ...r.warnings, ...pictureWarnings(s.settings, form, headId)] };
}
// What an Excel needs besides the date: Έλεγχος υπηρεσιών περιόδου (who, from, to, the split of the print), Συγκεντρωτική δύναμη (the lines of the offices below), Ημερολόγιο (ImerReq), Άδειες (year, member), Πρόγραμμα αδειών (month, filter), Μητρώο οπλισμού (the rows of the screen)
export type MadeArg =
  | ImerReq
  | { year: number; cid?: string }
  | { ym: string; filter?: string }
  | { rows: AssetRow[] }
  | Omit<DutyTotalsAsk, 'today'>
  | { lines: UnitSumLine[] }
  | { rooms: RoomPaper; table?: CoverTable }
  | { armory: WeaponPaper }
  | { camp: { paper: CampPaper; plans: CampPlan[] } }
  | { who: CardWho; pick: CardPick };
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
    case 'dutyTotals':
      return x.dutyTotalsBook(s, { ...(arg as Omit<DutyTotalsAsk, 'today'>), today: date });
    case 'monthCal':
      return x.monthCalBook(s, (arg as { ym: string }).ym, date);
    case 'unitSum':
      return x.unitSumBook(s, (arg as { lines: UnitSumLine[] }).lines, date);
    case 'roomPlans':
      return x.roomsBook(s, (arg as { rooms: RoomPaper }).rooms, (arg as { table?: CoverTable }).table);
    case 'weaponPlans':
      return x.armoryBook(s, (arg as { armory: WeaponPaper }).armory);
    case 'campPlan': {
      const { camp } = arg as { camp: { paper: CampPaper; plans: CampPlan[] } };
      return x.campBook(s, camp.paper, camp.plans);
    }
    case 'personCard': {
      const a = arg as { who: CardWho; pick: CardPick };
      return x.personCardBook(s, a.who, a.pick, date);
    }
    case 'assets':
      return x.assetBook(s, (arg as { rows: AssetRow[] }).rows, date);
    case 'vehicles':
      return x.vehicleBook(s, date);
    case 'weapons':
      return x.weaponsBook(s, date);
  }
}
/** The name of a map: the file name of the form without its extension. */
export const mapName = (file: string): string => path.basename(file).replace(/\.xls[xm]?$/i, '');
/**
 * With which file and which map the form of the unit is filled (`mapSource` of src/main/cellMapCarry.ts). With no
 * finished map of this kind in the settings nothing is read: `{}` = as always.
 * @param file the unit's own file of the form (an old .xls has no map)
 * @param buf its bytes
 */
async function mapSrc(file: string, buf: Buffer, s: AppState, kind: CellMap['kind']): Promise<MapSource> {
  if (/\.xls$/i.test(file) || !cellMapsOf(s.settings).some((m) => m.kind === kind && m.done)) return {};
  const phase = kind === 'services' ? s.settings.phase || 'sven' : undefined;
  const name = mapName(file);
  return off('mapSource', [TPL_DIR, name, buf, kind, phase], () => mapSource(TPL_DIR, name, buf, s, kind, phase), s);
}
/** The map kind an export kind fills by: `services` for ΦΡΟΥΡΑ, `hkai` for the ΗΚΑΙ, `outs` for Εξοδούχοι, else null. */
const mapKindOf = (kind: ExportKind): CellMap['kind'] | null => {
  if (kind === 'froura' || kind === 'frouraPsk') return 'services';
  if (kind === 'outs' || kind === 'outsPsk') return 'outs';
  return kind === 'hkai' ? 'hkai' : null;
};
// A paper of one day shows the ranks of that day (planned ranks of 2027, core/people/rankNext.ts); «Έλεγχος υπηρεσιών»
// is a paper of a month and keeps those of today. With nothing planned the state is the same object.
const paperRanks = (kind: ExportKind, s: AppState, date: ISODate): AppState =>
  kind === 'check' ? s : withRanksOn(s, date);
// One day of a ΠΣΚ file; a planned rank may start inside the three days
function pskDay(
  fr: boolean,
  buf: Buffer,
  s0: AppState,
  d: ISODate,
  b: FormBinding,
  sigs?: Sig[] | null,
  headId?: string,
  map?: CellMap,
) {
  const s = withRanksOn(s0, d);
  return fr
    ? X.froura(buf, s, d, b.sheet, sigs, headId, map)
    : X.outs(buf, s, d, { outs: b.sheet, stay: b.sheet2 }, sigs, headId, map);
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
): Promise<Produced> {
  const r = await producePaper(kind, date, s, sigs, headId, appTpl);
  // «Έλεγχος υπηρεσιών» is made by `made`, which says it itself
  const form = kind === 'check' ? null : kind === 'hkai' ? 'hkai' : mapKindOf(kind) === 'outs' ? 'outs' : 'froura';
  const pictures = form ? pictureWarnings(s.settings, form, headId) : [];
  return pictures.length ? { ...r, warnings: [...new Set([...(r.warnings || []), ...pictures])] } : r;
}
type Produced = {
  name: string;
  data: Buffer;
  warnings?: string[];
  layout?: LayoutSheet[];
  empty?: string[];
  sheet?: string;
};
async function producePaper(
  kind: ExportKind,
  date: ISODate,
  s0: AppState,
  sigs?: Sig[] | null,
  headId?: string,
  appTpl?: boolean,
): Promise<Produced> {
  const s = paperRanks(kind, dutyState(kind, s0, poolsNow(), date), date); // L4.2: the soldiers of the offices below
  const form = formOf(kind, s);
  if (kind === 'check') return made('check', date, s, sigs, undefined, headId);
  // PC.5a: a set of services comes out from the general file, its own file or the app's form (core/forms/svcSource.ts)
  const pick = exportBinding(kind, s);
  const appOnly = !!appTpl || pick.from === 'app';
  const b: FormBinding = appOnly ? {} : pick.b;
  const tplForm = form as Exclude<FormKind, 'check'>;
  // .xls (the unit's ΗΚΑΙ/ΗΚΑΛ): through the converter; the original never changes
  // the unit's file is not on this PC (a stick copy to a new PC): the copy the app keeps of it fills instead (P-224)
  const mapKind = mapKindOf(kind);
  const kept =
    !appOnly && b.file && mapKind && !fs.existsSync(b.file)
      ? await keptForMissing(TPL_DIR, s, mapKind, b.file, mapKind === 'services' ? s.settings.phase || 'sven' : undefined)
      : null;
  // PC.6d3: a ΗΚΑΙ table of «Έντυπα» that the user chose «Αντί για την ΗΚΑΙ της εφαρμογής» (never over the unit's own file)
  const own = kind === 'hkai' && !appTpl && !b.file ? await tryHkOwn(s, date, sigs, headId) : null;
  if (own?.out) return own.out;
  // ΗΚΑΠ has no form of the app (PB.2b): with no file of the unit nothing is written, whatever `appTpl` says
  if (kind === 'hkai' && !hasAppForm(s.settings) && !b.file) throw new OwnOnlyError();
  const unit = kept ?? (await xlsxBuffer(appOnly ? appFormTpl(tplForm) : formTplOf(tplForm, b)));
  // «Το αρχείο άλλαξε» (template map, step 4a): the unit's file has no finished map now but its earlier form had one.
  // The same form is filled with the map it had (src.map); a changed form is filled on the copy the app keeps (src.copy)
  // and the export says so (src.warn).
  const src: MapSource = mapKind && b.file ? await mapSrc(b.file, unit, s, mapKind) : {};
  const buf = src.copy || unit;
  const first = [...(own?.gone ? [HK_OWN_GONE] : []), ...(kept ? [keptWarning(b.file!)] : []), ...(src.warn ? [src.warn] : [])];
  const told = <T extends { warnings?: string[] }>(r: T): T =>
    first.length ? { ...r, warnings: [...first, ...(r.warnings || [])] } : r;
  if (kind === 'frouraPsk' || kind === 'outsPsk') {
    // ΠΣΚ: one file, one sheet per day (Fri, Sat, Sun)
    const fr = kind === 'frouraPsk';
    const days = pskDays(date);
    const parts = await Promise.all(days.map((d) => pskDay(fr, buf, s, d, b, sigs, headId, src.map)));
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
      warnings: [...new Set([...first, ...parts.flatMap((x) => x.warnings || [])])],
    };
  }
  if (kind === 'froura') return told(await X.froura(buf, s, date, b.sheet, sigs, headId, src.map));
  // ΗΚΑΙ: the positions are found from the texts of the form (and of your own in the templates folder), and on top of
  // that whatever you corrected
  if (kind === 'hkai') {
    const opts = { front: b.sheet, back: b.sheet2, cells: b.cells, sigs, headId, cellMap: src.map };
    return told(await X.hkai(buf, s, date, opts));
  }
  return told(await X.outs(buf, s, date, { outs: b.sheet, stay: b.sheet2 }, sigs, headId, src.map));
}
