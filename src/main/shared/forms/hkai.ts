// Fills the ΗΚΑΙ (daily report of the unit, specimen 15).
//
// Purpose: `fillHkai` (front page numbers and back page texts) and the private `HK_KEYS` (the columns per kind of
//   impeded/absent).
// Does NOT: change the shape of the rows (hkaiRows.ts) or sign the sheets (sign.ts).
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms of the Ίλη from the state of
//   the app. It is not `features/forms` (the IPC of the form templates: pick, bind, info) and not `core/forms` (pure
//   rules of layout, signatures and the ΗΔ). Uses the Excel engine `shared/excel/xlsx`; no Electron.
// Why: the ΗΚΑΙ has two pages with their own maps; it moved verbatim from src/main/exports.ts (Phase 4.9a). `fillHkai`
//   is longer than 80 lines and stays one function in this PR.
// Covering test: test/hkai.test.ts, test/hkai-auto.test.ts, test/print-layout.test.ts and the golden hashes of `npm run
//   bench:golden`.
import { dayGuards } from '../../../core/duty/liveGuards';
import { hkDate, type ISODate } from '../../../shared/dates';
import { norm } from '../../../shared/text';
import {
  hkOrganLists,
  hkaiAdikLines,
  hkaiDiaLines,
  hkaiEgrLines,
  hkaiLeaveLines,
  hkaiReqLines,
} from '../../../shared/hkaiText';
import { hkPunLines } from '../../../core/hkai/hkaiCadreChanges';
import { hkOn, type AppState } from '../../../shared/domain';
import { hkRowsOf } from '../../../shared/ranks';
import { hkaiVehLines } from '../../../core/assets/vehicleLines';
import { dutyNcos } from '../../../core/cadre/dutyNcos';
import { organNames } from '../../../core/forms/textWords';
import { lyName } from '../../../core/duty/lySeats';
import { growVehicleRows, putVehicleLines } from './hkaiBackVeh';
import { reportOf } from '../../../shared/unit';
import { hkaiCounts, postBy } from '../../../shared/rules';
import { Workbook, type Sheet } from '../excel/xlsx';
import { HK_COLS, cleanHkaiCells, detectHkai, type HkaiMap } from '../../../shared/sources';
import { hkOffLine } from '../../../core/cadre/hkOff';
import { hkOwnLines } from '../../../core/hkai/hkOwnParts';
import { mapHkBack, textCells } from '../../tplmap';
import type { Sig } from '../../../shared/sigs';
import { blockOf } from '../../layout';
import type { ExportResult, SheetPart } from './types';
import { who, unitWords } from './common';
import { signSheets } from './sign';
import { headPart } from './headWrite';
import { TemplateError } from './templateError';
import { UnknownFormError } from './unknownForm';
import type { CellMap } from '../../../core/excel-in/cellMap';
import { fillByMap } from './cellFill';
import { pickFront } from './hkaiFront';
import { hkHead, putTitle } from './hkaiRows';
import { paperRowOf } from '../../../core/hkai/hkMovedRows';
import { layRows } from './hkaiMoved';
import { fillRankCols } from './hkaiCols';
import { addFrontCols, finishOwnCols } from './hkaiInfoCols';
import { fileNameOf } from '../../../shared/fileNames';
import { isDecision } from '../../../core/excel-in/backForm';
import { foreignBack, hkaiAdaptive } from '../../tplAdapt';
import { fillHkaiApart } from './hkaiApart';

/** Columns per kind of impeded/absent (the keys of hkaiCounts). */
const HK_KEYS = [
  'yp',
  'ey',
  'tim',
  'bl',
  'os',
  'mag',
  'sid',
  'kin',
  'ka',
  'an',
  'eid',
  'nos',
  'prat',
  'adik',
  'fp',
  'fyl',
  'apal',
  'ekp',
  'allh',
];

/** What the caller may give `fillHkai`: its own front/back sheets, cell map, signatures and the header to use. */
export interface HkaiOpts {
  front?: string;
  back?: string;
  map?: HkaiMap;
  cells?: Partial<HkaiMap>;
  sigs?: Sig[] | null;
  headId?: string | null;
  /** The template map the main process chose for this file («Το αρχείο άλλαξε», `fillByMap` `use`). */
  cellMap?: CellMap | null;
  /** PC.6d3 / PD.2c2: one paper only, even with «Χωριστή ΗΚΑΛ για την ΕΣΣΟ» (the back sheet of an own form wants the plain one). */
  single?: true;
}

/** Where the front and the back keep the header rows (`hr`) and the place/date cells (`fd`, `bd`). */
interface HkaiSheets {
  fr: Sheet;
  bk: Sheet;
  hr: string[];
  fd: string[];
  bd: string[];
}

/**
 * The sheet parts for the signatures. A designed header replaces the 2 header rows and the place/date of the front
 * (else the current code); the back gets the same header at its top (rows above the content) only then.
 */
async function hkaiParts(wb: Workbook, x: HkaiSheets, s: AppState, d: ISODate, headId?: string | null): Promise<SheetPart[]> {
  const { fr, bk } = x;
  const f = await headPart(wb, fr, s, 'hkai', headId, { key: 'front', head: x.hr, dates: x.fd, d }, () => [
    blockOf(fr, 'head', x.hr),
    blockOf(fr, 'date', x.fd),
  ]);
  if (fr === bk) return [f.part];
  const plainBack = () => [blockOf(bk, 'date', x.bd)];
  const back: SheetPart = f.dh
    ? (await headPart(wb, bk, s, 'hkai', headId, { key: 'back', head: [], dates: x.bd, d }, plainBack)).part
    : { ws: bk, key: 'back', more: plainBack() };
  return [f.part, back];
}

/**
 * The adaptive engine fills a unit's own template when it has a saved mapping, or a back side the bundled path does not
 * know, and the bundled path cannot fill it completely. `null` = the bundled path fills it (the bundled templates stay
 * byte-identical).
 */
async function adaptiveFirst(tpl: Buffer, s: AppState, d: ISODate, opts: HkaiOpts, force = false): Promise<ExportResult | null> {
  if (!force && !(s.settings.tplProfiles?.length || (await foreignBack(tpl)))) return null;
  // invalid values (e.g. «2») do not count as corrections; `force` (the bundled path failed): the engine fills without them
  const cells = force ? undefined : cleanHkaiCells(opts.cells).cells;
  const ad = await hkaiAdaptive(tpl, s, d, { front: opts.front, cells, sigs: opts.sigs, ...(force ? { force } : {}) });
  if (!ad) return null;
  return { name: fileNameOf(s.settings, 'hkai', d), data: ad.data, warnings: ad.warnings, ...(ad.sheet ? { sheet: ad.sheet } : {}) };
}

/** The cells the user saved, without the invalid ones; the invalid ones go to `warnings` (the form is still written). */
function savedCells(cells: Partial<HkaiMap> | undefined, warnings: string[]): Partial<HkaiMap> | undefined {
  const { cells: ok, bad } = cleanHkaiCells(cells);
  if (bad.length)
    warnings.push(
      'Η αντιστοίχιση κελιών της ΗΚΑΙ έχει μη έγκυρες τιμές (' +
        bad.join(', ') +
        '): χρησιμοποιήθηκαν αυτές που βρέθηκαν μόνες τους. Διόρθωσέ τες στα Αρχεία Excel › «Κελιά…».',
    );
  return ok;
}

/**
 * The writer of the back page: a text goes at the place of its label. The column ΕΙΣΗΓΗΣΗ / ΑΠΟΦΑΣΗ / ΕΛΑΒΑ ΓΝΩΣΗ is
 * never written (the cell right of a label may be that column).
 */
function backPut(bk: Sheet, warnings: string[]) {
  const taken = (ref: string) => isDecision(bk.get(ref) || '');
  return (ref: string | undefined, v: string | number | null, what: string) => {
    if (ref && taken(ref)) {
      if (v != null && v !== '') warnings.push('Το κελί ' + ref + ' του «' + what + '» είναι στήλη απόφασης: δεν γράφτηκε');
    } else if (ref) bk.set(ref, v);
    else if (v != null && v !== '') warnings.push('Το έντυπο δεν έχει «' + what + '»: δεν γράφτηκε');
  };
}

/** Writes the numbered lines of one back-page section; a cell that already holds text is left alone, and it says so. */
async function putLines(wb: Workbook, bk: Sheet, lines: [string | undefined, unknown[], string][], warnings: string[]): Promise<void> {
  const taken = (ref: string) => isDecision(bk.get(ref) || '');
  for (const [ref, ls, w] of lines)
    if (ls.length) {
      if (ref && taken(ref)) warnings.push('Το κελί ' + ref + ' του «' + w + ':» έχει ήδη κείμενο: ' + ls.length + ' δεν γράφτηκαν');
      else if (ref) await wb.setRich(bk, ref, ls as Parameters<Workbook['setRich']>[2]);
      else warnings.push('Το έντυπο δεν έχει «' + w + ':»: ' + ls.length + ' δεν γράφτηκαν');
    }
}

/**
 * 6. ΛΟΙΠΑ: the numbered lines of unknown whereabouts / desertion / unexcused absence, then the free text, then the lines
 * of the own parts (PC.6c). Without such a status and without parts the free text goes in as before.
 */
async function putLoi(
  wb: Workbook,
  bk: Sheet,
  ref: string | undefined,
  adik: ReturnType<typeof hkaiAdikLines>,
  free: string | undefined,
  put: ReturnType<typeof backPut>,
  warnings: string[],
  own: string[] = [],
): Promise<void> {
  if (!adik.length && !own.length) {
    if (free) put(ref, free, '6. ΛΟΙΠΑ');
    return;
  }
  // PC.6c: the own parts follow the free text, one line each, in the same cell
  const ls = [...adik, ...(free?.trim() ? [[{ t: free.trim() }]] : []), ...own.map((line) => [{ t: line }])];
  if (ref && isDecision(bk.get(ref) || ''))
    warnings.push('Το κελί ' + ref + ' του «6. ΛΟΙΠΑ» είναι στήλη απόφασης: ' + ls.length + ' δεν γράφτηκαν');
  else if (ref) await wb.setRich(bk, ref, ls as Parameters<Workbook['setRich']>[2]);
  else warnings.push('Το έντυπο δεν έχει «6. ΛΟΙΠΑ»: ' + ls.length + ' δεν γράφτηκαν');
}

/** The bundled path of the ΗΚΑΙ (the name stays: the architecture baseline follows its size). Used by `fillHkaiFor`. */
async function fillHkai(tpl: Buffer, s: AppState, d: ISODate, opts: HkaiOpts = {}): Promise<ExportResult> {
  const wb = await Workbook.open(tpl);
  await unitWords(wb, s);
  const names = wb.sheetNames();
  const place = s.settings.place;
  const own = [...hkRowsOf(s.settings.lists).own],
    hkNames = s.settings.lists?.hkNames;
  const det = new Map<string, ReturnType<typeof detectHkai>>();
  for (const n of names) det.set(n, detectHkai({ name: n, rows: await wb.values(n, 120, 40) }, place, own, hkNames));
  const frName = pickFront(s, opts, names, det, (n) => wb.hasSheet(n));
  const backRe = /^\d\s*\.?\s*ΕΓΓΡΑΦΕΣ|^ΧΟΡΗΓΟΥΜΕΝΕΣ ΦΡΟΥΡΕΣ|^ΟΡΓΑΝΑ ΥΠΗΡΕΣΙΑΣ|^ΑΠΟΦΑΣΕΙΣ/;
  let bkName = opts.back && wb.hasSheet(opts.back) ? opts.back : undefined;
  if (!bkName)
    for (const n of names)
      if (textCells(await wb.values(n, 120, 40)).some((x) => backRe.test(x.t))) {
        bkName = n;
        break;
      }
  if (!bkName) bkName = names.find((n) => n !== frName && det.get(n)!.found === 0) || frName;
  const fr = await wb.sheet(frName);
  const bk = await wb.sheet(bkName);
  const warnings: string[] = [];
  const c = savedCells(opts.cells, warnings);
  const m0 = opts.map || det.get(frName)!.map;
  const m: HkaiMap = {
    title: c?.title || m0.title,
    date: c?.date || m0.date,
    rows: { ...m0.rows, ...(c?.rows || {}) },
    cols: { ...m0.cols, ...(c?.cols || {}) },
  };
  const hk = hkaiCounts(s, d);
  const ownCols = addFrontCols(fr, m, s, warnings, wb); // own columns first, so the new rows get them too (then the columns with no group and the headings of the user: PC.6b)
  const prov = hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {};
  const { R, rank, paper } = layRows(wb, fr, m, s, hk, prov, warnings);
  const ALL = [...R.off, ...R.nco, ...R.civ];
  hkHead(fr, m, s);
  if (m.title) await putTitle(wb, fr, m, s, d);
  else warnings.push('Το έντυπο δεν έχει τίτλο «ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ…»: η ημερομηνία δεν γράφτηκε');
  if (m.date) fr.set(m.date, place + ', ' + hkDate(d));
  const rowsOf: [string, number][] = ALL.map((r) => [r, m.rows[r]] as [string, number]).filter(([, r]) => r > 0);
  // pre-check of the template (research §3.6): the totals must be formulas, not typed numbers
  const lost = rowsOf
    .flatMap(([, r]) => [m.cols.sum, m.cols.sumK, m.cols.sumA, m.cols.avail].filter(Boolean).map((c) => c + r))
    .filter((ref) => !fr.hasFormula(ref));
  if (lost.length)
    throw new TemplateError(
      'Το έντυπο της ' +
        reportOf(s.settings) +
        ' έχει χάσει τύπους στα κελιά ' +
        lost.slice(0, 6).join(', ') +
        (lost.length > 6 ? ' κ.ά.' : '') +
        '. Τα αθροίσματα δεν θα ήταν σωστά. Βάλε ξανά τους τύπους ή σβήσε το δικό σου hkai.xlsx από τον φάκελο templates (ή διάλεξε άλλο Excel της μονάδας στα Αρχεία Excel).',
    );
  // columns that the form does not have: what would go there is not written, and it says so
  const miss = new Map<string, number>();
  for (const [name, r] of rowsOf) {
    const x = rank[name];
    if (prov[name] > 0) {
      if (m.cols.prov) fr.set(m.cols.prov + r, prov[name]);
      else miss.set('prov', (miss.get('prov') || 0) + prov[name]);
    }
    if (m.cols.placed) fr.set(m.cols.placed + r, x.n - x.attached);
    if (m.cols.attached) fr.set(m.cols.attached + r, x.attached);
    fillRankCols(fr, m, x, r, HK_KEYS, ownCols, miss);
  }
  finishOwnCols(fr, m, s, d, ownCols, rowsOf, warnings, paperRowOf(s.settings.lists, R));
  for (const [k, n] of miss)
    warnings.push(
      'Το έντυπο δεν έχει στήλη «' +
        (HK_COLS.find((x) => x[0] === k)?.[1] || 'Προβλέπονται') +
        '»: ' +
        n +
        ' δεν γράφτηκαν',
    );
  // "Προβλέπονται" in the rows of the totals: the form has no formula there, so the sum is written
  if (m.cols.prov && Object.values(prov).some((n) => n > 0)) {
    const pc = m.cols.prov;
    const sumOf = (list: string[]) => list.reduce((a, r) => a + (prov[r] || 0), 0);
    const vals = await wb.values(fr.name, 200, 8);
    const last = (list: string[]) => Math.max(...list.map((r) => m.rows[r] || 0));
    const tot = (r: number, n: number) => {
      if (r > 0 && (vals[r - 1] || []).slice(0, 4).some((v) => /ΣΥΝΟΛΟ/.test(norm(v ?? ''))) && !fr.hasFormula(pc + r))
        fr.set(pc + r, n || null);
    };
    tot(last(paper.off) + 1, sumOf(R.off));
    tot(last(paper.nco) + 1, sumOf(R.nco));
    // «ΓΕΝΙΚΟ ΣΥΝΟΛΟ» is two rows below the other ranks, or right below the last civilian row
    tot(R.civ.length ? last(R.civ) + 1 : last(paper.nco) + 2, sumOf(ALL));
  }
  // back side: each text at the place of its label
  let B = mapHkBack(await wb.values(bk.name, 400, 40), bk.merges(), place);
  const vehLines = hkOn(s.settings, 'veh') ? hkaiVehLines(s, d) : [];
  // one line for each kind of vehicle: the form has one line, so the table grows (only when the back page is its own sheet)
  if (bk !== fr && growVehicleRows(wb, bk, B.vType, vehLines.length))
    B = mapHkBack(await wb.values(bk.name, 400, 40), bk.merges(), place);
  const put = backPut(bk, warnings);
  const tx = s.hkaiManual?.[d]?.text || {};
  await putLoi(wb, bk, B.loi, hkaiAdikLines(s, d), tx.loi, put, warnings, hkOwnLines(s, d));
  const off = hkOffLine(s, d);
  if (off) put(B.off, off, 'Αξιωματικοί:');
  // guards of the day, decisions of the Commander, service organs
  const g = dayGuards(s, d) || {};
  let night = 0,
    day24 = 0;
  for (const k in g) {
    const p = postBy(s, k);
    if (!p) continue;
    if (p.kind === 'th' || p.kind === 'sk' || p.kind === 'op') night++;
    else day24++;
  }
  if (hkOn(s.settings, 'grd')) {
    put(B.night, night || null, 'Νυκτοφρουρές');
    put(B.day24, day24 || null, '24ώρες');
  }
  // state of the vehicles: one line for each kind (register on) or the line typed by hand (register closed, default)
  putVehicleLines(bk !== fr ? vehLines : vehLines.slice(0, 1), { type: B.vType, prov: B.vProv, kin: B.vKin, maint: B.vMaint, dmg: B.vDmg }, put);
  if (hkOn(s.settings, 'acc'))
    for (const [k, ref, w] of [
      ['accT', B.accT, 'Ολικές'],
      ['accP', B.accP, 'Μερικές'],
      ['accM', B.accM, 'Σε άνδρες'],
    ] as const)
      if (tx[k]?.trim()) put(ref, tx[k].trim(), w + ' (ατυχήματα)');
  // 1. ΕΓΓΡΑΦΕΣ ... 5. ΑΙΤΗΣΕΙΣ: numbered ("1."), one per line, the duration of the penalty underlined
  const lines: [string | undefined, ReturnType<typeof hkaiEgrLines>, string][] = [
    [B.egr, hkaiEgrLines(s, d), '1. ΕΓΓΡΑΦΕΣ'],
    [B.dia, hkaiDiaLines(s, d), '2. ΔΙΑΓΡΑΦΕΣ'],
    [B.leaves, hkaiLeaveLines(s, d), '3. ΑΔΕΙΕΣ'],
    [B.puns, hkPunLines(s, d), '4. ΠΟΙΝΕΣ'],
    [B.reqs, hkaiReqLines(s, d), '5. ΑΙΤΗΣΕΙΣ'],
  ];
  await putLines(wb, bk, lines, warnings);
  const og = hkOrganLists(s, d);
  for (const k of ['ly', 'dy'] as const) {
    const names = organNames(s, og[k], who);
    if (names) put(B[k], lyName(s.settings, k, d) + ': ' + names, 'Υπαξιωματικοί:');
  }
  // the cadre NCO of the day, who counts on the front as «Υπηρεσία εντός στρατοπέδου» (Q12, Michael 11/12)
  const ncos = dutyNcos(s, d);
  if (ncos) put(B.nco, ncos, 'Υπαξιωματικοί:');
  if (B.date && (bk !== fr || B.date !== m.date)) bk.set(B.date, place + ', ' + hkDate(d));
  const t = /^([A-Z]+)(\d+)$/.exec(m.title);
  const hr = t && Number(t[2]) >= 3 ? [t[1] + (Number(t[2]) - 3), t[1] + (Number(t[2]) - 2)] : [];
  const parts = await hkaiParts(wb, { fr, bk, hr, fd: m.date ? [m.date] : [], bd: B.date ? [B.date] : [] }, s, d, opts.headId);
  const layout = await signSheets(wb, parts, s, 'hkai', opts.sigs, warnings);
  return {
    name: fileNameOf(s.settings, 'hkai', d),
    data: await wb.save({ lowerOrd: true }),
    warnings,
    layout,
    sheet: frName,
  };
}

/** The fill of a file that is not the ΗΚΑΙ of the app: by its saved profile, else the stop `stop` is thrown again. */
async function savedProfileFill(tpl: Buffer, s: AppState, d: ISODate, opts: HkaiOpts, stop: UnknownFormError): Promise<ExportResult> {
  const ad = s.settings.tplProfiles?.length
    ? await hkaiAdaptive(tpl, s, d, { front: opts.front, sigs: opts.sigs, force: true })
    : null;
  if (!ad?.profile) throw stop;
  return { name: fileNameOf(s.settings, 'hkai', d), data: ad.data, warnings: ad.warnings, ...(ad.sheet ? { sheet: ad.sheet } : {}) };
}

/**
 * Fills the ΗΚΑΙ (specimen 15) for day `d`. `front`/`back`: the sheets of the front and the back page (empty: the ones
 * that look most like them). `map`: where each number goes; without it, it is found from the texts of the form
 * (detectHkai), and on top of that what the user corrected (`cells`, Αρχεία Excel > ΗΚΑΙ). The back page from its
 * labels (tplmap.ts): "1. ΕΓΓΡΑΦΕΣ:" ... "6. ΛΟΙΠΑ:", "Υπαξιωματικοί:", guards, vehicles. Throws TemplateError when the
 * totals are not formulas.
 */
export async function fillHkaiFor(tpl: Buffer, s: AppState, d: ISODate, opts: HkaiOpts = {}): Promise<ExportResult> {
  // template map (cellFill.ts): a form of another unit that has a map is filled only at the cells of the map
  const mapped = await fillByMap(tpl, s, d, 'hkai', undefined, opts.cellMap);
  if (mapped && 'stop' in mapped) throw new TemplateError(mapped.stop);
  if (mapped) return { name: fileNameOf(s.settings, 'hkai', d), ...mapped };
  const adaptive = await adaptiveFirst(tpl, s, d, opts);
  if (adaptive) return adaptive;
  try {
    return opts.single ? await fillHkai(tpl, s, d, opts) : await fillHkaiApart(fillHkai, tpl, s, d, opts);
  } catch (e) {
    // not the ΗΚΑΙ of the app: it is filled only when it has a saved «Αντιστοίχιση…», else the export stops
    if (e instanceof UnknownFormError) return savedProfileFill(tpl, s, d, opts, e);
    // A form of another unit with a cell that has a formula where the bundled path writes: no stop with an error, the engine
    // fills from what it recognises in the form itself (the same that the screen «Αντιστοίχιση…» shows). «Lost formulas» stays an error.
    const msg = (e as Error)?.message || '';
    if (e instanceof TemplateError || !/έχει τύπο και δεν αλλάζει|^Λάθος κελί/.test(msg) || cleanHkaiCells(opts.cells).cells) throw e;
    const forced = await adaptiveFirst(tpl, s, d, opts, true);
    if (!forced) throw e;
    return forced;
  }
}
