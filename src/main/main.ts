// Main process: βάση, κανόνες, αρχεία. Το UI ζητά ενέργειες μέσω IPC και παίρνει πίσω τη νέα κατάσταση.
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, session, shell } from 'electron';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Store, CorruptDbError, listBackups } from './db';
import { addImage, copyImages, copyTemplates, readImage, restoreExtras } from './eikones';
import { copyDurable, dataDirOf, ownBinding, ownOsDir, writeAll, writeJson, freeName, isLocked, ChangedError, LockedError } from './files';
import { preflight, hasErrors } from '../shared/preflight';
import { apply, rosterChanges, type Command } from '../shared/commands';
import { assetView, registry, ASSET_FILTER_IDS, type AssetFilter, type AssetRow } from '../shared/assets';
import { dm, dow, nowHM, nowParts, pskDays, today, type ISODate } from '../shared/dates';
import { Workbook, mergeFirstSheets, mergeSheets, sheetSafe } from './xlsx';
import { zipHash } from './ziphash';
import { off, useWorker, warmWorker, workerUp } from './offload';
import type { Fail, FormPv, FormPvReq, LayoutPv, LayoutReq, MapScreen, MapTried, TplStop } from '../shared/api';
import { previewOf, printSetup } from './formPreview';
import type { LayoutSheet } from '../shared/layout';
import type { Boot, CmdResult, Diag, ExcelBusy, WriteTime, DirTarget, EssoArchiveInfo, EssoInfo, EssoResult, EssoStart, ExportKind, ExportOpts, ExportResult, FormInfo, FormOut, ImportPreview, SourceBook, SourceStatus, TemplateInfo, WritePreview } from '../shared/api';
import { PREV_EVERY, SourceMetaStore, OldFormatError, holdPatch, bookNow, setBookReader, locateCheck, locateNow, writeGroup, type WriteOutcome, readBook, stamp, valuesHash, syncStamp, syncStampNow, tableState, tidyPreview, writeSource, MAX_COLS, type SourceMeta } from './sources';
import { DEFAULT_CONVERTERS } from './xlsConvert';
import { withRoomExtras } from '../shared/roomExtra';
import { totalsTouched } from '../shared/totals';
import { planSourceOwn, ownSnap } from '../shared/rosterUnitWrite';
import { readOwnRoster, rosterProfileOf, previewNotes, lexOf, rosterNeeds } from '../shared/rosterUnit';
import { parseRoster, type CellValue, type RawSheet, type RosterOverride } from '../shared/roster';
import { FORM_KINDS, KIND, KINDS, colLetter, timeCols, capExtraCols, capExtras, NEW_KINDS, ambiguousLines, dutiesBinding, dutiesSheet, canCreate, STATUS_KINDS, baseOf, bestFor, refitCols, keepHeads, bindingMonth, defaultBinding, describeSets, detectHkai, kindsForPeople, detectTables, diffStatuses, inRoster, isCadreKind, sheetHost, isStatusKind, parseStatuses, planPeopleWrite, snapFromSheet, snapPeople, rowName, stepRows, withRows,
  tableHash, type FormBinding, type FormKind, type ListKind, type SourceBinding, type StatusKind } from '../shared/sources';
import { normGreek, upper } from '../shared/text';
import { PKEYS, type PKey } from '../shared/personal';
import { isUnit } from '../shared/mode';
import { CADRE_OPT, cadreMeta } from '../shared/cadreSource';
import { designMade, fillFroura, fillHkai, fillOuts, signMade, sigsOf, TemplateError } from './exports';
import { modelOfFile, profileFor, restoreCopy, tryFill, xlsxBuffer, xlsxFile } from './tplAdapt';
import type { TplReq } from '../shared/tplMap';
import { unresolvedCodes } from '../shared/dutyGrid';
import { listModelOf, listTry } from './tplLists';
import { draftMap, hkModelOf, mapCopy, mapModelOf, mapSource, mapTry, sideModelOf, type MapSource } from './cellMapModel';
import { keepCopy } from './cellMapKeep';
import { tplHash } from './cellFill';
import { cellMapFor, cellMapsOf, type CellMap, type RowOp } from '../shared/cellMap';
import { priorMaps } from '../shared/cellMapMove';
import type { MapSaveReq, MapTryReq } from '../shared/cellMapEdit';
import type { ListReq } from '../shared/listMap';
import { checkTemplate, makeHdDocx } from './hdDocx';
import { headFor } from '../shared/docHead';
import { cleanHd, hdHeadDate, hdTags, HD_SECTIONS, type HdDoc } from '../shared/hd';
import { cleanOpts, infoOf, openBook, previewHtml, printKey, renderBook, renderOpen, sectionsHtml, type Book, type PrintOpts } from './print';
import { xlLook } from '../shared/xlLook';
import { buildTemplate, fillReport, inspectTemplate, placeSheets, previewReport, previewTemplate, type GroupKey } from './reports';
import { forBuild, repDate, repFileName, rowsOf, sigsNone, splitOk, withBuilt, type BuildOpts, type RepKind, type Report } from '../shared/reports';
import { PV_PAGES } from '../shared/repPage';
import type { ImportRow } from '../shared/commands';
import { fileNameOf, frouraName, newStem, safeName } from '../shared/fileNames';
import { hkLvOn, isOutsAll, phaseBase, phaseList, phaseName, type AppState, type AuditEntry, type Phase } from '../shared/domain';
import type { Sig, SigForm } from '../shared/sigs';
import type { ImerReq } from '../shared/imer';
import { ESSO_SERIES, currentEsso, essoName, freshState, parseEsso, restoredPath } from '../shared/esso';
import { SOURCES_FILE, listArchives, readArchive, writeArchive } from './esso';
import { hkRowsOf } from '../shared/ranks';
import { createUpdater } from './updater';
import { setUnitKind, unitKindOf, unitText } from '../shared/unit';

const DEV = !app.isPackaged;
const BUNDLED = DEV ? process.cwd() : path.join(process.resourcesPath, 'app');

// Φορητή εγκατάσταση: τα δεδομένα δίπλα στο .exe αν ο φάκελος γράφεται, αλλιώς στο προφίλ του χρήστη
function writableDir(dir: string): boolean {
  try { fs.mkdirSync(dir, { recursive: true }); const t = path.join(dir, '.w'); fs.writeFileSync(t, ''); fs.unlinkSync(t); return true; } catch { return false; }
}
// Το όνομα άλλαξε σε «Γραφείο Λοχία» (11/10). Το προφίλ μένει στον παλιό φάκελο για να βρίσκει τα δεδομένα και τις προτιμήσεις.
app.setPath('userData', path.join(app.getPath('appData'), 'Γραφείο Ίλης'));
// Windows: φορητός φάκελος δίπλα στο .exe. Linux (/opt) και macOS (μέσα στο .app) δεν γράφονται ή χαλάνε με τις ενημερώσεις, οπότε data\ και templates\ μένουν στο προφίλ του χρήστη.
const ROOT = DEV ? process.cwd() : process.platform === 'win32' ? path.dirname(process.execPath) : app.getPath('userData');
// Όπου υπάρχει ήδη η βάση (πρώτα δίπλα στο exe): μια στιγμιαία αποτυχία του ελέγχου εγγραφής δεν χωρίζει πια τα δεδομένα στα δύο
const DATA_AT = dataDirOf(path.join(ROOT, 'data'), path.join(app.getPath('userData'), 'data'), writableDir);
const DATA = DATA_AT.dir;
process.env.GRAFEIO_DATA = DATA;   // για τα Excel με εικόνες επικεφαλίδας (eikones.ts), και στο νήμα των Excel
const BACKUPS = path.join(DATA, 'backups');
const T0 = Date.now();
// Διακόπτης GPU (έρευνα §5.6): σε παλιές κάρτες γραφικών με Windows 7 η επιτάχυνση μπορεί να κοστίζει μνήμη ή να δίνει μαύρη οθόνη.
// Αλλάζει από την οθόνη «Διάγνωση» και ισχύει στην επόμενη εκκίνηση.
const FLAGS = path.join(DATA, 'flags.json');
const readFlags = (): { disableGpu?: boolean } => { try { return JSON.parse(fs.readFileSync(FLAGS, 'utf8')); } catch { return {}; } };
// Μικρά στοιχεία που δεν ανήκουν στη βάση (για να μη χάνονται με μια επαναφορά): τελευταίο αντίγραφο σε USB, ως πού είδε ο χρήστης το ιστορικό
const META = path.join(DATA, 'meta.json');
type Meta = { lastUsb?: string; usbDir?: string; seenAudit?: number; essoArchives?: string[]; repLast?: Record<string, string>; repTimes?: Record<string, RepTimes>; repSheets?: Record<string, RepSheets>; repHist?: Record<string, RepHist[]>; printPrefs?: Record<string, Partial<PrintOpts>>; printDuplex?: boolean };
// printPrefs: οι ρυθμίσεις του παραθύρου «Εκτύπωση» ανά έντυπο (printKey)· printDuplex: ο εκτυπωτής τυπώνει μόνος του διπλή όψη
// Έντυπα: πόσες φορές βγήκε ο καθένας σε κάθε έντυπο με τυχαίους (ανά ΕΣΣΟ: η Νέα ΕΣΣΟ ξεκινά από το μηδέν) και ποια φύλλα
// έγραψε κάθε έντυπο σε ποιο αρχείο (για να μη γράψει πάνω σε φύλλο που δεν έφτιαξε, και να μην τα διαβάζει η εισαγωγή)
type RepTimes = { essos: string; n: Record<string, number> };
type RepSheets = { file: string; sheets: string[]; groups: GroupKey[] };
// ιστορικό εκδόσεων: ποιοι μπήκαν κάθε φορά που βγήκε (για να ξαναβγεί ίδιο αν χαθεί το χαρτί)· τα 10 τελευταία ανά έντυπο
type RepHist = { at: string; date: ISODate; ids: (number | string)[]; n: number; file: string; sheets?: string[] };
const HIST_MAX = 30;   // repLast: πότε βγήκε κάθε έντυπο   // essoArchives: φάκελοι αρχείων ΕΣΣΟ που γράφτηκαν
const readMeta = (): Meta => { try { return JSON.parse(fs.readFileSync(META, 'utf8')); } catch { return {}; } };
const writeMeta = (m: Partial<Meta>) => { try { writeJson(META, { ...readMeta(), ...m }); } catch (e) { console.error('meta', e); } };
const USB_DIR = 'Γραφείο Ίλης αντίγραφα';
const USB_KEEP = 10;
if (readFlags().disableGpu || process.argv.includes('--disable-gpu')) app.disableHardwareAcceleration();
// Ελληνικά για το Chromium: τα πεδία ημερομηνίας δείχνουν ημέρα/μήνα/έτος και σε Windows με αγγλικές ρυθμίσεις (αλλιώς μήνας/ημέρα)
app.commandLine.appendSwitch('lang', 'el');
const USER_TPL = path.join(ROOT, 'templates');
// Έντυπα: τα πρότυπά σου (ανεβασμένα ή φτιαγμένα εδώ), με όνομα αρχείου <id>.xlsx· μένουν και στη Νέα ΕΣΣΟ
const TPL_DIR = path.join(DATA, 'Πρότυπα εντύπων');
const TPL_NAME = /^[0-9a-f-]{36}\.xls[xm]$/i;
const TPL_MAX = 5 * 1024 * 1024;
const tplBuf = (file: string) => { if (!TPL_NAME.test(file)) throw new Error('Άγνωστο πρότυπο'); const f = path.join(TPL_DIR, file); if (!fs.existsSync(f)) throw new Error('Λείπει το αρχείο του προτύπου. Ανέβασέ το ξανά στα Έντυπα › Πρότυπα.'); return fs.promises.readFile(f); };   // ο λοχίας μπορεί να βάλει εδώ δική του έκδοση εντύπου
// αποθηκευμένο έντυπο που βγαίνει: «Υπογραφές: Καμία» του «Φτιάξ' το εδώ» ισχύει και για όσα αποθηκεύτηκαν πριν τη διόρθωση (shared/reports sigsNone)
const savedSigs = (r: Report, file: string): Report => {
  const t = (store.state.settings.reportTpls || []).find(x => x.id === r.tpl); if (r.sigs || !t?.built) return r;
  let edited = false; try { edited = !!t.mtime && Math.abs(fs.statSync(path.join(TPL_DIR, file)).mtimeMs - t.mtime) > 2000; } catch { /* λείπει: το λέει το tplBuf */ }
  return sigsNone(r, store.state.settings.reportTpls, edited);
};
const TPL: { id: ExportKind; name: string; file: string }[] = [
  { id: 'froura', name: 'Κατάσταση υπηρεσιών (ΦΡΟΥΡΑ ΣΒΕΝ)', file: 'froura.xlsx' },
  { id: 'froura', name: 'Κατάσταση υπηρεσιών (ΦΡΟΥΡΑ ΣΠΕΝ)', file: 'froura-spen.xlsx' },
  { id: 'hkai', name: 'ΗΚΑΙ (μπροστινο, πισω)', file: 'hkai.xlsx' },
  { id: 'outs', name: 'Εξοδούχοι / Παραμένοντες', file: 'exodouxoi.xlsx' }
];
const tplPath = (file: string) => (fs.existsSync(path.join(USER_TPL, file)) ? path.join(USER_TPL, file) : path.join(BUNDLED, 'templates', file));
// Έντυπα: ποιο template και ποιος φάκελος (Αρχεία Excel). Χωρίς επιλογή: τα templates της εφαρμογής.
const FORM_FILE: Record<Exclude<FormKind, 'check'>, string> = { froura: 'froura.xlsx', frouraSpen: 'froura-spen.xlsx', hkai: 'hkai.xlsx', outs: 'exodouxoi.xlsx' };
const formBinding = (f: FormKind): FormBinding => ownBinding(store.state.settings.forms?.[f]);
const formOf = (kind: ExportKind, s: AppState): FormKind => (kind === 'froura' || kind === 'frouraPsk' ? (phaseBase(s.settings) === 'spen' ? 'frouraSpen' : 'froura') : kind === 'hkai' ? 'hkai' : kind === 'check' ? 'check' : 'outs');
function appFormTpl(f: Exclude<FormKind, 'check'>): string {
  const file = tplPath(FORM_FILE[f]);
  if (!fs.existsSync(file)) throw new Error('Λείπει το έντυπο ' + FORM_FILE[f] + ' από τον φάκελο templates');
  return file;
}
function formTpl(f: Exclude<FormKind, 'check'>): string {
  const b = formBinding(f);
  if (b.file) { if (!fs.existsSync(b.file)) throw new Error('Δεν βρέθηκε το template ' + b.file + '. Διάλεξε άλλο στα «Αρχεία Excel» ή γύρνα στο template της εφαρμογής.'); return b.file; }
  return appFormTpl(f);
}
// Το αρχείο υπηρεσιών ή η ΗΚΑΙ της μονάδας δεν γέμισε (χάρτης που δεν τελείωσε, αλλαγή γραμμών που δεν γίνεται, άγνωστο έντυπο): η οθόνη δείχνει κουμπί για τον
// «Χάρτη…» του. Μόνο για Υπηρεσίες, ΗΚΑΙ και Εξοδούχους με δικό της αρχείο .xlsx/.xlsm (η οθόνη του χάρτη δεν διαβάζει παλιό .xls).
function tplStopOf(kind: ExportKind, s: AppState, e: unknown): TplStop | undefined {
  if (!(e instanceof TemplateError) || (kind !== 'froura' && kind !== 'frouraPsk' && kind !== 'hkai' && kind !== 'outs' && kind !== 'outsPsk')) return undefined;
  const form = formOf(kind, s); const file = formBinding(form).file;
  return file && !/\.xls$/i.test(file) ? { form, file: path.basename(file) } : undefined;
}
const formDir = (f: FormKind, date: ISODate) => { const b = formBinding(f); const dir = b.dir || outputDir(); return b.monthly === false ? dir : path.join(dir, date.slice(0, 7)); };
// Νέα Excel ανά είδος: στον φάκελο του είδους (Ρυθμίσεις → Φάκελοι), αλλιώς στον γενικό
const newDir = (k: ListKind) => ownOsDir(store.state.settings.newDirs?.[k]) || outputDir();
const dirOf = (t: DirTarget) => (t === 'output' ? outputDir() : 'form' in t ? formBinding(t.form).dir || outputDir() : newDir(t.kind));
const templates = (): TemplateInfo[] => [
  ...TPL.map(t => { const f: FormKind = t.file === 'froura.xlsx' ? 'froura' : t.file === 'froura-spen.xlsx' ? 'frouraSpen' : t.id === 'hkai' ? 'hkai' : 'outs'; const b = ownBinding(store?.state.settings.forms?.[f]);
    const name = unitText(t.name, unitKindOf(store?.state.settings));
    return b?.file ? { id: t.id, name, file: b.file, ok: fs.existsSync(b.file), custom: true } : { id: t.id, name, file: t.file, ok: fs.existsSync(tplPath(t.file)), custom: fs.existsSync(path.join(USER_TPL, t.file)) }; }),
  { id: 'check', name: 'Έλεγχος υπηρεσιών (μηνιαίο πλέγμα)', file: 'δημιουργείται από την εφαρμογή', ok: true, custom: false }
];

let store: Store;
let seenUntil = 0, sessionStart = 0;   // «Τι άλλαξε από το προηγούμενο άνοιγμα»: ενέργειες με id σε (seenUntil, sessionStart]
let win: BrowserWindow | null = null;
const ctx = () => ({ today: today(), newId: () => crypto.randomUUID() });
const outputDir = () => ownOsDir(store.state.settings.outputDir) || path.join(app.getPath('documents'), 'Γραφείο Ίλης');
// Τι έχει ήδη το UI: η κατάσταση και η τελευταία γραμμή ιστορικού που του στάλθηκαν. Οι εντολές δεν αλλάζουν
// αντικείμενα, φτιάχνουν νέα, οπότε ό,τι έχει την ίδια αναφορά με πριν δεν άλλαξε και δεν ξαναστέλνεται.
let sent: AppState | null = null, sentAudit = 0;
function snapshot(): { state: AppState; audit: AuditEntry[] } {
  const audit = store.audit(); sent = store.state; sentAudit = Math.max(sentAudit, audit[0]?.id || 0);
  return { state: store.state, audit };
}
function reply(text: string, fullAudit = false): CmdResult {
  const s = store.state; const changes: Partial<AppState> = {};
  for (const k of Object.keys(s) as (keyof AppState)[]) if (!sent || s[k] !== sent[k]) (changes as any)[k] = s[k];
  sent = s;
  const newAudit = fullAudit ? [] : store.audit(300, sentAudit);
  const audit = fullAudit ? store.audit() : undefined;
  sentAudit = Math.max(sentAudit, (audit || newAudit)[0]?.id || 0);
  return { ok: true, changes, newAudit, audit, text };
}
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

// Τρέχει μια εντολή και τη γράφει. Ό,τι άλλαξε φτάνει στο UI με την επόμενη απάντηση reply() (και όσα έγιναν χωρίς αυτό, π.χ. λήξεις)
function runCmd(cmd: Command): { ok: true; text: string } | { ok: false; error: string } {
  try {
    const prev = store.state; setUnitKind(prev.settings);   // ΗΚΑΙ ή ΗΚΑΛ στα κείμενα του ιστορικού
    const r = apply(store.state, cmd, ctx());
    const changed = r.state !== store.state;
    // μία εγγραφή της βάσης στον δίσκο ανά ενέργεια, όχι μία ανά γραμμή ιστορικού· αν δεν γραφτεί, γυρίζουν όλα πίσω
    store.transact(() => {
      if (changed) {
        const patch = store.commit(r.state);
        const undoable = r.undoable !== false;
        if (r.text) store.addAudit({ at: nowHM(), day: today(), text: r.text, files: r.files, source: r.source || 'app', undoable }, undoable ? patch : null, false);
      } else if (r.text) store.addAudit({ at: nowHM(), day: today(), text: r.text, files: r.files, source: r.source || 'app', undoable: false }, null, false);
      for (const t of r.extra || []) store.addAudit({ at: nowHM(), day: today(), text: t, files: [], source: 'auto', undoable: false }, null, false);
    }, !!(changed || r.text || r.extra?.length));
    if (changed) scheduleAuto(prev, store.state);
    return { ok: true, text: r.text };
  } catch (e) { return fail(e); }
}

// Κάθε μέρα: όσα ιατρικά/ποινές έληξαν χθες γράφονται στο ιστορικό (Κ-04, Κ-10), και ένα αντίγραφο της βάσης
// Με την εφαρμογή ανοιχτή από μέρα σε μέρα: τα φύλλα με «Μόνο όσες ισχύουν» ξαναγράφονται, ώστε να σβηστούν όσα έληξαν χθες
// (χωρίς αλλαγή στα δεδομένα δεν θα γράφονταν ως την επόμενη εκκίνηση)
let dayOf = '';
function daily() {
  const d = today();
  if (store.state.statuses.some(x => x.open && x.to < d)) runCmd({ t: 'extendOpen' });
  if (!store.hasAuditToday(d, 'auto')) runCmd({ t: 'expire' });
  if (isUnit(store.state.settings) && store.state.people.some(p => p.moves?.some(m => !m.done && m.on <= d))) runCmd({ t: 'applyMoves' });   // κινήσεις δύναμης (μονάδα) που έφτασε η μέρα τους
  if (dayOf && dayOf !== d) {
    // και το Δυναμολόγιο: τα σύνολα κάτω από το ΣΥΝΟΛΙΚΟ είναι της σημερινής μέρας
    const ks: ListKind[] = [...STATUS_KINDS.filter(k => bindingOf(k)?.scope === 'active' && bindingOf(k)?.write !== false), ...(bindingOf('people') ? ['people' as const] : [])];
    if (ks.length) { ks.forEach(k => dirty.add(k)); clearTimeout(autoTimer); autoTimer = setTimeout(runAuto, 1200); }
  }
  dayOf = d;
  const dir = path.join(DATA, 'backups');
  const has = fs.existsSync(dir) && fs.readdirSync(dir).some(f => f.startsWith('ilh_' + d));
  if (!has) { try { store.backup('ημερήσιο'); store.pruneBackups(); } catch (e) { console.error('backup', e); } }
}

// το βαρύ ExcelJS φορτώνεται μόνο όταν χρειαστεί
const nodeRequire: NodeRequire = require;
const excel = (): typeof import('./excel') => nodeRequire(path.join(__dirname, 'excel.js'));

// Μία εξαγωγή τη φορά, και ποτέ ατελείωτη αναμονή: αν κάτι κολλήσει (αργός δίσκος, antivirus), μετά από EXPORT_MAX
// το κουμπί ξεκλειδώνει με μήνυμα αντί να μένει στο «Δημιουργία…»
const EXPORT_MAX = 60000;
let exporting = false;
async function exportGuarded(kind: ExportKind, date: ISODate, opts: ExportOpts): Promise<ExportResult> {
  if (exporting) return { ok: false, error: 'Βγαίνει ήδη άλλο έντυπο. Περίμενε να τελειώσει και ξαναπάτα.' };
  exporting = true;
  let timer: NodeJS.Timeout | undefined;
  const slow = new Promise<ExportResult>(res => { timer = setTimeout(() => res({ ok: false, error: 'Η εξαγωγή άργησε πάνω από ένα λεπτό. Δες αν ο φάκελος των Excel είναι σε USB ή δίσκο δικτύου που δεν απαντά (Ρυθμίσεις → Φάκελος για τα Excel) και ξαναπάτα.' }), EXPORT_MAX); });
  const work = exportFile(kind, date, opts);
  try { return await Promise.race([work, slow]); }
  finally { clearTimeout(timer); work.finally(() => { exporting = false; }); }
}

// Τα βαριά των εντύπων στο νήμα των Excel (offload.ts), με την κατάσταση s· αν το νήμα δεν δουλεύει, εδώ όπως πριν
const X = {
  froura: (buf: Buffer, s: AppState, d: ISODate, sheet?: string, sigs?: Sig[] | null, headId?: string | null, cellMap?: CellMap | null) => off('fillFroura', [buf, d, undefined, sheet, sigs, headId, cellMap], () => fillFroura(buf, s, d, undefined, sheet, sigs, headId, cellMap), s),
  hkai: (buf: Buffer, s: AppState, d: ISODate, opts: Parameters<typeof fillHkai>[3]) => off('fillHkai', [buf, d, opts], () => fillHkai(buf, s, d, opts), s),
  outs: (buf: Buffer, s: AppState, d: ISODate, sheets: Parameters<typeof fillOuts>[3], sigs?: Sig[] | null, headId?: string | null, cellMap?: CellMap | null) => off('fillOuts', [buf, d, sheets, sigs, headId, cellMap], () => fillOuts(buf, s, d, sheets, sigs, headId, cellMap), s),
  merge: (bufs: Buffer[], names: string[], pick?: string) => off('mergeFirstSheets', [bufs, names, pick], () => mergeFirstSheets(bufs, names, pick)),
  mergeSheets: (bufs: Buffer[], picks: string[][], names: string[][]) => off('mergeSheets', [bufs, picks, names], () => mergeSheets(bufs, picks, names)),
  zipHash: (b: Buffer) => off('zipHash', [b], () => zipHash(b)),
  valuesHash: (b: Buffer) => off('valuesHash', [b], () => valuesHash(b))
};
// Τα Excel που φτιάχνει η εφαρμογή (excel.ts), με τις υπογραφές τους και ό,τι μετακίνησες πάνω στο χαρτί (Michael, 22/10)
type MadeKind = 'check' | 'lists' | 'rosterPrint' | 'rosterPreview' | 'cadre' | 'weapons' | 'imer' | 'cadreLeave' | 'cadrePlan' | 'cadreDuty' | 'monthCal' | 'assets' | 'vehicles';
const MADE_FORM: Record<MadeKind, SigForm> = { check: 'check', lists: 'roster', rosterPrint: 'roster', rosterPreview: 'roster', cadre: 'cadre', weapons: 'weapons', imer: 'imer', cadreLeave: 'cadreLeave', cadrePlan: 'cadrePlan', cadreDuty: 'cadreDuty', monthCal: 'monthCal', assets: 'assets', vehicles: 'vehicles' };
// Ό,τι χρειάζεται το κάθε Excel πέρα από την ημερομηνία: Ημερολόγιο (ImerReq), Άδειες (έτος, στέλεχος), Πρόγραμμα αδειών (μήνας, φίλτρο), Μητρώο οπλισμού (γραμμές της οθόνης)
type MadeArg = ImerReq | { year: number; cid?: string } | { ym: string; filter?: string } | { rows: AssetRow[] };
// Οι τιμές της προεπισκόπησης «Θέσεις στο χαρτί»: ο μήνας/έτος της ημέρας και όλο το μητρώο
function previewArg(f: MadeKind, date: ISODate, s: AppState): MadeArg | undefined {
  return f === 'cadreLeave' ? { year: +date.slice(0, 4) } : f === 'cadrePlan' ? { ym: date.slice(0, 7) } : f === 'cadreDuty' || f === 'monthCal' ? { ym: date.slice(0, 7) }
    : f === 'assets' ? { rows: assetView(s, { filter: 'all', q: '' }, date, registry(s, { day: date, hm: nowHM() })) } : undefined;
}
async function made(what: MadeKind, date: ISODate, s: AppState, sigs?: Sig[] | null, arg?: MadeArg, headId?: string | null): Promise<{ name: string; data: Buffer; warnings: string[]; layout: LayoutSheet[] }> {
  const x = excel();
  const m = what === 'check' ? await off('dutyCheck', [date.slice(0, 7)], () => excel().dutyCheck(s, date.slice(0, 7)), s)
    : what === 'lists' ? await x.rosterLists(s, date) : what === 'rosterPrint' ? await x.rosterPrint(s, date) : what === 'rosterPreview' ? await x.rosterPreview(s, date)
    : what === 'cadre' ? await x.cadreLists(s, date) : what === 'imer' ? await x.imerBook(s, arg as ImerReq)
    : what === 'cadreLeave' ? await x.cadreLeaveBook(s, (arg as { year: number }).year, date, (arg as { cid?: string }).cid)
    : what === 'cadrePlan' ? await x.cadrePlanBook(s, (arg as { ym: string }).ym, date, (arg as { filter?: string }).filter)
    : what === 'cadreDuty' ? await x.cadreDutyBook(s, (arg as { ym: string }).ym, date)
    : what === 'monthCal' ? await x.monthCalBook(s, (arg as { ym: string }).ym, date)
    : what === 'assets' ? await x.assetBook(s, (arg as { rows: AssetRow[] }).rows, date)
    : what === 'vehicles' ? await x.vehicleBook(s, date) : await x.weaponsBook(s, date);
  const form = MADE_FORM[what];
  const r = await off('signMade', [m.data, form, m.marks, sigs, headId, date], () => signMade(m.data, s, form, m.marks, sigs, headId, date), s);
  return { name: m.name, ...r };
}
// Με ποιο αρχείο και ποιον χάρτη γεμίζει το έντυπο της μονάδας (cellMapModel.ts mapSource)· χωρίς έτοιμο χάρτη αυτού του είδους δεν διαβάζεται τίποτα
const mapName = (file: string) => path.basename(file).replace(/\.xls[xm]?$/i, '');
async function mapSrc(file: string, buf: Buffer, s: AppState, kind: CellMap['kind']): Promise<MapSource> {
  if (/\.xls$/i.test(file) || !cellMapsOf(s.settings).some(m => m.kind === kind && m.done)) return {};
  const phase = kind === 'services' ? s.settings.phase || 'sven' : undefined; const name = mapName(file);
  return off('mapSource', [TPL_DIR, name, buf, kind, phase], () => mapSource(TPL_DIR, name, buf, s, kind, phase), s);
}
// Το συμπληρωμένο έντυπο (χωρίς εγγραφή): το ίδιο για το κουμπί και για την αυτόματη ενημέρωση όσων έχουν ήδη βγει
// sigs: υπογραφές μόνο για αυτή τη φορά (αλλιώς των Ρυθμίσεων ή του εντύπου)
// appTpl: αυτή τη φορά το έντυπο της εφαρμογής, όχι το αρχείο της μονάδας («Βγάλ' το με το έντυπο της εφαρμογής», όταν το πρότυπό της δεν είναι έτοιμο)
async function produce(kind: ExportKind, date: ISODate, s: AppState, sigs?: Sig[] | null, headId?: string, appTpl?: boolean): Promise<{ name: string; data: Buffer; warnings?: string[]; layout?: LayoutSheet[]; empty?: string[]; sheet?: string }> {
  const form = formOf(kind, s);
  if (kind === 'check') return made('check', date, s, sigs, undefined, headId);
  const b: FormBinding = appTpl ? {} : formBinding(form);
  const unit = await xlsxBuffer(appTpl ? appFormTpl(form as Exclude<FormKind, 'check'>) : formTpl(form as Exclude<FormKind, 'check'>));   // .xls (ΗΚΑΙ/ΗΚΑΛ της μονάδας): μέσω μετατροπέα, το αρχικό δεν αλλάζει ποτέ
  // «Το αρχείο άλλαξε» (χάρτης προτύπου, βήμα 4α): το αρχείο της μονάδας δεν έχει πια έτοιμο χάρτη αλλά η προηγούμενη μορφή του είχε. Το ίδιο έντυπο γεμίζει με
  // τον χάρτη που είχε (src.map)· αλλαγμένο έντυπο γεμίζει στο αντίγραφο που κρατά η εφαρμογή (src.copy) και η εξαγωγή το λέει (src.warn).
  const mk = kind === 'froura' || kind === 'frouraPsk' ? 'services' as const : kind === 'hkai' ? 'hkai' as const : kind === 'outs' || kind === 'outsPsk' ? 'outs' as const : null;
  const src = mk && b.file ? await mapSrc(b.file, unit, s, mk) : {};
  const buf = src.copy || unit; const told = <T extends { warnings?: string[] }>(r: T): T => (src.warn ? { ...r, warnings: [src.warn, ...(r.warnings || [])] } : r);
  if (kind === 'frouraPsk' || kind === 'outsPsk') {
    // ΠΣΚ: ένα αρχείο, ένα φύλλο ανά ημέρα (Παρ, Σαβ, Κυρ)
    const fr = kind === 'frouraPsk'; const days = pskDays(date);
    const parts = await Promise.all(days.map(d => (fr ? X.froura(buf, s, d, b.sheet, sigs, headId, src.map) : X.outs(buf, s, d, { outs: b.sheet, stay: b.sheet2 }, sigs, headId, src.map))));
    const tabs = days.map(d => dow(d).toUpperCase() + ' ' + dm(d).replace('/', '-'));
    // «Όλη η δύναμη»: δύο φύλλα ανά μέρα, «ΠΑΡ 30-10» (εξοδούχοι) και «ΠΑΡ 30-10 ΔΥΝ» (η υπόλοιπη δύναμη)· αλλιώς το πρώτο φύλλο κάθε μέρας
    const two = !fr && isOutsAll(s.settings) && parts.every(x => x.sheets && x.sheets.length === 2);
    const data = two ? await X.mergeSheets(parts.map(x => x.data), parts.map(x => x.sheets!), tabs.map(n => [n, n + ' ΔΥΝ']))
      : await X.merge(parts.map(x => x.data), tabs, parts[0].sheet || (fr ? b.sheet : undefined));
    const when = { from: days[0], to: days[2], psk: true as const };
    return { name: fr ? frouraName(s.settings, s.settings.phase || 'sven', when) : fileNameOf(s.settings, 'outs', when), data, warnings: [...new Set([...(src.warn ? [src.warn] : []), ...parts.flatMap(x => x.warnings || [])])] };
  }
  if (kind === 'froura') return told(await X.froura(buf, s, date, b.sheet, sigs, headId, src.map));
  // ΗΚΑΙ: οι θέσεις βρίσκονται από τα κείμενα του εντύπου (και του δικού σου στον φάκελο templates), και από πάνω ό,τι διόρθωσες
  if (kind === 'hkai') return told(await X.hkai(buf, s, date, { front: b.sheet, back: b.sheet2, cells: b.cells, sigs, headId, cellMap: src.map }));
  return told(await X.outs(buf, s, date, { outs: b.sheet, stay: b.sheet2 }, sigs, headId, src.map));
}
// Ένα γράψιμο αρχείων τη φορά: η αυτόματη ενημέρωση, το «Ενημέρωση Excel» και η εξαγωγή εντύπου δεν διαβάζουν και
// γράφουν το ίδιο Excel ή το forms.json ταυτόχρονα (αλλιώς χάνεται ό,τι έγραψε ο ένας)
let ioChain: Promise<unknown> = Promise.resolve();
function serial<T>(f: () => Promise<T>): Promise<T> {
  const p = ioChain.then(f, f); ioChain = p.catch(() => undefined); return p;
}

async function exportFile(kind: ExportKind, date: ISODate, opts: ExportOpts): Promise<ExportResult> {
  try {
    const s = store.state;
    // Προέλεγχος: με ✕ δεν βγαίνει έντυπο, με ⚠ χρειάζεται επιβεβαίωση που γράφεται στο ιστορικό
    const checks = preflight(kind, s, date);
    if (hasErrors(checks)) return { ok: false, error: 'Ο προέλεγχος βρήκε λάθη που πρέπει να διορθωθούν πρώτα', checks };
    if (checks.length && !opts.ack) return { ok: false, error: 'Θέλει επιβεβαίωση', checks, needAck: true };
    const { r, out } = await serial(async () => {
      const r = await produce(kind, date, s, opts.sigs, opts.headId, opts.appTpl);
      const [out] = await writeAll([{ dir: formDir(formOf(kind, s), date), name: r.name, data: r.data }]);
      // οι υπογραφές αυτής της φοράς μένουν και στις αυτόματες ενημερώσεις του ίδιου αρχείου
      rememberOut({ form: formOf(kind, s), kind, date, file: out, at: nowHM(), hash: await X.zipHash(r.data), vhash: await X.valuesHash(r.data), ...(stamp(out) || {}), ...(opts.sigs ? { sigs: opts.sigs } : {}), ...(opts.headId ? { headId: opts.headId } : {}), ...(opts.appTpl ? { appTpl: true } : {}) });
      return { r, out };
    });
    // ΗΚΑΙ: το «3. Άδειες» που χρησιμοποιήθηκε μένει για τη μέρα (αλλιώς μια νέα προεπιλογή θα άλλαζε το ξαναβγάλσιμο)
    if (kind === 'hkai') runCmd({ t: 'freezeHkaiLv', date, on: hkLvOn(s, date) });
    for (const d of kind === 'frouraPsk' || kind === 'outsPsk' ? pskDays(date) : [date]) runCmd({ t: 'printed', date: d, at: nowHM(), files: [path.basename(out)] });
    for (const c of checks) store.addAudit({ at: nowHM(), day: today(), text: 'Βγήκε ' + path.basename(out) + ' με προειδοποίηση: ' + c.text, files: [], source: 'app', undoable: false }, null, false);
    if (checks.length) store.flush();
    const warnings = r.warnings || [];
    // «Εκτύπωση»: το Excel γράφεται όπως πάντα και ανοίγει η προεπισκόπηση εκτύπωσης αντί για τον Excel
    if (opts.print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); }
    else if (opts.open) shell.openPath(out);
    return { ok: true, file: out, warnings };
  } catch (e) {
    if (e instanceof LockedError) return { ok: false, error: e.message, locked: true };
    if (e instanceof TemplateError) { const tplStop = opts.appTpl ? undefined : tplStopOf(kind, store.state, e); return { ok: false, error: e.message, checks: [{ level: 'err', text: e.message }], ...(tplStop ? { tplStop } : {}) }; }
    return fail(e);
  }
}

// ------------------------------------------------------------------ Excel που έχουν ήδη βγει: ενημερώνονται μόνα τους
// Κάθε έντυπο που βγήκε για σήμερα ή επόμενη μέρα ξαναγράφεται όταν αλλάξει κάτι στην εφαρμογή (Michael, 11/10).
// Αν δεν άλλαξε το περιεχόμενο δεν αγγίζεται· αν είναι ανοιχτό στο Excel ή ο προέλεγχος βρίσκει λάθος, περιμένει.
// vhash, mtime, size: τι έγραψε η εφαρμογή, για να φαίνεται αν ο χρήστης το άλλαξε μετά με το χέρι
// appTpl: βγήκε με το έντυπο της εφαρμογής ενώ η μονάδα έχει δικό της αρχείο· η αυτόματη ενημέρωση το ξαναγράφει με το ίδιο έντυπο
type OutRec = FormOut & { kind: ExportKind; hash: string; vhash?: string; mtime?: number; size?: number; sigs?: Sig[]; headId?: string; appTpl?: boolean };
const OUTS_FILE = path.join(DATA, 'forms.json');
const readOuts = (): OutRec[] => { try { return JSON.parse(fs.readFileSync(OUTS_FILE, 'utf8')); } catch { return []; } };
const writeOuts = (l: OutRec[]) => { try { writeJson(OUTS_FILE, l); } catch (e) { console.error('forms.json', e); } };
const lastDay = (o: { kind: ExportKind; date: ISODate }) => (o.kind === 'frouraPsk' || o.kind === 'outsPsk' ? pskDays(o.date)[2] : o.kind === 'check' ? o.date.slice(0, 7) + '-31' : o.date);
function rememberOut(o: OutRec) {
  const t = today();
  writeOuts([...readOuts().filter(x => x.file !== o.file && lastDay(x) >= t), o]);
}
const regenForms = () => serial(regenFormsNow);
async function regenFormsNow(): Promise<boolean> {
  const t = today(); const list = readOuts().filter(o => lastDay(o) >= t); let any = false;
  for (const o of list) {
    if (!fs.existsSync(o.file)) { o.error = undefined; o.pending = false; continue; }   // το έσβησε ο χρήστης: δεν το ξαναφτιάχνουμε
    if (o.manual) continue;
    try {
      // Το διόρθωσε ο χρήστης με το χέρι στο Excel: δεν το πατάμε. Ξαναβγαίνει μόνο με το κουμπί της εφαρμογής.
      const st = stamp(o.file);
      if (st && o.vhash && (st.mtime !== o.mtime || st.size !== o.size)) {
        if ((await X.valuesHash(await fs.promises.readFile(o.file))) !== o.vhash) { o.manual = true; o.pending = false; o.error = 'Το άλλαξες με το χέρι στο Excel, οπότε δεν ξαναγράφεται μόνο του. Αν θες τα νέα στοιχεία της εφαρμογής, βγάλ\' το ξανά από την εφαρμογή.'; continue; }
        o.mtime = st.mtime; o.size = st.size;   // απλώς ανοίχτηκε και σώθηκε: ίδιες τιμές
      }
      const s = store.state;
      const errs = preflight(o.kind, s, o.date).filter(c => c.level === 'err');
      if (errs.length) { o.pending = true; o.error = 'Ο προέλεγχος βρήκε λάθος: ' + errs[0].text; continue; }
      const r = await produce(o.kind, o.date, s, o.sigs, o.headId, o.appTpl); const h = await X.zipHash(r.data);
      if (h === o.hash) { o.pending = false; o.error = undefined; continue; }
      await writeAll([{ dir: path.dirname(o.file), name: path.basename(o.file), data: r.data }]);
      o.hash = h; o.vhash = await X.valuesHash(r.data); Object.assign(o, stamp(o.file) || {}); o.at = nowHM(); o.pending = false; o.error = undefined; any = true;
      store.addAudit({ at: nowHM(), day: t, text: 'Ενημερώθηκε μόνο του το ' + path.basename(o.file) + ' (άλλαξαν δεδομένα)', files: [path.basename(o.file)], source: 'auto', undoable: false }, null, false);
    } catch (e) { o.pending = true; o.error = e instanceof Error ? e.message : String(e); }
  }
  writeOuts(list);
  if (any) store.flush();
  return any;
}

// ------------------------------------------------------------------ Αρχεία Excel (πηγές ανά είδος)
const srcMeta = new SourceMetaStore(path.join(DATA, 'sources.json'));
const bindingOf = (k: ListKind): SourceBinding | undefined => store.state.settings.sources?.[k];
const stampNow = () => today() + ' ' + nowHM();
const ovOf = (b?: SourceBinding, file?: string): RosterOverride | undefined => (b && (!file || path.resolve(b.file) === path.resolve(file)) ? { sheet: b.sheet, header: b.header, cols: b.cols } : undefined);
// Ο πίνακας μετακινήθηκε μέσα στο φύλλο (γραμμές από πάνω, από το Excel ή από εγγραφή της εφαρμογής σε άλλο πίνακα του
// ίδιου φύλλου): η αντιστοίχιση ακολουθεί. Δεν είναι ενέργεια του χρήστη, οπότε δεν μπαίνει στην αναίρεση.
// Το ίδιο για στήλες που μετακινήθηκαν ή προστέθηκαν (b.cols, από το refitCols).
function moveBinding(kind: ListKind, b: SourceBinding, colsText?: string) {
  const cur = bindingOf(kind); if (!cur) return;
  const row = cur.header !== b.header, cols = !!b.cols && JSON.stringify(cur.cols) !== JSON.stringify(b.cols), heads = !!b.heads && JSON.stringify(cur.heads || null) !== JSON.stringify(b.heads);
  if (!row && !cols && !heads) return;
  store.commit({ ...store.state, settings: { ...store.state.settings, sources: { ...(store.state.settings.sources || {}), [kind]: { ...cur, header: b.header, cols: cols ? b.cols : cur.cols, ...(b.heads ? { heads: b.heads } : {}) } } } });
  const lbl = 'Excel ' + KIND[kind].label.toLowerCase() + ': ';
  if (row) store.addAudit({ at: nowHM(), day: today(), text: lbl + 'ο πίνακας είναι πια στη γραμμή ' + (b.header + 1) + ' του φύλλου «' + b.sheet + '» (άλλαξαν γραμμές από πάνω)', files: [], source: 'auto', undoable: false }, null);
  if (cols && colsText) store.addAudit({ at: nowHM(), day: today(), text: lbl + colsText, files: [], source: 'auto', undoable: false }, null);
  else if (cols) store.addAudit({ at: nowHM(), day: today(), text: lbl + 'οι στήλες ακολούθησαν τις επικεφαλίδες τους στο φύλλο «' + b.sheet + '» (μπήκε ή μετακινήθηκε στήλη)', files: [], source: 'auto', undoable: false }, null);
}
const sameTable = (a?: SourceBinding, b?: SourceBinding) => !!a && !!b && path.resolve(a.file) === path.resolve(b.file) && a.sheet === b.sheet && a.header === b.header;
// Η αντιστοίχιση ενός είδους όπως είναι τώρα στο αρχείο
async function current(kind: ListKind, b = bindingOf(kind)): Promise<SourceBinding | undefined> {
  if (!b) return b;
  const nb = await locateNow(kind, b);
  if (nb !== b && sameTable(bindingOf(kind), b)) moveBinding(kind, nb);
  return nb;
}
const autoReading = new Set<ListKind>();
async function sourceStatus(): Promise<SourceStatus[]> {
  const metas = srcMeta.all(); const out: SourceStatus[] = [];
  for (const [kind, b0] of Object.entries(store.state.settings.sources || {}) as [ListKind, SourceBinding][]) {
    if (!b0) continue;
    // πρώτα πού είναι τώρα ο πίνακας και οι στήλες του (νέα στήλη στο Excel): αλλιώς η αυτόματη ανάγνωση θα έπαιρνε
    // τιμές από λάθος στήλες. Αν δεν βρίσκονται με σιγουριά, το είδος περιμένει αντιστοίχιση.
    const loc = await locateCheck(kind, b0);
    if (loc.b !== b0) moveBinding(kind, loc.b);
    const b = bindingOf(kind) || loc.b;
    let m = metas[kind]; let t = await tableState(b, m, kind);
    if (t.header != null) moveBinding(kind, { ...b, header: t.header });
    if (t.refresh) srcMeta.set(kind, t.refresh);
    // απλές αλλαγές στο Excel περνούν μόνες τους (με αναίρεση που δεν πειράζει το Excel)
    if (t.changed && t.exists && !loc.need && isStatusKind(kind) && b.autoRead !== false && m?.at && !m.hold && !autoReading.has(kind)) {
      autoReading.add(kind);
      try {
        const cur = bindingOf(kind) || b;
        if ((await importStatuses(kind, cur, {}, false, [], true)).ok) { m = srcMeta.get(kind); t = await tableState(cur, m, kind); }
      } finally { autoReading.delete(kind); }
    }
    // έλεγχος υπηρεσιών: ο μήνας του φύλλου, για την υπενθύμιση όταν αλλάζει ο μήνας
    let month: string | undefined;
    if (kind === 'duties' && t.exists) { try { const sh = (await bookNow(b.file))?.sheets.find(x => x.name === b.sheet); month = (sh && bindingMonth(sh, bindingOf(kind) || b, today())) || undefined; } catch { /* ξανά αργότερα */ } }
    // έλεγχος υπηρεσιών άλλης μονάδας: πόσοι κωδικοί του αρχείου δεν έχουν ακόμα νόημα («Αντιστοίχιση…»)
    let dutyNeeds: number | undefined;
    if (kind === 'duties' && b.unit && t.exists) { try { const sh = (await bookNow(b.file))?.sheets.find(x => x.name === b.sheet); if (sh) dutyNeeds = unresolvedCodes(sh, b, store.state.settings); } catch { /* ξανά αργότερα */ } }
    let rosterNeeds_: number | undefined;
    if (kind === 'people' && t.exists) { try { const bk = await bookNow(b.file); if (bk) rosterNeeds_ = b.own ? 0 : rosterNeeds(bk.sheets, store.state.settings); } catch { /* ξανά αργότερα */ } }
    out.push({ kind, file: b.file, exists: t.exists, synced: !!m?.at, changed: t.changed, at: m?.at || '', error: m?.error, locked: m?.locked, pending: m?.pending, hold: m?.hold, month, ...(loc.need ? { remap: loc.need } : {}), ...(dutyNeeds ? { dutyNeeds } : {}), ...(rosterNeeds_ ? { rosterNeeds: rosterNeeds_ } : {}) });
  }
  return out;
}
const statusAll = async () => ({ sources: await sourceStatus(), forms: readOuts().filter(o => lastDay(o) >= today()).map(({ form, date, file, at, error, pending, manual }) => ({ form, date, file, at, error, pending, manual })) });
const notify = () => { statusAll().then(st => { try { win?.webContents.send('sources', st); } catch { /* παράθυρο κλειστό */ } }, e => console.error('sources status', e)); };
async function bookOf(file: string): Promise<SourceBook> {
  const r = await readBook(file);
  const sheets = notReports(file, r.sheets);
  return { ok: true, file, name: path.basename(file), mtime: r.mtime, size: r.size, sheets: sheets.map(x => ({ name: x.name, rows: x.rows.slice(0, 1000) })), hits: detectTables(sheets) };
}
const sheetOf = (sheets: RawSheet[], name: string) => sheets.find(x => x.name === name);
// Η μορφή που μπήκε, σύντομα (για το Ιστορικό)
const tidyWhat = (t: string[]) => [t.some(x => x.startsWith('Ο τίτλος')) && 'τίτλος στο κέντρο', t.some(x => x.startsWith('Λίστα')) && 'λίστες επιλογής'].filter(Boolean).join(' και ');
function writeText(kind: ListKind, file: string, r: { added: number; changed: number; cleared: number; notFound: string[]; warn?: string[]; created: boolean; rooms?: { n: number; added: number; placed?: number; sheet: string }; tidy?: string[] }, b: SourceBinding) {
  const parts = [r.created && 'φτιάχτηκε', r.added && r.added + (kind === 'people' ? (r.added === 1 ? ' νέος στρατιώτης' : ' νέοι στρατιώτες') : kind === 'cadres' ? (r.added === 1 ? ' νέο στέλεχος' : ' νέα στελέχη') : r.added === 1 ? ' νέα' : ' νέες'), r.changed && r.changed + (r.changed === 1 ? ' αλλαγή' : ' αλλαγές'), r.cleared && r.cleared + ' σβήστηκαν', r.tidy?.length && 'μορφή: ' + tidyWhat(r.tidy)].filter(Boolean).join(', ');
  return 'Excel ' + KIND[kind].label.toLowerCase() + ': ' + path.basename(file) + ' › ' + b.sheet + (parts ? ' (' + parts + ')' : '') + (r.notFound.length ? '. Δεν βρέθηκαν στο φύλλο: ' + r.notFound.slice(0, 5).join(', ') : '')
    + (r.warn?.length ? '. ' + r.warn.join(' ') : '')
    + (r.rooms?.n ? '. Άλλαξε θάλαμος σε ' + (r.rooms.n === 1 ? '1 άτομο' : r.rooms.n + ' άτομα') + ': μετακίνησέ ' + (r.rooms.n === 1 ? 'τον' : 'τους') + ' και στο φύλλο ' + r.rooms.sheet + ' (δεν ενημερώνεται μόνο του)' : '')
    + (r.rooms?.placed ? '. ' + (r.rooms.placed === 1 ? 'Ο νέος γράφτηκε' : 'Οι ' + r.rooms.placed + ' νέοι γράφτηκαν') + ' και στο φύλλο ' + r.rooms.sheet + ', στον θάλαμό ' + (r.rooms.placed === 1 ? 'του' : 'τους') : '')
    + (r.rooms?.added ? '. ' + (r.rooms.added === 1 ? 'Νέος στρατιώτης: γράψ\' τον' : r.rooms.added + ' νέοι στρατιώτες: γράψ\' τους') + ' και στο φύλλο ' + r.rooms.sheet + ', στον θάλαμό ' + (r.rooms.added === 1 ? 'του' : 'τους') + ' (δεν ενημερώνεται μόνο του)' : '');
}
// Γράφει ένα είδος στο Excel του. auto: μόνο αν έχει ξαναγραφτεί/διαβαστεί και το αρχείο δεν άλλαξε από τότε.
type SyncOut = { ok: true; text: string; file: string; unchanged: boolean } | { ok: false; error: string; locked?: boolean };
const syncOut = (kind: ListKind, auto: boolean, create = false): Promise<SyncOut> => serial(() => syncOutNow(kind, auto, create));
// Πριν από αυτόματη εγγραφή: γράφει μόνη της εδώ; πού είναι τώρα ο πίνακας και οι στήλες του· άλλαξε εκτός εφαρμογής;
// Επιστρέφει την αντιστοίχιση για την εγγραφή, ή το αποτέλεσμα αν δεν γράφεται τώρα.
async function autoCheck(kind: ListKind): Promise<{ b: SourceBinding; m?: SourceMeta } | SyncOut> {
  let b = bindingOf(kind); if (!b) return { ok: false, error: 'Δεν έχει οριστεί αρχείο για ' + KIND[kind].label };
  const m = srcMeta.get(kind);
  if (b.write === false || !m?.at || m.hold) return { ok: true, text: '', file: b.file, unchanged: true };
  // οι στήλες όπως είναι τώρα (όπως στην «Ενημέρωση Excel»)· χωρίς σίγουρη αντιστοίχιση δεν γράφει μόνη της
  const loc = await locateCheck(kind, b);
  if (loc.b !== b) { moveBinding(kind, loc.b); b = bindingOf(kind) || loc.b; }
  if (loc.need) return { ok: false, error: 'Περιμένει αντιστοίχιση: ' + loc.need };
  const t = await tableState(b, m, kind);
  if (t.header != null) { moveBinding(kind, { ...b, header: t.header }); b = bindingOf(kind)!; }
  if (t.refresh) srcMeta.set(kind, t.refresh);
  if (t.changed) { srcMeta.set(kind, { pending: true, error: 'Το αρχείο άλλαξε εκτός εφαρμογής. Πάτα «Ανανέωση από Excel» και μετά «Ενημέρωση Excel».' }); return { ok: false, error: 'changed' }; }
  return { b, m };
}
// Μετά την εγγραφή ενός είδους: νέα αντιστοίχιση (στήλες ωρών, πίνακας που κατέβηκε), τι ξέρουμε για το αρχείο, Ιστορικό
function afterWrite(kind: ListKind, b: SourceBinding, r: WriteOutcome): SyncOut {
  if (!r.ok) { srcMeta.set(kind, { pending: true, error: r.error, locked: !!r.locked }); return r; }
  if (r.binding) { moveBinding(kind, r.binding, r.timeCols ? (kind === 'caps' ? 'στήλες για τις δικές σου υπηρεσίες στο φύλλο «' + b.sheet + '»' : 'μπήκαν στήλες ' + KIND[kind].fields.filter(f => (f.k === 'tout' || f.k === 'tin' || f.k === 'dest' || PKEYS.includes(f.k as PKey) || (CADRE_OPT as readonly string[]).includes(f.k)) && b.cols[f.k] == null && r.binding!.cols[f.k] != null).map(f => '«' + f.head + '»').join(' και ') + ' στο φύλλο «' + b.sheet + '» (' + (kind === 'people' ? 'στοιχεία που έχεις στις καρτέλες' : kind === 'cadres' ? 'στοιχεία που έχεις στις καρτέλες των στελεχών' : kind === 'leave' ? 'άδειες με ώρα ή κατεύθυνση' : 'εγγραφές με ώρα') + ')') : undefined); b = bindingOf(kind) || r.binding; }
  srcMeta.set(kind, { ...r.meta, ...(isStatusKind(kind) ? { base: baseOf(kind, store.state, r.meta.keys || []) } : {}), at: stampNow(), pending: false, error: undefined, locked: false, hold: undefined });
  if (r.unchanged) return { ok: true, text: 'Το ' + path.basename(r.file) + ' είχε ήδη τα ίδια', file: r.file, unchanged: true };
  const text = writeText(kind, r.file, r, b);
  store.addAudit({ at: nowHM(), day: today(), text, files: [path.basename(r.file)], source: 'excel', undoable: false }, null);
  return { ok: true, text, file: r.file, unchanged: false };
}
async function syncOutNow(kind: ListKind, auto: boolean, create = false): Promise<SyncOut> {
  let b = bindingOf(kind); if (!b) return { ok: false, error: 'Δεν έχει οριστεί αρχείο για ' + KIND[kind].label };
  let m = srcMeta.get(kind);
  if (auto) { const c = await autoCheck(kind); if ('ok' in c) return c; b = c.b; m = c.m; }
  else b = (await current(kind, b))!;
  return afterWrite(kind, b, await writeSource(kind, b, store.state, m, today(), { tidy: !auto, create }));
}
// Αυτόματη εγγραφή όλων των ειδών ενός αρχείου μαζί (P2): ένα άνοιγμα και μία αποθήκευση, όχι μία ανά είδος
async function syncFileAuto(kinds: ListKind[]) {
  const jobs: { kind: ListKind; b: SourceBinding; meta?: SourceMeta }[] = [];
  for (const k of kinds) { const c = await autoCheck(k); if (!('ok' in c)) jobs.push({ kind: k, b: c.b, meta: c.m }); }
  if (!jobs.length) return;
  // στο νήμα των Excel: το παράθυρο δεν παγώνει όσο γράφεται το Δυναμολόγιο
  const s = store.state, t = today();
  const rs = await off('writeGroup', [jobs, t, { tidy: false }], () => writeGroup(jobs, s, t, { tidy: false }), s);
  jobs.forEach((j, i) => afterWrite(j.kind, j.b, rs[i]));
}
// Μετά από κάθε αλλαγή: τα είδη που άλλαξαν γράφονται στα Excel τους και τα έντυπα που έχουν βγει ενημερώνονται
const dirty = new Set<ListKind>(); let formsDirty = false; let autoTimer: NodeJS.Timeout | undefined; let autoBusy = false;
// Ποια είδη αφορά μια αλλαγή: ό,τι αλλάζει στα άτομα (βαθμός, θάλαμος, πόστο…) γράφεται στα φύλλα που έχουν στήλη γι' αυτό
const capSig = (st: AppState['settings']) => capExtras(st).map(x => x.key + '=' + x.head).join('|');
function kindsOf(prev: AppState, next: AppState): Set<ListKind> {
  const out = new Set<ListKind>();
  if (prev.people !== next.people) kindsForPeople(prev.people, next.people, next.settings.sources || {}).forEach(k => out.add(k));
  if (prev.statuses !== next.statuses) STATUS_KINDS.forEach(k => out.add(k));
  // σύνολα κάτω από το ΣΥΝΟΛΙΚΟ (ΣΤΕΠ, αναρρωτικές, άδειες, νοσοκομείο): γράφονται με το Δυναμολόγιο
  if (totalsTouched(prev.statuses, next.statuses)) out.add('people');
  // και νέα (ή ξανά ενεργή) δική σου υπηρεσία: παίρνει μόνη της στήλη στο φύλλο δυνατοτήτων (capExtraCols)
  if (prev.caps !== next.caps || (prev.settings !== next.settings && capSig(prev.settings) !== capSig(next.settings))) out.add('caps');
  if (prev.guards !== next.guards || prev.dutyLog !== next.dutyLog) out.add('duties');
  // στελέχη: τα στοιχεία τους και οι καταστάσεις τους (που έχουν και τα ονόματά τους) γράφονται στο δικό τους Excel
  if (prev.cadreList !== next.cadreList) { out.add('cadres'); out.add('cadreAbs'); }
  if (prev.cadreAbs !== next.cadreAbs) out.add('cadreAbs');
  return out;
}
// toExcel=false: μόνο τα έντυπα (π.χ. μετά από αναίρεση ανάγνωσης από Excel, που δεν πρέπει να γράψει πίσω στο Excel)
function scheduleAuto(prev: AppState, next: AppState, toExcel = true) {
  if (prev === next) return;
  if (toExcel) kindsOf(prev, next).forEach(k => dirty.add(k));
  // τα έντυπα δεν χρησιμοποιούν δυνατότητες ούτε το «βγήκε στις…»: χωρίς αυτά δεν ξαναπαράγονται
  if ((Object.keys(next) as (keyof AppState)[]).some(k => k !== 'printed' && k !== 'caps' && k !== 'lastExpire' && k !== 'notes' && k !== 'imer' && k !== 'hd' && k !== 'dutyHand' && prev[k] !== next[k])) { formsDirty = true; if (autoReps().length) repDirty = true; }
  if (!dirty.size && !formsDirty) return;
  clearTimeout(autoTimer); autoTimer = setTimeout(runAuto, 1200);
}
// Είδη που δεν γράφονται μόνα τους μέχρι νέα ανάγνωση ή «Ενημέρωση Excel»: το Excel ξέρει πράγματα που η εφαρμογή έχασε
const HOLD_UNDO = 'Αναιρέθηκε μια ανάγνωση από αυτό το Excel και το Excel δεν άλλαξε. Η εφαρμογή δεν γράφει εδώ μόνη της μέχρι να πατήσεις «Ανανέωση από Excel» ή «Ενημέρωση Excel» (με προεπισκόπηση).';
const HOLD_RESTORE = 'Έγινε επαναφορά της βάσης από αντίγραφο, οπότε το Excel μπορεί να έχει νεότερα στοιχεία. Η εφαρμογή δεν γράφει εδώ μόνη της μέχρι να πατήσεις «Ανανέωση από Excel» ή «Ενημέρωση Excel» (με προεπισκόπηση).';
function hold(kinds: Iterable<ListKind>, why: string) {
  for (const k of kinds) { if (!bindingOf(k) || !srcMeta.get(k)?.at) continue; dirty.delete(k); srcMeta.set(k, holdPatch(k, why)); }
}
const holdAll = (why: string) => hold(KINDS.map(k => k.id), why);
// Διάγνωση › «Μέτρηση ταχύτητας»: πόσο κράτησαν οι τελευταίες εγγραφές στο Excel
const writeLog: WriteTime[] = [];
const logWrite = (what: string, t0: number, error?: string) => { writeLog.unshift({ at: nowHM(), what, ms: Date.now() - t0, error }); writeLog.length = Math.min(writeLog.length, 12); };
// ένδειξη στην πάνω μπάρα: «Γράφεται στο Excel…» / «Γράφτηκε 10:42»
const busy = (b: ExcelBusy) => { try { win?.webContents.send('excel:busy', b); } catch { /* παράθυρο κλειστό */ } };
async function runAuto() {
  if (autoBusy) { clearTimeout(autoTimer); autoTimer = setTimeout(runAuto, 1500); return; }
  autoBusy = true;
  let wrote = false, err: string | undefined;
  try {
    // ανά αρχείο: όλα τα είδη του (π.χ. τα φύλλα του Δυναμολογίου) μαζί
    const byFile = new Map<string, ListKind[]>();
    for (const k of [...dirty]) { dirty.delete(k); const b = bindingOf(k); if (!b) continue; const f = path.resolve(b.file); byFile.set(f, [...(byFile.get(f) || []), k]); }
    // ένδειξη μόνο όταν υπάρχει κάτι να γραφτεί: αρχεία με αλλαγές ή έντυπα που έχουν βγει για σήμερα και μετά
    if (byFile.size || (formsDirty && readOuts().some(o => !o.manual && lastDay(o) >= today()))) { wrote = true; busy({ on: true }); }
    for (const [f, ks] of byFile) { const t0 = Date.now(); await serial(() => syncFileAuto(ks)); logWrite(path.basename(f), t0, srcMeta.get(ks[0])?.error); }
    if (formsDirty) { formsDirty = false; const t0 = Date.now(); if (await regenForms()) logWrite('Έντυπα (ΦΡΟΥΡΑ, ΗΚΑΙ, Εξοδούχοι)', t0); }
    if (repDirty) { repDirty = false; if (!wrote && autoReps().length) { wrote = true; busy({ on: true }); } await regenReports(); }
  } catch (e) { console.error('auto', e); err = e instanceof Error ? e.message : String(e); }
  finally { autoBusy = false; notify(); if (wrote) busy({ on: false, at: nowHM(), error: err }); }
}
// όσα περιμένουν (ήταν ανοιχτά στο Excel) ξαναδοκιμάζονται κάθε λεπτό
function retryPending() {
  const metas = srcMeta.all(); let any = false;
  for (const [k, m] of Object.entries(metas) as [ListKind, NonNullable<ReturnType<SourceMetaStore['get']>>][]) if (m?.pending && m.locked) { dirty.add(k); any = true; }
  if (readOuts().some(o => o.pending)) { formsDirty = true; any = true; }
  if (repDirty) any = true;
  if (any) runAuto();
}

// Έντυπα › «Φύλλο στο Δυναμολόγιο» / «Φύλλο σε άλλο Excel…»: το έντυπο γράφεται ως φύλλο (ή φύλλα, ένα ανά θάλαμο) μέσα
// στο αρχείο. Κάθε φορά ξαναγράφονται μόνο τα φύλλα του εντύπου· η εφαρμογή δεν τα διαβάζει ποτέ (εισαγωγή, Αρχεία Excel).
type RepOut = { ok: true; file: string; warnings: string[]; sheets?: string[] } | { ok: false; error: string; locked?: boolean; confirm?: string[] };
const repSheetBase = (r: Report) => sheetSafe(upper((r.target?.sheet || r.name || '').trim())).trim() || 'ΕΝΤΥΠΟ';
function repFileOf(r: Report): string | { error: string } {
  const t = r.target;
  const f = !t || t.to === 'people' ? bindingOf('people')?.file : t.file;
  if (!f) return { error: !t || t.to === 'people' ? 'Δεν έχει οριστεί Δυναμολόγιο. Όρισέ το στα Αρχεία Excel ή διάλεξε «Φύλλο σε άλλο Excel…».' : 'Δεν έχει διαλεχτεί αρχείο. Άνοιξε το έντυπο με «Αλλαγή» και διάλεξε το Excel.' };
  if (!/\.xls[xm]$/i.test(f)) return { error: 'Το ' + path.basename(f) + ' δεν είναι .xlsx: φύλλο γράφεται μόνο σε .xlsx ή .xlsm.' };
  if (!fs.existsSync(f)) return { error: 'Δεν βρίσκω το ' + path.basename(f) + '. Άνοιξε το έντυπο με «Αλλαγή» και διάλεξέ το ξανά.' };
  return f;
}
const sameFile = (a: string, b: string) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
// τα φύλλα ενός αρχείου που έγραψαν τα έντυπα (για να μην τα διαβάζει η εισαγωγή σαν πίνακες)
const repOwned = (file: string): Set<string> => new Set(Object.values(readMeta().repSheets || {}).filter(x => sameFile(x.file, file)).flatMap(x => x.sheets));
const notReports = <T extends { name: string }>(file: string, sheets: T[]): T[] => { const own = repOwned(file); return own.size ? sheets.filter(x => !own.has(x.name)) : sheets; };
// Χωρίς serial μέσα: ο καλών (rep:run, αυτόματη ενημέρωση) το βάζει σε serial με όλη την ανάγνωση-εγγραφή
async function writeRepSheet(r: Report, tplFile: string, ids: (number | string)[], d: ISODate, force: boolean): Promise<RepOut> {
  r = savedSigs(r, tplFile);
  const file = repFileOf(r); if (typeof file !== 'string') return { ok: false, error: file.error };
  const s = store.state; const all = readMeta().repSheets || {};
  const prev = all[r.id] && sameFile(all[r.id].file, file) ? all[r.id] : undefined;
  const base = repSheetBase(r); const split = !!r.split && r.split !== 'none' && splitOk(r.kind);
  const tpl = await tplBuf(tplFile); const o = split ? { prefix: base, stale: prev?.groups || [] } : {};
  const out = await off('fillReport', [tpl, r, ids, d, o], () => fillReport(tpl, s, r, ids, d, o), s);
  const pairs: [string, string][] = split ? out.sheets.map(n => [n, n]) : [[out.sheets[0], base]];
  // φύλλα που διαβάζει η εφαρμογή (Δυναμολόγιο, ιατρικά…) δεν γράφονται ποτέ από πάνω
  const bound = KINDS.map(k => bindingOf(k.id)).filter((b): b is SourceBinding => !!b && sameFile(b.file, file)).map(b => b.sheet.toUpperCase());
  const hit = pairs.map(p => p[1]).find(n => bound.includes(n.toUpperCase()));
  if (hit) return { ok: false, error: 'Το φύλλο «' + hit + '» το διαβάζει η εφαρμογή (είναι πίνακας από τα Αρχεία Excel). Δώσε άλλο όνομα φύλλου στο έντυπο.' };
  const fj = path.join(path.dirname(file), path.basename(file)); const st = stamp(fj);
  const target = await fs.promises.readFile(fj);
  const placed = await off('placeSheets', [target, out.data, pairs, force ? null : prev?.sheets || []], () => placeSheets(target, out.data, pairs, force ? null : prev?.sheets || []));
  if (placed.clash) return { ok: false, error: (placed.clash.length === 1 ? 'Υπάρχει ήδη φύλλο «' + placed.clash[0] + '» στο ' + path.basename(file) + ' που δεν το έφτιαξε αυτό το έντυπο.' : 'Υπάρχουν ήδη τα φύλλα ' + placed.clash.map(x => '«' + x + '»').join(', ') + ' στο ' + path.basename(file) + ' που δεν τα έφτιαξε αυτό το έντυπο.'), confirm: placed.clash };
  const [f] = await writeAll([{ dir: path.dirname(fj), name: path.basename(fj), data: placed.data! }], { prevEvery: PREV_EVERY, expect: st ? { [fj]: st } : undefined });
  const names = pairs.map(p => p[1]);
  const m = readMeta().repSheets || {};
  writeMeta({ repSheets: { ...m, [r.id]: { file: f, sheets: [...new Set([...(prev?.sheets || []), ...names])], groups: out.groups } } });
  return { ok: true, file: f, warnings: out.warnings || [], sheets: names };
}
// τυχαίοι: πόσες φορές βγήκε ο καθένας σε αυτό το έντυπο (η Νέα ΕΣΣΟ αλλάζει το settings.essos, άρα ξεκινά από την αρχή)
const essoKey = () => JSON.stringify(store.state.settings.essos || null);
function repTimes(id: string): Record<string, number> { const t = readMeta().repTimes?.[id]; return t && t.essos === essoKey() ? t.n : {}; }
function countTimes(id: string, ids: (number | string)[]) {
  const n = { ...repTimes(id) }; for (const x of ids) n[String(x)] = (n[String(x)] || 0) + 1;
  writeMeta({ repTimes: { ...(readMeta().repTimes || {}), [id]: { essos: essoKey(), n } } });
}
// «Ενημερώνεται μόνο του»: μετά από κάθε αλλαγή, μέσα στην αυτόματη ενημέρωση (όχι για τυχαίους, που θα άλλαζαν κάθε φορά)
const autoReps = () => (store.state.settings.reports || []).filter(r => r.out === 'sheet' && r.target?.auto && r.pick.mode !== 'random');
let repDirty = false;
async function regenReports(): Promise<boolean> {
  let wrote = false;
  for (const r of autoReps()) {
    const tpl = (store.state.settings.reportTpls || []).find(t => t.id === r.tpl); if (!tpl) continue;
    const t0 = Date.now(); const d = repDate(r, today());
    try {
      const ids = rowsOf(store.state, r, d).map(x => x.id);
      const res = await serial(() => writeRepSheet(r, tpl.file, ids, d, false));
      logWrite('Έντυπο ' + r.name + ' (φύλλο)', t0, res.ok ? undefined : res.error); wrote = true;
    } catch (e) { if (e instanceof LockedError) repDirty = true; logWrite('Έντυπο ' + r.name + ' (φύλλο)', t0, msgOf(e)); }
  }
  return wrote;
}

// Εισαγωγή προσωπικού: από το κουμπί (αναγνώριση μόνη της) ή από τα Αρχεία Excel (με την αντιστοίχιση του χρήστη)
const pending = new Map<string, { rows: ImportRow[]; file: string; binding: SourceBinding | null; stamp: { mtime: number; size: number }; sheet: RawSheet | null }>();
// Δυναμολόγιο άλλης μονάδας: ίδιο σχήμα αποτελέσματος με το parseRoster (rosterUnit.ts)
function ownRosterResult(sheets: RawSheet[], b: SourceBinding): ReturnType<typeof parseRoster> {
  const prof = rosterProfileOf(store.state.settings); const sh = sheetOf(sheets, b.sheet);
  if (!prof?.ros || !sh) return { rows: [], warnings: ['Δεν υπάρχει αντιστοίχιση για το Δυναμολόγιο της μονάδας: πάτα «Αντιστοίχιση…».'], main: b.sheet, essos: '', skipped: [], declared: null, found: 0, suspicious: [] };
  const rd = readOwnRoster(sh, { settings: store.state.settings, people: store.state.people, ros: prof.ros });
  return { rows: rd.rows, warnings: [...previewNotes(rd, prof.ros, lexOf(store.state.settings), store.state.settings), ...rd.warnings], main: sh.name, essos: '', skipped: rd.skipped, declared: null, found: rd.rows.length, suspicious: [] };
}
async function rosterPreview(file: string, b: SourceBinding | null): Promise<ImportPreview | { ok: false; error: string }> {
  try {
    const book0 = await readBook(file); const book = { ...book0, sheets: notReports(file, book0.sheets) };
    if (b) b = refitCols('people', sheetOf(book.sheets, b.sheet), b);
    const src = store.state.settings.sources || {};
    const r = b?.own ? ownRosterResult(book.sheets, b) : parseRoster(book.sheets, { main: ovOf(b || undefined), posts: ovOf(src.posts, file), outside: ovOf(src.outside, file) }, store.state.settings.lists, isUnit(store.state.settings));
    r.rows = withRoomExtras(r.rows, book.sheets, r.main, store.state.people, srcMeta.get('people')?.psnap);   // e-mail, e-mail συγγενή, ομάδα αίματος από το φύλλο ΘΑΛΑΜΟΙ
    if (!r.rows.length) return { ok: false, error: r.warnings[0] || 'Δεν βρέθηκαν άτομα στο αρχείο' };
    // ποιος πίνακας διαβάστηκε: για να γράφονται εκεί οι διορθώσεις (Michael, 11/10)
    const det = b || (() => { const x = bestFor('people', book.sheets.filter(sh => sh.name === r.main)); return x ? { file, sheet: x.sheet, header: x.header, cols: x.cols, write: true } as SourceBinding : null; })();
    const sim = apply(store.state, { t: 'importPeople', rows: r.rows, source: path.basename(file), deactivateMissing: true }, ctx()).state;
    const before = new Set(store.state.people.map(p => p.id));
    const added = sim.people.filter(p => !before.has(p.id)).length;
    const missing = sim.people.filter(p => before.has(p.id) && !p.active && store.state.people.find(q => q.id === p.id)!.active && !r.rows.some(x => x.asm && x.asm === p.asm)).length;
    const token = crypto.randomUUID();
    pending.clear();   // μία προεπισκόπηση τη φορά: όσες ακυρώθηκαν δεν κρατούν το φύλλο στη μνήμη
    pending.set(token, { rows: r.rows, file, binding: det, stamp: { mtime: book.mtime, size: book.size }, sheet: det ? sheetOf(book.sheets, det.sheet) || null : null });
    return { ok: true, token, file: path.basename(file), total: r.rows.length, active: r.rows.filter(x => x.active !== false).length, added, updated: r.rows.length - added, missing, warnings: r.warnings, essos: r.essos, skipped: r.skipped, declared: r.declared, found: r.found, suspicious: r.suspicious, ...rosterChanges(store.state, r.rows) };
  } catch (e) { return fail(e); }
}
async function pickRoster(): Promise<ImportPreview | { ok: false; error: string } | null> {
  const res = await dialog.showOpenDialog(win!, { title: 'Δυναμολόγιο', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] });
  if (res.canceled || !res.filePaths[0]) return null;
  srcMeta.allow([res.filePaths[0]]);
  const cur = bindingOf('people');
  return rosterPreview(res.filePaths[0], cur && path.resolve(cur.file) === path.resolve(res.filePaths[0]) ? cur : null);
}
// Μετά την εισαγωγή: το αρχείο γίνεται η πηγή του προσωπικού (αν δεν υπάρχει άλλη) και κρατιέται τι γράφει το καθένα
function afterRoster(p: { file: string; binding: SourceBinding | null; stamp: { mtime: number; size: number }; sheet: RawSheet | null }) {
  if (!p.binding || !p.sheet) return;
  const cur = bindingOf('people');
  if (cur && path.resolve(cur.file) !== path.resolve(p.file)) return;
  if (!cur || cur.sheet !== p.binding.sheet || cur.header !== p.binding.header || JSON.stringify(cur.cols) !== JSON.stringify(p.binding.cols)) runCmd({ t: 'setSettings', settings: { sources: { ...(store.state.settings.sources || {}), people: { ...p.binding, write: cur ? cur.write : true } } }, text: 'πηγή προσωπικού ' + path.basename(p.file) + ' › ' + p.binding.sheet });
  srcMeta.set('people', { snap: (p.binding.own ? ownSnap : snapFromSheet)(p.sheet, p.binding, store.state.people), keys: [], mtime: p.stamp.mtime, size: p.stamp.size, hash: tableHash(p.sheet, p.binding), at: stampNow(), pending: false, error: undefined, locked: false, hold: undefined });
  // πόστα και εκτός δύναμης του ίδιου αρχείου διαβάστηκαν μαζί
  const linked = (['posts', 'outside'] as ListKind[]).filter(k => { const x = bindingOf(k); return x && path.resolve(x.file) === path.resolve(p.file); });
  Promise.all(linked.map(k => markSynced(k, bindingOf(k)!))).then(notify, e => console.error('roster linked', e));
  notify();
}

// Διάβασμα ενός είδους από το Excel του (καταστάσεις): νέες εγγραφές και αλλαγές μπαίνουν στην εφαρμογή
// auto: από τον έλεγχο αλλαγών, χωρίς προεπισκόπηση. Περνά μόνο αν είναι απλό: νέες εγγραφές ή αλλαγές, όλα τα άτομα
// γνωστά, τίποτα σβησμένο, διπλό, με άγνωστο είδος ή λάθος ημερομηνία, και τίποτα που άλλαξε και στην εφαρμογή.
async function importStatuses(kind: StatusKind, b: SourceBinding, choices: Record<number, number | null>, keepRemoved = false, keepApp: string[] = [], auto = false): Promise<CmdResult> {
  try {
    const book = await readBook(b.file); const sheet = sheetOf(book.sheets, b.sheet);
    if (!sheet) return fail('Δεν υπάρχει φύλλο «' + b.sheet + '» στο ' + path.basename(b.file));
    const parsed = parseStatuses(kind, sheet, b, store.state.people, today(), store.state.settings.lists);
    const d = diffStatuses(kind, store.state, parsed, b, choices, keysOf(kind, b), baseFor(kind, b), today());
    if (auto && (parsed.unknown.length || parsed.skipped.length || d.unmatched.length || d.dup.length || d.removed.length || d.update.some(u => u.conflict) || d.add.some(a => a.open) || d.update.some(u => u.patch.open) || !(d.add.length + d.update.length))) return fail('όχι απλό');
    saveBinding(kind, b);
    // άλλαξαν και στις δύο πλευρές και ο χρήστης κράτησε της εφαρμογής: δεν περνούν, και γράφονται μετά στο Excel
    const kept = new Set(keepApp);
    const r = runCmd({ t: 'importRecords', adds: d.add, updates: d.update.filter(u => !kept.has(u.id)).map(u => ({ id: u.id, patch: u.patch })), deletes: keepRemoved ? [] : d.removed.map(x => x.id), source: path.basename(b.file), what: KIND[kind].label.toLowerCase() + (auto ? ' (αυτόματα, χωρίς προεπισκόπηση)' : '') });
    if (!r.ok) return r;
    srcMeta.set(kind, { keys: d.keys, base: baseOf(kind, store.state, d.keys), ...syncStamp(b, book), psnap: snapPeople(store.state.people), at: stampNow(), pending: false, error: undefined, locked: false, hold: undefined });
    // ό,τι έχει η εφαρμογή και λείπει από το Excel (ή κράτησε ο χρήστης από την εφαρμογή) γράφεται αμέσως μετά (αν το είδος γράφει μόνο του)
    if (b.write !== false && (d.appOnly.length || d.kept.length || kept.size)) { dirty.add(kind); clearTimeout(autoTimer); autoTimer = setTimeout(runAuto, 1200); }
    notify();
    // αυτόματα (από τον έλεγχο αλλαγών): η απάντηση δεν φτάνει στο UI, οπότε δεν σημειώνουμε τις αλλαγές ως σταλμένες.
    // Τις φέρνει το sync() που κάνει το UI μόλις πάρει την κατάσταση των αρχείων.
    if (auto) return { ok: true, changes: {}, newAudit: [], text: r.text || '' };
    return reply(r.text || 'Δεν βρέθηκε κάτι νέο στο ' + path.basename(b.file) + ' › ' + b.sheet);
  } catch (e) { return fail(e); }
}
// Μετά από ανάγνωση: πότε, τι αποτύπωμα είχε ο πίνακας και τι στοιχεία είχαν τα άτομα (για να περνούν μετά οι αλλαγές τους)
async function markSynced(kind: ListKind, b: SourceBinding, extra: Partial<SourceMeta> = {}) {
  srcMeta.set(kind, { ...(await syncStampNow(b)), psnap: snapPeople(store.state.people), at: stampNow(), pending: false, error: undefined, locked: false, hold: undefined, ...extra });
}
const SHEET_CMDS: Partial<Record<ListKind, Command['t']>> = { posts: 'setPeopleFields', outside: 'setPeopleFields', caps: 'importCaps', duties: 'importDuties', cadres: 'importCadres', cadreAbs: 'importCadreAbs' };
// keys (έλεγχος υπηρεσιών): «μέρα|άτομο» του Excel που είδε πια η εφαρμογή· μόνο αυτά σβήνει μετά η εγγραφή
async function applySheet(kind: ListKind, b: SourceBinding, cmd: Command, keys: string[] = []): Promise<CmdResult> {
  if (SHEET_CMDS[kind] !== cmd.t) return fail('Λάθος είδος εισαγωγής');
  try {
    saveBinding(kind, b);
    const r = runCmd(cmd); if (!r.ok) return r;
    await markSynced(kind, b, kind === 'duties' ? { keys: [...new Set(keys.map(String))] } : isCadreKind(kind) ? await cadreExtra(kind, b) : {});
    dirty.add(kind); clearTimeout(autoTimer); autoTimer = setTimeout(runAuto, 1200);
    notify();
    return reply(r.text || 'Δεν βρέθηκε κάτι νέο στο ' + path.basename(b.file) + ' › ' + b.sheet);
  } catch (e) { return fail(e); }
}
// Στελέχη: μετά την ανάγνωση, ποια είναι στο φύλλο και οι τιμές της εφαρμογής εκείνη τη στιγμή (η επόμενη εγγραφή γράφει μόνο ό,τι άλλαξε μετά)
async function cadreExtra(kind: 'cadres' | 'cadreAbs', b: SourceBinding): Promise<Partial<SourceMeta>> {
  const sh = sheetOf((await readBook(b.file)).sheets, b.sheet);
  return sh ? cadreMeta(kind, sh, b, store.state, today()) : {};
}
// οι εγγραφές που είχε το Excel στην προηγούμενη ανάγνωση/εγγραφή (μόνο αν είναι ο ίδιος πίνακας)
function keysOf(kind: ListKind, b: SourceBinding): string[] {
  return sameTable(bindingOf(kind), b) ? srcMeta.get(kind)?.keys || [] : [];
}
const baseFor = (kind: ListKind, b: SourceBinding): Record<string, string> => (sameTable(bindingOf(kind), b) ? srcMeta.get(kind)?.base || {} : {});
function saveBinding(kind: ListKind, b0: SourceBinding | null) {
  const cur = bindingOf(kind);
  const b = b0 && keepHeads(b0, cur);   // οι επικεφαλίδες των στηλών (heads) μένουν μόνο αν ο πίνακας και οι στήλες δεν άλλαξαν· αλλιώς ξαναμπαίνουν στην επόμενη ανάγνωση
  if (b) srcMeta.allow([b.file]);   // αρχείο που όρισε ή έφτιαξε ο ίδιος ο main
  if (JSON.stringify(cur || null) === JSON.stringify(b)) return;
  const sources = { ...(store.state.settings.sources || {}) };
  if (b) sources[kind] = b; else delete sources[kind];
  runCmd({ t: 'setSettings', settings: { sources }, text: b ? 'Excel για ' + KIND[kind].label.toLowerCase() + ': ' + path.basename(b.file) + ' › ' + b.sheet : 'χωρίς Excel για ' + KIND[kind].label.toLowerCase() });
  // άλλο αρχείο ή άλλος πίνακας: ό,τι ξέραμε για το παλιό δεν ισχύει
  if (!b || !cur || path.resolve(cur.file) !== path.resolve(b.file) || cur.sheet !== b.sheet || cur.header !== b.header) srcMeta.set(kind, null);
}
// Πού φτιάχνεται ένα νέο είδος: ως φύλλο στο Δυναμολόγιο (όπως στο αρχείο της Ίλης), αν έχει οριστεί, υπάρχει και η
// εφαρμογή γράφει εκεί· αλλιώς χωριστό αρχείο στον φάκελο του είδους. Αν το Δυναμολόγιο έχει ήδη πίνακα αυτού του
// είδους, ορίζεται αυτός (found) αντί να φτιαχτεί δεύτερος. Υπάρχον φύλλο ή αρχείο δεν γράφεται ποτέ από πάνω.
async function newPlace(kind: ListKind, own?: string): Promise<{ b: SourceBinding; found?: boolean; inRoster?: boolean } | { error: string }> {
  const host = sheetHost(kind); const ros = host ? bindingOf(host) : undefined;   // φύλλο μέσα στο αρχείο του «οικοδεσπότη»: Δυναμολόγιο ή στελέχη
  if (host && ros && ros.write !== false && /\.xls[xm]$/i.test(ros.file) && fs.existsSync(ros.file)) {
    try {
      const book = await readBook(ros.file);
      const hit = detectTables(notReports(ros.file, book.sheets)).find(h => h.best === kind);
      if (hit) return { b: { file: ros.file, sheet: hit.sheet, header: hit.header, cols: hit.cols, write: true, scope: 'active' }, found: true };
      const names = new Set(book.sheets.map(x => normGreek(x.name)));
      const title = KIND[kind].title.slice(0, 28); let name = title;
      for (let i = 2; names.has(normGreek(name)); i++) name = title + ' ' + i;
      return { b: { ...defaultBinding(kind, ros.file, name), write: true }, inRoster: true };
    } catch { /* δεν διαβάζεται (ανοιχτό, παλιό .xls): χωριστό αρχείο */ }
  }
  // έλεγχος υπηρεσιών: φύλλο του τρέχοντος μήνα, στο ίδιο αρχείο με τους προηγούμενους μήνες αν υπάρχει
  if (kind === 'duties') {
    const ym = today().slice(0, 7); const cur = bindingOf('duties');
    if (cur && /\.xls[xm]$/i.test(cur.file) && fs.existsSync(cur.file)) {
      try {
        const book = await readBook(cur.file);
        const mine = book.sheets.find(x => { const h = bestFor('duties', [x]); return h && bindingMonth(x, { ...cur, header: h.header }, today()) === ym; });
        if (mine) { const h = bestFor('duties', [mine])!; return { b: { ...cur, sheet: mine.name, header: h.header, cols: h.cols, month: ym }, found: true }; }
        const names = new Set(book.sheets.map(x => normGreek(x.name))); let name = dutiesSheet(ym);
        for (let i = 2; names.has(normGreek(name)); i++) name = dutiesSheet(ym) + ' ' + i;
        return { b: dutiesBinding(cur.file, ym, name, store.state.settings), inRoster: true };
      } catch { /* δεν διαβάζεται: νέο αρχείο */ }
    }
  }
  const dir = newDir(kind);
  if (!writableDir(dir)) return { error: 'Δεν γράφεται ο φάκελος ' + dir + '. Διάλεξε άλλο στις Ρυθμίσεις → Φάκελοι αρχείων.' };
  // με γνωστή ΕΣΣΟ (Ρυθμίσεις › ΕΣΣΟ) το όνομά της μπαίνει στο όνομα του αρχείου: «ΔΥΝΑΜΟΛΟΓΙΟ Γ΄ ΕΣΣΟ 2026 4ης ΙΛΗΣ»
  // δικό σου όνομα (προαιρετικό): αντί για το προεπιλεγμένο· το freeName δεν γράφει ποτέ πάνω σε υπάρχον αρχείο
  const name = safeName(own || '') || newStem(store.state.settings, kind, today());
  if (kind === 'duties') return { b: dutiesBinding(freeName(dir, name), today().slice(0, 7), undefined, store.state.settings) };
  return { b: { ...defaultBinding(kind, freeName(dir, name), undefined, isUnit(store.state.settings)), write: true } };
}
// «Νέο αρχείο…» ενός είδους (Αρχεία Excel) και τα Excel της νέας ΕΣΣΟ
type NewOut = { ok: true; file: string; sheet: string; inRoster?: boolean; found?: boolean; sheets?: string[] } | { ok: false; error: string; locked?: boolean };
async function createNew(kind: ListKind, name?: string): Promise<NewOut> {
  if (!KIND[kind] || !canCreate(kind)) return fail('Αυτό το είδος δεν φτιάχνεται ακόμα από την εφαρμογή');
  const prev = bindingOf(kind); const prevMeta = srcMeta.keep(kind);
  const at = await newPlace(kind, name); if ('error' in at) return fail(at.error);
  if (at.found) { saveBinding(kind, at.b); notify(); return { ok: true, file: at.b.file, sheet: at.b.sheet, found: true }; }
  saveBinding(kind, at.b);
  const r = await syncOut(kind, false, true);
  // δεν φτιάχτηκε: η αντιστοίχιση γυρνά όπως ήταν (όχι σε αρχείο που δεν υπάρχει), μαζί με ό,τι ήξερε η εφαρμογή για
  // το παλιό αρχείο (πότε διαβάστηκε, τι είχε): αλλιώς θα έμενε «Νέο» και δεν θα έγραφε μόνη της
  if (!r.ok) { saveBinding(kind, prev || null); prevMeta(); notify(); return r; }
  // νέο Δυναμολόγιο: και τα φύλλα του (ΤΙΜΩΡΗΜΕΝΟΙ, ΑΔΕΙΕΣ, ΠΟΣΤΑ…) για όσα είδη δεν έχουν ακόμα αρχείο
  const sheets: string[] = [];
  if (kind === 'people' || kind === 'cadres') for (const k of NEW_KINDS.filter(x => sheetHost(x) === kind && !bindingOf(x))) {
    const at2 = await newPlace(k); if ('error' in at2 || !at2.inRoster) continue;
    saveBinding(k, at2.b);
    if ((await syncOut(k, false, true)).ok) sheets.push(at2.b.sheet); else saveBinding(k, null);
  }
  notify();
  return { ok: true, file: r.file, sheet: at.b.sheet, inRoster: at.inRoster, ...(sheets.length ? { sheets } : {}) };
}
async function planOut(kind: ListKind): Promise<WritePreview | { ok: false; error: string }> {
  const b0 = await current(kind); if (!b0) return fail('Δεν έχει οριστεί αρχείο');
  let b: SourceBinding = b0;
  try {
    const exists = fs.existsSync(b.file);
    const book = exists ? await readBook(b.file) : null;
    const sheet = (book && sheetOf(book.sheets, b.sheet)) || { name: b.sheet, rows: [] };
    if (!book && !isStatusKind(kind)) return fail('Δεν βρέθηκε το ' + b.file);
    const had = !!book?.sheets.some(x => x.name === b.sheet);
    if (!had && !isStatusKind(kind)) return fail('Δεν υπάρχει φύλλο «' + b.sheet + '» στο ' + path.basename(b.file));
    const tc0 = b.own ? { b, head: [] as ReturnType<typeof timeCols>['head'] } : timeCols(kind, had ? sheet : null, b, store.state, today()); const tc1 = b.own ? { b, head: [] as ReturnType<typeof capExtraCols>['head'] } : capExtraCols(kind, had ? sheet : null, tc0.b, store.state); b = tc1.b;
    const tc = { head: [...tc0.head.map(h => ({ ...h, why: kind === 'people' ? 'για τα στοιχεία των καρτελών (IBAN, ΑΜΚΑ, ΑΦΜ)' : 'για τις ώρες των αδειών' })), ...tc1.head.map(h => ({ ...h, why: 'για όσους δεν κάνουν αυτή την υπηρεσία' }))] };
    const plan = planSourceOwn(kind, had ? sheet : null, b, store.state, srcMeta.get(kind), today(), book ? book.sheets : []);
    const steps = plan.inserts || [], sheet2 = steps.length ? withRows(sheet, steps) : sheet;
    const lines = describeSets(kind, sheet2, b, plan.sets, plan.insert ? new Set(Array.from({ length: plan.insert.n }, (_, i) => plan.insert!.after + 1 + i)) : stepRows(steps));
    for (const d of plan.deletes || []) { const v: Record<string, CellValue> = {}; for (const k in b.cols) v[k] = (sheet2.rows[d] || [])[b.cols[k]]; lines.push({ r: d, who: rowName(v), text: 'η γραμμή σβήνεται (αναιρέθηκε στην εφαρμογή)' }); }
    lines.sort((x, y) => x.r - y.r);
    const tidy = [...tc.head.map(h => 'Νέα στήλη «' + h.v + '» (' + colLetter(h.c) + ') στο τέλος του πίνακα, ' + h.why), ...(had && book ? await tidyPreview(kind, b, store.state.settings.lists) : [])];
    return { ok: true, file: b.file, create: !exists || !had, lines, total: plan.added + plan.changed + plan.cleared, foreign: plan.foreign, notFound: plan.notFound, ambiguous: ambiguousLines(sheet, b, plan.ambiguous), warn: plan.warn, ...(tidy.length ? { tidy } : {}) };
  } catch (e) { return fail(e); }
}
// Έντυπο: φύλλα του template και (ΗΚΑΙ) πού βρέθηκαν οι γραμμές και οι στήλες
async function formInfo(f: FormKind, file?: string): Promise<FormInfo | { ok: false; error: string }> {
  if (f === 'check') return { ok: true, file: '', custom: false, sheets: [], sheet: '' };
  try {
    const b = formBinding(f); const src = file || formTpl(f);
    const book = await readBook(f === 'hkai' ? await xlsxFile(src) : src, 120, 40); const names = book.sheets.map(x => x.name);
    const has = (n?: string) => (n && names.includes(n) ? n : undefined);
    const find = (re: RegExp) => book.sheets.find(x => re.test(normGreek(x.name)) || x.rows.slice(0, 12).some(r => (r || []).some(v => typeof v === 'string' && re.test(normGreek(v)))))?.name;
    const keep = !file || (b.file && path.resolve(b.file) === path.resolve(file));
    const custom = !!file || !!b.file;
    if (f === 'hkai') {
      const scored = book.sheets.map(x => ({ x, d: detectHkai(x, store.state.settings.place) })).sort((a, c) => c.d.found - a.d.found);
      const front = (keep && has(b.sheet)) || scored[0]?.x.name || names[0];
      const back = (keep && has(b.sheet2)) || find(/ΑΠΟΦΑΣΕΙΣ|ΟΡΓΑΝΑ ΥΠΗΡΕΣΙΑΣ|ΦΡΟΥΡΕΣ/) || names.find(n => n !== front) || front;
      const d = detectHkai(book.sheets.find(x => x.name === front)!, store.state.settings.place, [...hkRowsOf(store.state.settings.lists).own], store.state.settings.lists?.hkNames);
      if (keep && b.cells) d.map = { title: b.cells.title || d.map.title, date: b.cells.date || d.map.date, rows: { ...d.map.rows, ...(b.cells.rows || {}) }, cols: { ...d.map.cols, ...(b.cells.cols || {}) } };
      // τι κατάλαβε η μηχανή προσαρμογής (μόνο για δικό σου template): αν χρειάζεται αντιστοίχιση ανοίγει η οθόνη «Πρότυπο μονάδας»
      let adapt: FormInfo['adapt'];
      if (custom) { try { const r = (await modelOfFile(src, store.state, today(), front)).model; adapt = { sure: r.count.sure, suggest: r.count.suggest, unknown: r.count.unknown, needs: r.needs, saved: !!r.profileId }; } catch { /* the old dialog works without it */ } }
      return { ok: true, file: src, custom, sheets: names, sheet: front, sheet2: back, hkai: d, ...(adapt ? { adapt } : {}) };
    }
    if (f === 'outs') return { ok: true, file: src, custom, sheets: names, sheet: (keep && has(b.sheet)) || find(/ΕΞΟΔΟΥΧ/) || names[0], sheet2: (keep && has(b.sheet2)) || find(/ΠΑΡΑΜΕΝ/) || names[1] || names[0] };
    return { ok: true, file: src, custom, sheets: names, sheet: (keep && has(b.sheet)) || find(/ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ|ΦΡΟΥΡΑ/) || names[0] };
  } catch (e) { return fail(e); }
}
// Ο χρήστης ανοίγει μόνο αρχεία και φακέλους που ξέρει η εφαρμογή (πηγές, templates, έντυπα που βγήκαν)
function knownPath(file: string): boolean {
  const f = path.resolve(file);
  const known = [...Object.values(store.state.settings.sources || {}).map(b => b && b.file), ...Object.values(store.state.settings.forms || {}).map(b => b && b.file), ...readOuts().map(o => o.file), ...Object.values(readMeta().repSheets || {}).map(x => x.file), ...Object.values(readMeta().repHist || {}).flat().map(x => x.file)].filter(Boolean).map(x => path.resolve(x as string));
  return known.some(k => k === f || path.dirname(k) === f);
}

// ------------------------------------------------------------------ Εκτύπωση χωρίς Excel (print.ts): προεπισκόπηση και διάλογος εκτυπωτή των Windows
type PrintJob = { file: string; sheets: string[]; tmp: string; book: Book; key: string; base: PrintOpts; opts: PrintOpts };
const printJobs = new Map<number, PrintJob>();   // ανά παράθυρο προεπισκόπησης (webContents)
function savePrintPrefs(key: string, o: PrintOpts | null) {
  const all = { ...(readMeta().printPrefs || {}) };
  if (o) { const { breaks: _b, ...keep } = o; delete all[key]; all[key] = keep; } else delete all[key];
  const keys = Object.keys(all); for (const k of keys.slice(0, Math.max(0, keys.length - 200))) delete all[k];   // τα 200 τελευταία έντυπα
  writeMeta({ printPrefs: all });
}
// fix: έντυπο με «Σταθερό μέγεθος γραμμάτων» (Michael, 4/11): «Όσες χρειάζονται» με τα γράμματα του Excel, πάνω από ό,τι είχε αποθηκευτεί
// Αρχείο που έβγαλε κάποιο έντυπο των Έντυπα (repHist): το παράθυρο εκτύπωσης ξεκινά με «Όσες χρειάζονται»
// (όχι το Δυναμολόγιο ή άλλο Excel όπου γράφτηκε φύλλο εντύπου: εκεί το ιστορικό έχει sheets)
const isRepFile = (file: string) => { const f = path.resolve(file); return Object.values(readMeta().repHist || {}).some(l => (l || []).some(h => h?.file && !h.sheets && path.resolve(h.file) === f)); };
async function printPage(file: string, sheets?: string[], fix?: boolean, rep?: boolean): Promise<Omit<PrintJob, 'file'>> {
  const book = await openBook(await fs.promises.readFile(file));
  const { key, base, opts, want } = await printSetup(book, file, readMeta().printPrefs?.[printKey(file)], sheets, fix, rep); const remember = true;
  const doc = await renderOpen(book, { file: path.basename(file), sheets: want, layout: opts });
  const tmp = path.join(app.getPath('temp'), 'grafeio-print-' + crypto.randomUUID() + '.html');
  await fs.promises.writeFile(tmp, previewHtml(doc, path.basename(file), { opts, remember, duplex: !!readMeta().printDuplex }));
  return { tmp, sheets: doc.sheets.map(x => x.name), book, key, base, opts };
}
// Μία προεπισκόπηση τη φορά («Τύπωσε όλα» στα Έντυπα ημέρας): η επόμενη ανοίγει όταν κλείσει η προηγούμενη
let previewGate: Promise<void> = Promise.resolve();
async function printPreview(file: string, sheets?: string[], fix?: boolean, rep?: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  const prev = previewGate; let free = () => {};
  previewGate = new Promise<void>(r => { free = r; });
  await prev;
  try {
    const p = await printPage(file, sheets, fix, rep);
    const pw = new BrowserWindow({
      parent: win || undefined, modal: !!win, width: 1280, height: 880, minWidth: 820, minHeight: 520, show: false, title: 'Εκτύπωση · ' + path.basename(file), backgroundColor: '#5f6368',
      webPreferences: { preload: path.join(__dirname, '..', 'preload', 'print.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
    });
    pw.setMenu(null);
    const id = pw.webContents.id; printJobs.set(id, { file, ...p });
    pw.once('ready-to-show', () => { if (win && win.isMaximized()) pw.maximize(); pw.show(); });
    pw.on('closed', () => { const j = printJobs.get(id); if (j) fs.rmSync(j.tmp, { force: true }); printJobs.delete(id); free(); });
    try { await pw.loadFile(p.tmp); } catch (e) { pw.destroy(); throw e; }
    return { ok: true };
  } catch (e) { free(); return fail(e); }
}

// ------------------------------------------------------------------ ΕΣΣΟ: αρχείο, νέα ΕΣΣΟ, επαναφορά (Ρυθμίσεις › ΕΣΣΟ, Michael 17/10)
const DOCS = () => path.join(app.getPath('documents'), 'Γραφείο Ίλης');
const archiveRoot = () => path.join(DOCS(), 'Αρχείο ΕΣΣΟ');
// ο φάκελος της νέας ΕΣΣΟ φτιάχνεται δίπλα στον τωρινό αν αυτός είναι φάκελος ΕΣΣΟ («Β΄ ΕΣΣΟ 2026»), αλλιώς στα Έγγραφα
const newRoot = () => { const o = outputDir(); return parseEsso(path.basename(o)) ? path.dirname(o) : DOCS(); };
const essoDirs = new Set<string>();   // φάκελοι που διάλεξε ο χρήστης στους διαλόγους της ΕΣΣΟ
const sameDir = (a: string, b: string) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const okEssoDir = (d: unknown): d is string => typeof d === 'string' && !!d && [archiveRoot(), ...essoDirs].some(x => sameDir(x, d));
const knownArchives = () => (readMeta().essoArchives || []).filter(d => typeof d === 'string');
const msgOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
let essoBusy = false;
// Ό,τι περιμένει να γραφτεί στα Excel γράφεται πριν μπουν στο αρχείο
async function settleAuto() { clearTimeout(autoTimer); while (autoBusy) await new Promise(r => setTimeout(r, 100)); await runAuto(); }
// Τα Excel της τωρινής ΕΣΣΟ: οι πηγές κάθε είδους και τα δικά σου templates εντύπων
function essoFiles(s: AppState): { orig: string; kind?: ListKind; form?: FormKind; label: string }[] {
  const st = s.settings;
  return [...(Object.entries(st.sources || {}) as [ListKind, SourceBinding | undefined][]).filter(([, b]) => b?.file).map(([k, b]) => ({ orig: b!.file, kind: k, label: KIND[k]?.label || k })),
    ...(Object.entries(st.forms || {}) as [FormKind, FormBinding | undefined][]).filter(([, b]) => b?.file).map(([f, b]) => ({ orig: b!.file!, form: f, label: 'Template ' + f }))];
}
const outDirsOf = (s: AppState) => [...new Set([outputDir(), ...Object.values(s.settings.forms || {}).map(b => b?.dir), ...Object.values(s.settings.newDirs || {})].filter((x): x is string => !!x))];
// Η τωρινή ΕΣΣΟ στο αρχείο: φάκελος με βάση, Excel, sources.json και ΕΣΣΟ.json. Ένα γράψιμο αρχείων τη φορά (serial).
function archiveNow(root: string) {
  const s = store.state; const e = currentEsso(s);
  const r = writeArchive({ root, day: today(), db: store.data(), files: essoFiles(s).map(({ orig, kind, form }) => ({ orig, ...(kind ? { kind } : {}), ...(form ? { form } : {}) })), sources: srcMeta.dump(),
    manifest: { app: 'grafeio-ilis', v: 1, name: e ? essoName(e) : 'ΕΣΣΟ', ...(e ? { esso: e } : {}), at: today() + ' ' + nowHM(), version: app.getVersion(), people: s.people.filter(p => p.active).length, outDirs: outDirsOf(s) } });
  writeMeta({ essoArchives: [r.dir, ...knownArchives().filter(d => !sameDir(d, r.dir))].slice(0, 50) });
  return r;
}
function essoInfo(): EssoInfo {
  const s = store.state; const seen = new Set<string>(); const archives: EssoArchiveInfo[] = [];
  const add = (dir: string, m: { name: string; at: string; people: number; files: unknown[] }) => { const k = path.resolve(dir).toLowerCase(); if (seen.has(k)) return; seen.add(k); archives.push({ dir, name: m.name, at: m.at, people: m.people, files: new Set(m.files.map((f: any) => f.copy)).size }); };
  for (const d of knownArchives()) { const r = readArchive(d); if (r.ok) add(d, r.manifest); }
  for (const x of listArchives(archiveRoot())) add(x.dir, x.manifest);
  archives.sort((a, b) => b.at.localeCompare(a.at));
  return { people: s.people.filter(p => p.active).length, files: essoFiles(s).map(f => ({ label: f.label, file: f.orig, exists: fs.existsSync(f.orig) })), outDirs: outDirsOf(s), archiveRoot: archiveRoot(), newRoot: newRoot(), archives };
}
// Αντίγραφο στον φάκελο της νέας ΕΣΣΟ με το ίδιο όνομα (και επέκταση), χωρίς να πατήσει υπάρχον
function copyInto(dir: string, file: string): string {
  const ext = path.extname(file), stem = path.basename(file, ext);
  for (let i = 1; ; i++) { const f = path.join(dir, stem + (i > 1 ? ' (' + i + ')' : '') + ext); if (sameDir(f, file)) return f; if (!fs.existsSync(f)) { fs.mkdirSync(dir, { recursive: true }); copyDurable(file, f); return f; } }
}
// Νέα ΕΣΣΟ: 1. αρχείο της τωρινής (αν δεν γραφτεί, δεν αλλάζει τίποτα), 2. η βάση ξεκινά για τη νέα (freshState) χωρίς το
// ιστορικό της παλιάς, 3. τα Excel της νέας στον φάκελό της: Δυναμολόγιο με τα φύλλα του (νέο, ή αυτό που σου έδωσαν) και
// έλεγχος υπηρεσιών, όλα συνδεδεμένα. Ό,τι δεν φτιάχτηκε στο 3 λέγεται στο τέλος και φτιάχνεται από τα «Αρχεία Excel».
async function startEsso(o: EssoStart): Promise<EssoResult> {
  const e = o?.esso;
  if (!e || !ESSO_SERIES.includes(e.s) || !Number.isInteger(e.y) || e.y < 2000 || e.y > 2100) return fail('Διάλεξε σειρά (Α΄, Β΄, Γ΄ ή Δ΄) και έτος');
  if (!okEssoDir(o.archiveRoot)) return fail('Άγνωστος φάκελος για το αρχείο. Διάλεξέ τον ξανά.');
  if (o.newDir && !okEssoDir(o.newDir)) return fail('Άγνωστος φάκελος για τα νέα Excel. Διάλεξέ τον ξανά.');
  const dir = o.newDir || path.join(newRoot(), essoName(e));
  const ros = o.roster ? pending.get(o.roster) : undefined;
  if (o.roster && !ros) return fail('Η επιλογή του Δυναμολογίου έληξε. Διάλεξέ το ξανά.');
  if (essoBusy) return fail('Γίνεται ήδη αλλαγή ΕΣΣΟ');
  for (const d of [o.archiveRoot, dir]) if (!writableDir(d)) return fail('Δεν γράφεται ο φάκελος ' + d + '. Διάλεξε άλλον (π.χ. στα Έγγραφα ή σε USB).');
  essoBusy = true;
  try {
    await settleAuto();
    const prev = store.state; const old = currentEsso(prev);
    let arch: ReturnType<typeof archiveNow>;
    try { arch = await serial(async () => archiveNow(o.archiveRoot)); }
    catch (err) { return fail('Δεν γράφτηκε το αρχείο της προηγούμενης ΕΣΣΟ, οπότε δεν άλλαξε τίποτα: ' + msgOf(err)); }
    try { store.backup('πριν-νέα-ΕΣΣΟ'); } catch (err) { console.error('backup', err); }   // η βάση είναι ήδη και στο αρχείο
    // τύπος μονάδας και κεφαλίδα από το πρώτο βήμα: ισχύουν ήδη για τα νέα Excel που φτιάχνονται παρακάτω
    const u = o.unit && (o.unit.unitKind === 'ili' || o.unit.unitKind === 'lochos') && Array.isArray(o.unit.unit) && o.unit.unit.length === 3 && o.unit.unit.every(x => typeof x === 'string') && typeof o.unit.unitName === 'string'
      ? { unitKind: o.unit.unitKind, unit: o.unit.unit.map(x => x.trim()) as [string, string, string], unitName: o.unit.unitName.trim() } : undefined;
    try { store.transact(() => { store.commit(freshState(prev, e, today(), dir, u)); }); }
    catch (err) { return fail('Δεν ξεκίνησε η νέα ΕΣΣΟ, η βάση έμεινε όπως ήταν (το αρχείο κρατήθηκε στο ' + arch.dir + '): ' + msgOf(err)); }
    // ό,τι ήξερε η εφαρμογή για τα παλιά Excel και τα έντυπα που βγήκαν δεν ισχύει πια
    clearTimeout(autoTimer); dirty.clear(); formsDirty = false;
    srcMeta.reset(); writeOuts([]); store.clearAudit();
    seenUntil = 0; sessionStart = 0; writeMeta({ seenAudit: 0 });
    srcMeta.allow([dir]);
    store.addAudit({ at: nowHM(), day: today(), text: 'Νέα ΕΣΣΟ: ' + essoName(e) + '. Η προηγούμενη (' + (old ? essoName(old) : 'χωρίς όνομα') + ', ' + arch.manifest.people + ' σε δύναμη) κρατήθηκε στο ' + arch.dir + ' και ξαναφορτώνεται από Ρυθμίσεις › ΕΣΣΟ › Επαναφορά', files: [], source: 'app', undoable: false }, null);
    const warnings = arch.missing.map(f => 'Δεν βρέθηκε (δεν μπήκε στο αρχείο): ' + f);
    const files: string[] = [];
    const made = (k: ListKind, r: NewOut) => { if (r.ok) files.push(r.file); else warnings.push(KIND[k].label + ': ' + r.error); };
    if (ros) {
      // το Δυναμολόγιο της νέας ΕΣΣΟ που σου έδωσαν: αντίγραφο στον φάκελό της, εισαγωγή, και τα φύλλα του για τα υπόλοιπα είδη
      pending.delete(o.roster!);
      try {
        const copy = copyInto(dir, ros.file); srcMeta.allow([copy]);
        const r = runCmd({ t: 'importPeople', rows: ros.rows, source: path.basename(copy), deactivateMissing: true });
        if (!r.ok) warnings.push('Δεν μπήκαν οι στρατιώτες από το ' + path.basename(copy) + ': ' + r.error);
        else { afterRoster({ ...ros, file: copy, binding: ros.binding ? { ...ros.binding, file: copy } : null, stamp: stamp(copy) || ros.stamp }); files.push(copy); }
      } catch (err) { warnings.push('Δεν αντιγράφηκε το Δυναμολόγιο στο ' + dir + ': ' + msgOf(err)); }
      if (bindingOf('people')) for (const k of NEW_KINDS.filter(x => inRoster(x) && !bindingOf(x))) made(k, await createNew(k));
      else made('people', await createNew('people'));
    } else made('people', await createNew('people', typeof o.rosterName === 'string' ? o.rosterName.slice(0, 120) : undefined));
    made('duties', await createNew('duties'));
    notify();
    return { ok: true, archive: arch.dir, dir, files: [...new Set(files)], warnings };
  } finally { essoBusy = false; }
}
// Επαναφορά ΕΣΣΟ από τον φάκελο του αρχείου της: πρώτα η τωρινή μπαίνει κι αυτή στο αρχείο (για να γυρίσεις σε αυτήν), μετά η
// βάση της παλιάς στη θέση της (όπως στην επαναφορά αντιγράφου) και τα Excel της: εκεί που ήταν, αν υπάρχουν ακόμα, αλλιώς
// τα αντίγραφα του αρχείου. Η εφαρμογή δεν γράφει μόνη της στα Excel μέχρι νέα ανάγνωση (HOLD_RESTORE). Επανεκκίνηση.
async function restoreEsso(dir: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!okEssoDir(dir) && !knownArchives().some(d => sameDir(d, dir))) return fail('Άγνωστος φάκελος. Διάλεξέ τον με το «Διάλεξε φάκελο…».');
  const a = readArchive(dir); if (!a.ok) return a;
  const bad = store.validate(a.db); if (bad) return fail('Η βάση του αρχείου δεν είναι καλή: ' + bad);
  if (essoBusy) return fail('Γίνεται ήδη αλλαγή ΕΣΣΟ');
  essoBusy = true;
  try {
    await settleAuto();
    const s0 = store.state; let kept = '';
    if (s0.people.length || Object.keys(s0.settings.sources || {}).length) {
      const root = writableDir(path.dirname(dir)) ? path.dirname(dir) : archiveRoot();
      try { kept = (await serial(async () => archiveNow(root))).dir; }
      catch (err) { return fail('Δεν γράφτηκε αρχείο της τωρινής ΕΣΣΟ, οπότε δεν έγινε η επαναφορά: ' + msgOf(err)); }
    }
    const db = path.join(DATA, 'ilh.db'), tmp = db + '.restore.tmp';
    try { copyDurable(a.db, tmp); const b2 = store.validate(tmp); if (b2) throw new Error(b2); }
    catch (err) { fs.rmSync(tmp, { force: true }); return fail('Δεν έγινε η επαναφορά, η βάση έμεινε όπως ήταν: ' + msgOf(err)); }
    try { store.backup('πριν-επαναφορά-ΕΣΣΟ'); }
    catch (err) { fs.rmSync(tmp, { force: true }); return fail('Δεν έγινε η επαναφορά: δεν κρατήθηκε αντίγραφο της τωρινής βάσης (' + msgOf(err) + '). Η βάση έμεινε όπως ήταν.'); }
    try { store.close(); } catch { /* συνεχίζουμε */ }
    try {
      for (let i = 0; ; i++) {
        try { fs.renameSync(tmp, db); break; }
        catch (err: any) { if (i >= 20 || !['EBUSY', 'EPERM', 'EACCES'].includes(err.code)) throw err; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
      }
    } catch (err) {
      fs.rmSync(tmp, { force: true });
      try { await store.open(); } catch (e2) { dialog.showErrorBox('Γραφείο Λοχία', 'Δεν ξανάνοιξε η βάση: ' + String(e2)); app.exit(1); }
      return fail('Δεν έγινε η επαναφορά, η βάση έμεινε όπως ήταν: ' + msgOf(err));
    }
    await store.open();
    const at = (rel: string) => path.join(dir, ...rel.split('/'));
    const re = (f: string) => restoredPath(f, a.manifest, at, fs.existsSync);
    const st = store.state.settings;
    const sources = Object.fromEntries(Object.entries(st.sources || {}).map(([k, b]) => [k, b && { ...b, file: re(b.file) }]));
    const forms = Object.fromEntries(Object.entries(st.forms || {}).map(([k, b]) => [k, b?.file ? { ...b, file: re(b.file) } : b]));
    store.commit({ ...store.state, settings: { ...st, sources, forms } });
    let sj: any = {}; try { sj = JSON.parse(fs.readFileSync(path.join(dir, SOURCES_FILE), 'utf8')) || {}; } catch { /* χωρίς: όλα ξανά από ανάγνωση */ }
    srcMeta.reset(sj);
    srcMeta.allow([...Object.values(sources).map(b => b?.file || ''), ...Object.values(forms).flatMap(b => [b?.file || '', b?.dir || ''])]);
    holdAll(HOLD_RESTORE); writeOuts([]);
    store.addAudit({ at: nowHM(), day: today(), text: 'Επαναφορά ΕΣΣΟ: ' + a.manifest.name + ' από ' + dir + (kept ? '. Η ΕΣΣΟ που έτρεχε κρατήθηκε στο ' + kept : ''), files: [], source: 'app', undoable: false }, null);
    app.relaunch(); app.exit(0);
    return { ok: true };
  } finally { essoBusy = false; }
}

let ready = 0;
// Χωρίς δίκτυο και χωρίς άδειες (έρευνα §4.3): ό,τι δεν είναι τοπικό αρχείο δεν φορτώνει
function lockdown() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  if (!DEV) ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|devtools|data|blob):/i.test(d.url) }));
  app.on('web-contents-created', (_e, wc) => {
    wc.on('will-attach-webview', ev => ev.preventDefault());
    wc.on('will-navigate', ev => ev.preventDefault());
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
}
// Χαλασμένη βάση: προτείνουμε επαναφορά από το πιο πρόσφατο αντίγραφο που περνά τον έλεγχο
async function recover(reason: string, empty = false): Promise<boolean> {
  const good = listBackups(BACKUPS).find(b => !store.validate(path.join(BACKUPS, b.name)));
  const db = path.join(DATA, 'ilh.db');
  const aside = () => { fs.mkdirSync(BACKUPS, { recursive: true }); fs.renameSync(db, path.join(BACKUPS, 'χαλασμένη_' + Date.now() + '.db')); };
  if (!good) {
    // άδειο αρχείο χωρίς κανένα αντίγραφο: αλλιώς η εφαρμογή δεν θα άνοιγε ποτέ ξανά. Ξεκινά κενή, και από εκεί
    // γίνεται επαναφορά από USB.
    if (!empty) return false;
    const r = await dialog.showMessageBox({ type: 'warning', title: 'Γραφείο Λοχία', noLink: true, buttons: ['Ξεκίνα με κενή βάση', 'Έξοδος'], defaultId: 1, cancelId: 1,
      message: 'Η βάση δεδομένων είναι άδεια και δεν βρέθηκε αντίγραφο ασφαλείας.', detail: 'Λεπτομέρεια: ' + reason + '\n\nΑν έχεις αντίγραφο σε USB, ξεκίνα με κενή βάση και κάνε επαναφορά από εκεί (Ρυθμίσεις → Αντίγραφα ασφαλείας → «Φέρε αντίγραφο από USB…»).\nΤο άδειο αρχείο θα κρατηθεί στον φάκελο backups.' });
    if (r.response !== 0) return false;
    aside(); await store.open();
    store.addAudit({ at: nowHM(), day: today(), text: 'Η βάση ήταν άδεια χωρίς αντίγραφο: ξεκίνησε κενή (' + reason + ')', files: [], source: 'auto', undoable: false }, null);
    return true;
  }
  const r = await dialog.showMessageBox({ type: 'warning', title: 'Γραφείο Λοχία', noLink: true, buttons: ['Επαναφορά', 'Έξοδος'], defaultId: 0, cancelId: 1,
    message: empty ? 'Η βάση δεδομένων είναι άδεια (π.χ. κόπηκε το ρεύμα την ώρα που γραφόταν).' : 'Η βάση δεδομένων φαίνεται χαλασμένη.', detail: 'Λεπτομέρεια: ' + reason + '\n\nΕπαναφορά από το αντίγραφο ' + good.name + ';\nΗ χαλασμένη βάση θα κρατηθεί στον φάκελο backups.' });
  if (r.response !== 0) return false;
  aside();
  copyDurable(path.join(BACKUPS, good.name), db);
  await store.open();
  holdAll(HOLD_RESTORE);
  store.addAudit({ at: nowHM(), day: today(), text: 'Επαναφορά βάσης από αντίγραφο ' + good.name + ' (η προηγούμενη ήταν ' + (empty ? 'άδεια' : 'χαλασμένη') + ')', files: [], source: 'auto', undoable: false }, null);
  return true;
}

// Αυτόματη ενημέρωση: ό,τι χρειάζεται το UI (ο έλεγχος και το κατέβασμα γίνονται στον main, βλ. updater.ts)
let upd: ReturnType<typeof createUpdater> | null = null;
function registerUpdate() {
  const on = <T extends unknown[], R>(ch: string, f: (...a: T) => R, dflt: R) => ipcMain.handle(ch, (_e, ...a: unknown[]) => { try { return f(...(a as T)); } catch (e) { console.error(ch, e); return dflt; } });
  on('upd:info', () => { upd?.confirm(); return upd!.info(); }, null as any);
  on('upd:check', () => upd!.check(true), null as any);
  on('upd:auto', (v: boolean) => upd!.setAuto(v), null as any);
  on('upd:start', () => upd!.start(), undefined);
  on('upd:cancel', () => upd!.cancel(), undefined);
  on('upd:seen', () => upd!.seen(), undefined);
  on('upd:skip', () => upd!.skip(), undefined);
  on('upd:restart', () => upd!.restart(), undefined);
  on('upd:file', () => upd!.fromFile(), { ok: false, error: 'Δεν ξεκίνησε η ενημέρωση' } as any);
  on('upd:rollback', () => upd!.rollback(), { ok: false, error: 'Δεν έγινε η επιστροφή' });
  on('upd:releases', () => upd!.openReleases(), undefined);
}

function createWindow() {
  const icon = path.join(__dirname, '..', 'renderer', 'icon.png');   // λογότυπο στη γραμμή εργασιών (στο dev μπορεί να λείπει)
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 980, minHeight: 600, show: false, title: 'Γραφείο Λοχία', backgroundColor: '#f4f5f0',
    ...(fs.existsSync(icon) ? { icon } : {}),
    webPreferences: { preload: path.join(__dirname, '..', 'preload', 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.once('ready-to-show', () => { win!.maximize(); win!.show(); });
  // καμία πλοήγηση ή νέο παράθυρο προς τα έξω
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (DEV && process.env.VITE_URL) win.loadURL(process.env.VITE_URL);
  else win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.on('closed', () => { win = null; });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(async () => {
    // Αυτόματη ενημέρωση: αν περιμένει αλλαγή του resources\app (ή η νέα έκδοση απέτυχε 2 φορές), γίνεται ΠΡΙΝ ανοίξει παράθυρο
    try { upd = createUpdater({ dataDir: DATA, getWin: () => win, backup: l => store.backup(l), today }); if (upd.startup()) return; } catch (e) { console.error('update', e); }
    Menu.setApplicationMenu(DEV ? Menu.buildFromTemplate([{ role: 'viewMenu' }]) : null);
    lockdown();
    // το νήμα των Excel: ανάγνωση, έντυπα και εγγραφή στο Δυναμολόγιο χωρίς να παγώνει το παράθυρο
    useWorker(path.join(__dirname, 'worker.js'));
    setBookReader(f => off('readBook', [f], () => readBook(f)));
    store = new Store(DATA, path.join(__dirname, 'sql-wasm.wasm'));
    try { await store.open(); }
    catch (e) {
      if (!(e instanceof CorruptDbError) || !(await recover(String(e.message), e.empty))) {
        dialog.showErrorBox('Γραφείο Λοχία', 'Δεν άνοιξε η βάση δεδομένων:\n' + String(e) + '\n\nΦάκελος: ' + DATA); app.quit(); return;
      }
    }
    daily(); setInterval(daily, 10 * 60 * 1000);
    // τα αρχεία που είναι ήδη ορισμένα (από παλιότερη έκδοση) είναι γνωστά
    const st0 = store.state.settings;
    srcMeta.allow([...Object.values(st0.sources || {}).map(x => x?.file || ''), ...Object.values(st0.forms || {}).flatMap(x => [x?.file || '', x?.dir || ''])]);
    sessionStart = store.audit(1)[0]?.id || 0;
    const meta = readMeta();
    seenUntil = typeof meta.seenAudit === 'number' && meta.seenAudit <= sessionStart ? meta.seenAudit : sessionStart;
    writeMeta({ seenAudit: sessionStart });

    ipcMain.handle('boot', (): Boot => ({ ...snapshot(), dataDir: DATA, outputDir: outputDir(), templatesDir: USER_TPL, version: app.getVersion(), templates: templates(), lastUsb: readMeta().lastUsb || null, seenUntil, sessionStart, dataFallback: DATA_AT.fallback }));
    const answer = (r: ReturnType<typeof runCmd>): CmdResult => (r.ok ? reply(r.text) : r);
    // αρχεία και φάκελοι αλλάζουν μόνο από τους διαλόγους του main (src:save, form:save, φάκελοι), όχι με εντολή από το UI
    const MAIN_ONLY = ['sources', 'forms', 'outputDir', 'newDirs'];
    ipcMain.handle('cmd', (_e, cmd: Command) => (cmd?.t === 'setSettings' && Object.keys(cmd.settings || {}).some(k => MAIN_ONLY.includes(k)) ? fail('Αυτή η ρύθμιση αλλάζει μόνο από τα Αρχεία Excel / τους Φακέλους') : answer(runCmd(cmd))));
    ipcMain.handle('sync', () => reply(''));
    // νέα μέρα με την εφαρμογή ανοιχτή: οι εργασίες της μέρας τώρα (όχι σε ως 10 λεπτά) και μόνο ό,τι άλλαξε
    ipcMain.handle('day:check', () => { daily(); return reply(''); });
    ipcMain.handle('undo', (_e, id?: number): CmdResult => {
      const last = store.lastUndoable(); if (!last) return { ok: false, error: 'Δεν υπάρχει κάτι για αναίρεση' };
      // «Αναίρεση» από μήνυμα: μόνο η ενέργεια του μηνύματος, όχι κάποια που έγινε μετά
      if (typeof id === 'number' && last.id !== id) return { ok: false, error: 'Έγινε άλλη ενέργεια μετά από αυτή, οπότε δεν αναιρείται από εδώ. Η τελευταία ήταν: «' + last.text + '». Δες το Ιστορικό.' };
      try {
        const prev = store.state;
        store.transact(() => { store.revert(last.patch); store.markUndone(last.id, false); }, true, () => store.markUndone(last.id, false, false));
        // Αναίρεση ανάγνωσης από Excel: η εφαρμογή γυρίζει πίσω, το Excel όχι. Αν γράφαμε τώρα, θα σβήναμε από το Excel
        // όσα μόλις διαβάστηκαν (ή θα ξαναγράφαμε παλιές τιμές στο Δυναμολόγιο). Τα είδη περιμένουν νέα ανάγνωση.
        const fromExcel = last.source === 'excel' || last.source === 'import';
        if (fromExcel) hold(kindsOf(prev, store.state), HOLD_UNDO);
        scheduleAuto(prev, store.state, !fromExcel);
        store.addAudit({ at: nowHM(), day: today(), text: 'Αναίρεση: ' + last.text + (fromExcel ? ' (το Excel δεν άλλαξε)' : ''), files: [], source: 'app', undoable: false }, null);
        if (fromExcel) notify();
        return reply('Αναιρέθηκε: ' + last.text + (fromExcel ? '. Το Excel δεν άλλαξε.' : ''), true);   // άλλαξε και η παλιά γραμμή (Αναιρέθηκε): όλο το ιστορικό
      } catch (e) { return fail(e); }
    });
    ipcMain.handle('export', (_e, kind: ExportKind, date: ISODate, opts) => exportGuarded(kind, date, opts || {}));
    // sigs: υπογραφές μόνο για αυτή τη φορά (αλλιώς των Ρυθμίσεων)
    ipcMain.handle('export:lists', async (_e, date: ISODate, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('lists', date, store.state, sigs, undefined, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        shell.openPath(out);
        return { ok: true, file: out, warnings: r.warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    ipcMain.handle('export:cadre', async (_e, date: ISODate, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('cadre', date, store.state, sigs, undefined, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        shell.openPath(out);
        return { ok: true, file: out, warnings: r.warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Άδειες και απαλλαγές στελεχών: νέο αρχείο (year, και cid από την καρτέλα στελέχους)
    ipcMain.handle('export:cadreLeave', async (_e, year: number, cid?: string, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('cadreLeave', today(), store.state, sigs, { year: Math.floor(+year) || +today().slice(0, 4), cid }, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        shell.openPath(out);
        return { ok: true, file: out, warnings: r.warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Πρόγραμμα αδειών στελεχών: νέο αρχείο για τον μήνα ym· print: ανοίγει η προεπισκόπηση εκτύπωσης αντί για τον Excel
    ipcMain.handle('export:cadrePlan', async (_e, ym: string, print?: boolean, filter?: string, sigs?: Sig[], headId?: string) => {
      try {
        const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym)) ? String(ym) : today().slice(0, 7);
        const r = await made('cadrePlan', today(), store.state, sigs, { ym: m, filter: typeof filter === 'string' ? filter : 'all' }, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings: string[] = [...r.warnings];
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Ημερολόγιο μήνα στρατιωτών: νέο αρχείο για τον μήνα ym, ένα φύλλο ανά ουλαμό· print: προεπισκόπηση εκτύπωσης
    ipcMain.handle('export:monthCal', async (_e, ym: string, print?: boolean, sigs?: Sig[], headId?: string) => {
      try {
        const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym)) ? String(ym) : today().slice(0, 7);
        const r = await made('monthCal', today(), store.state, sigs, { ym: m }, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings: string[] = [...r.warnings];
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Υπηρεσίες στελεχών: νέο αρχείο για τον μήνα ym, δύο φύλλα (ανά άτομο, ανά ημέρα)· print: προεπισκόπηση εκτύπωσης
    ipcMain.handle('export:cadreDuty', async (_e, ym: string, print?: boolean, sigs?: Sig[], headId?: string) => {
      try {
        const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym)) ? String(ym) : today().slice(0, 7);
        const r = await made('cadreDuty', today(), store.state, sigs, { ym: m }, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings: string[] = [...r.warnings];
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Μητρώο οπλισμού και υλικού: νέο αρχείο με ό,τι φαίνεται στην οθόνη (κατηγορία, φίλτρο, αναζήτηση)· print: προεπισκόπηση εκτύπωσης
    ipcMain.handle('export:assets', async (_e, print?: boolean, view?: { cat?: string; filter?: string; q?: string; kind?: 'weapon' | 'material'; keys?: string[] }, sigs?: Sig[], headId?: string) => {
      try {
        const v = view && typeof view === 'object' ? view : {}; const d = today();
        // kind: μόνο όπλα ή μόνο υλικό (καρτέλες Μητρώο όπλων / Υλικό)· keys: μόνο οι επιλεγμένες γραμμές· χωρίς αυτά, όπως πριν
        const keys = Array.isArray(v.keys) ? new Set(v.keys.map(String)) : null;
        const all = assetView(store.state, { cat: typeof v.cat === 'string' && v.cat ? v.cat : undefined, filter: ASSET_FILTER_IDS.includes(v.filter as AssetFilter) ? v.filter as AssetFilter : 'all', q: typeof v.q === 'string' ? v.q : '', ...(v.kind === 'weapon' || v.kind === 'material' ? { kinds: [v.kind] } : {}) }, d, registry(store.state, { day: d, hm: nowHM() }));
        const rows = keys ? all.filter(r => keys.has(r.key)) : all;
        const r = await made('assets', d, store.state, sigs, { rows }, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings: string[] = [...r.warnings];
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Οχήματα: νέο αρχείο «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ» (φύλλο ανά κατηγορία, ΚΑΥΣΙΜΑ, ΣΥΝΤΗΡΗΣΕΙΣ)· print: προεπισκόπηση εκτύπωσης
    ipcMain.handle('export:vehicles', async (_e, print?: boolean, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('vehicles', today(), store.state, sigs, undefined, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings: string[] = [...r.warnings];
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    ipcMain.handle('export:roster', async (_e, date: ISODate, print?: boolean, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('rosterPrint', date, store.state, sigs, undefined, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings = r.warnings;
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Οπλισμός: ένα Excel, φύλλο ανά φίλτρο· print: προεπισκόπηση εκτύπωσης της κατάστασης οπλισμού
    ipcMain.handle('export:weapons', async (_e, date: ISODate, print?: boolean, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('weapons', date, store.state, sigs, undefined, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings = r.warnings;
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Ημερήσια Διαταγή: Word από το πρότυπο (δικό σου ή το έτοιμο), ή εκτύπωση χωρίς Word στην προεπισκόπηση εκτύπωσης της εφαρμογής
    ipcMain.handle('export:hd', async (_e, req: { date: ISODate; doc: HdDoc; print?: boolean; sigs?: Sig[]; headId?: string }) => {
      try {
        const s = store.state; const g = sigsOf(s, 'hd', req.sigs); const tags = hdTags(s.settings, req.date, cleanHd(req.doc), g.sigs ?? g.def);
        if (req.print) {
          // η ίδια προεπισκόπηση εκτύπωσης με τα Excel (Michael, 4/11): η σελίδα γίνεται ένα Excel και ανοίγει εκεί
          const r = await excel().hdBook(s, req.date, tags, HD_SECTIONS);
          const hdata = await designMade(r.data, s, 'hd', r.marks, req.headId, hdHeadDate(s.settings, req.date));
          const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: hdata }]));
          const p = await printPreview(out);
          return p.ok ? { ok: true, file: out, warnings: [] } : { ok: false, error: 'Δεν άνοιξε η εκτύπωση: ' + p.error };
        }
        const own = s.settings.hdTpl?.file; let buf: Buffer | null = null; const warnings: string[] = [];
        if (own) { try { buf = await fs.promises.readFile(path.join(TPL_DIR, path.basename(own))); } catch { warnings.push('Το δικό σου πρότυπο Word δεν βρέθηκε: βγήκε με το έτοιμο.'); } }
        // επικεφαλίδα που σχεδίασες: στο σημείο {ΚΕΦΑΛΙΔΑ} του προτύπου (το έτοιμο έχει εκεί τη γραμμή «ΜΟΝΑΔΑ»), αλλιώς πρώτο στοιχείο του εγγράφου
        const hd = headFor(s.settings, 'hd', req.headId);
        const data = await makeHdDocx(buf, tags, hd, { dateText: hdHeadDate(s.settings, req.date), font: xlLook(s.settings).font });
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: fileNameOf(s.settings, 'hd', req.date, 'docx'), data }]));
        shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    ipcMain.handle('hd:tpl', async () => {
      const res = await dialog.showOpenDialog(win!, { title: 'Διάλεξε το Word που θα γίνει πρότυπο της Ημερήσιας Διαταγής', filters: [{ name: 'Word', extensions: ['docx'] }], properties: ['openFile'] });
      const src = res.canceled ? null : res.filePaths[0]; if (!src) return null;
      try {
        if (fs.statSync(src).size > TPL_MAX) return fail('Το αρχείο είναι πάνω από 5 MB.');
        const buf = await fs.promises.readFile(src); const bad = await checkTemplate(buf); if (bad) return fail(bad);
        const file = crypto.randomUUID() + '.docx'; await fs.promises.mkdir(TPL_DIR, { recursive: true }); await fs.promises.writeFile(path.join(TPL_DIR, file), buf);
        return { ok: true, file, name: path.basename(src) };
      } catch (e) { return fail(e); }
    });
    // Ημερολόγιο κωλυομένων: Excel με φύλλο ανά ουλαμό από την οθόνη (Δυναμολόγιο › Ημερολόγιο)· print: προεπισκόπηση εκτύπωσης
    ipcMain.handle('export:imer', async (_e, req: ImerReq, print?: boolean, sigs?: Sig[], headId?: string) => {
      try {
        const r = await made('imer', req.to, store.state, sigs, req, headId);
        const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
        const warnings = r.warnings;
        if (print) { const p = await printPreview(out); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else shell.openPath(out);
        return { ok: true, file: out, warnings };
      } catch (e) { return e instanceof LockedError ? { ok: false, error: e.message, locked: true } : fail(e); }
    });
    // Έντυπα: πρότυπα στον φάκελο «Πρότυπα εντύπων», έντυπα που βγαίνουν στον φάκελο των Excel
    ipcMain.handle('rep:upload', async (_e, kind: RepKind) => {
      const res = await dialog.showOpenDialog(win!, { title: 'Διάλεξε το Excel που θα γίνει πρότυπο', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] });
      const src = res.canceled ? null : res.filePaths[0]; if (!src) return null;
      try {
        if (/\.xls$/i.test(src)) return fail('Το ' + path.basename(src) + ' είναι παλιό .xls. Άνοιξέ το στο Excel και αποθήκευσέ το ως .xlsx.');
        const st = fs.statSync(src); if (st.size > TPL_MAX) return fail('Το αρχείο είναι πάνω από 5 MB. Κράτα σε ένα αρχείο μόνο το φύλλο του εντύπου και ξαναδοκίμασε.');
        const buf = await fs.promises.readFile(src);
        const insp = await inspectTemplate(buf, kind);
        const file = crypto.randomUUID() + (/\.xlsm$/i.test(src) ? '.xlsm' : '.xlsx');
        await fs.promises.mkdir(TPL_DIR, { recursive: true }); await fs.promises.writeFile(path.join(TPL_DIR, file), buf);
        return { ok: true, tpl: { id: crypto.randomUUID(), name: path.basename(src).replace(/\.xls[xm]$/i, ''), file, mtime: Math.round(fs.statSync(path.join(TPL_DIR, file)).mtimeMs) }, insp };
      } catch (e) { return fail('Δεν διαβάστηκε το ' + path.basename(src) + ': ' + msgOf(e)); }
    });
    ipcMain.handle('rep:inspect', async (_e, file: string, kind: RepKind, sheet?: string, head?: number) => {
      try { return await inspectTemplate(await tplBuf(file), kind, sheet, head); } catch (e) { return fail(e); }
    });
    ipcMain.handle('rep:build', async (_e, o: BuildOpts, kind: RepKind, file?: string) => {
      try {
        const b = await buildTemplate(o, kind, xlLook(store.state.settings)); const name = file && TPL_NAME.test(file) ? file : crypto.randomUUID() + '.xlsx';
        await fs.promises.mkdir(TPL_DIR, { recursive: true }); const f = path.join(TPL_DIR, name);
        if (isLocked(f)) return fail('Το πρότυπο είναι ανοιχτό στο Excel. Κλείσε το Excel και ξαναπάτα.');
        await fs.promises.writeFile(f, b.data);
        return { ok: true, file: name, mtime: Math.round(fs.statSync(f).mtimeMs), sheet: b.sheet, head: b.head, cols: b.cols, cells: b.cells, ...(b.more ? { more: b.more } : {}), ...(b.vals ? { vals: b.vals } : {}), ...(b.fixed ? { fixed: true } : {}) };
      } catch (e) { return fail(e); }
    });
    // opts.sample (σελίδα δημιουργίας): πόσες γραμμές δείχνει κάθε πίνακας· τότε και πολλές σελίδες. Μόνο εδώ, ποτέ στο rep:run
    ipcMain.handle('rep:preview', async (_e, src: { file?: string; build?: BuildOpts }, r: Report, ids: (number | string)[], date: ISODate, raw: boolean, opts?: { sample?: number }) => {
      try {
        const s = store.state; const sample = typeof opts?.sample === 'number' ? opts.sample : undefined; const pages = sample == null ? 1 : PV_PAGES;
        const saved = readMeta().printPrefs?.[printKey(repFileName(r, date, s.settings))];   // οι ρυθμίσεις εκτύπωσης του εντύπου (το worker δεν έχει meta)
        if (src.build) return await off('previewBuilt', [src.build, r, ids, date, pages, sample, saved], async () => { const o = forBuild(src.build!, r); const b = await buildTemplate(o, r.kind, xlLook(s.settings)); return previewReport(b.data, s, withBuilt(r, b, o), ids, date, pages, sample, saved); }, s);
        const buf = await tplBuf(src.file || '');
        if (raw) return await off('previewTemplate', [buf, r.sheet], () => previewTemplate(buf, r.sheet));
        return await off('previewReport', [buf, r, ids, date, pages, sample, saved], () => previewReport(buf, s, r, ids, date, pages, sample, saved), s);
      } catch (e) { return fail(e); }
    });
    // out 'sheet': φύλλο μέσα στο Δυναμολόγιο ή σε άλλο Excel (force: ο χρήστης είπε να γραφτεί πάνω σε φύλλο που δεν έφτιαξε)·
    // print: πάντα νέο αρχείο στον φάκελο των Excel και προεπισκόπηση εκτύπωσης όλων των φύλλων του
    // opts.quiet: δεν ανοίγει το Excel (Έντυπα ημέρας › «Τύπωσε όλα») · opts.again: «Ξαναβγάλε» από το ιστορικό (δεν μετρά ξανά τους τυχαίους)
    // Θέσεις πάνω στο χαρτί: το έντυπο όπως θα βγει (σήμερα), με 8 γραμμές παραπάνω για να μπορείς να κατεβάσεις κάτι
    ipcMain.handle('layout:preview', async (_e, q: LayoutReq): Promise<LayoutPv | Fail> => {
      try {
        const s = store.state; let out: { data: Buffer; warnings?: string[]; layout?: LayoutSheet[] };
        if ('report' in q) {
          // «Φτιάξ' το εδώ» μέσα στον οδηγό: το πρότυπο από τις επιλογές, χωρίς αρχείο ακόμα (όπως η προεπισκόπηση)
          const bo = q.build ? forBuild(q.build, q.report) : null;
          const b = bo ? await buildTemplate(bo, q.report.kind, xlLook(s.settings)) : null;
          const buf = b ? b.data : await tplBuf(q.file || ''); const rep = b ? withBuilt(q.report, b, bo!) : savedSigs(q.report, q.file || '');
          out = await off('fillReport', [buf, rep, q.ids.slice(0, 120), q.date, { headId: q.headId }], () => fillReport(buf, s, rep, q.ids.slice(0, 120), q.date, { headId: q.headId }), s);
        }
        else {
          const s2 = q.layout ? { ...s, settings: { ...s.settings, layout: { ...s.settings.layout, [q.form]: q.layout } } } : s;
          const f = q.form;
          out = f === 'hkai' || f === 'froura' || f === 'outs' || f === 'check' ? await produce(f, q.date, s2, q.sigs, q.headId)
            : await made((f === 'roster' ? 'rosterPreview' : f) as MadeKind, q.date, s2, q.sigs, previewArg(f as MadeKind, q.date, s2), q.headId);
        }
        // φύλλα με την ίδια μορφή (ίδιο key, π.χ. ένα ανά φίλτρο): δείχνεται μόνο το πρώτο
        const ls = (out.layout || []).filter((l, i, a) => a.findIndex(x => x.key === l.key) === i); const wb = await Workbook.open(out.data);
        for (const l of ls) { const r = wb.printLastRow(l.sheet); if (r) wb.printDownTo(l.sheet, r + 8); }
        const doc = await renderBook(await wb.save(), { file: 'προεπισκόπηση.xlsx', sheets: ls.map(l => l.sheet), refs: true, maxPages: 2 });
        return { css: doc.css, warnings: out.warnings || [], sheets: ls.map(l => { const sh = doc.sheets.find(x => x.name === l.sheet); return { ...l, html: sh?.html || '', pages: sh?.pages || 0 }; }) };
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : String(e) }; }
    });
    // Προεπισκόπηση εντύπου: το ίδιο αρχείο με την εξαγωγή (produce), χωρίς να γράφεται τίποτα. Μνήμη ανά κατάσταση της εφαρμογής:
    // όσο δεν αλλάζει τίποτα (ούτε το template στον δίσκο) ανοίγει αμέσως, και δύο ίδιες αιτήσεις μαζί μοιράζονται το ίδιο αποτέλεσμα
    const pvCache = new Map<string, Promise<FormPv>>(); let pvState: unknown = null;
    ipcMain.handle('form:preview', async (_e, q: FormPvReq): Promise<FormPv | Fail> => {
      try {
        const s = store.state; if (pvState !== s) { pvCache.clear(); pvState = s; }
        let stamp = ''; if (q.kind !== 'check') { const st = fs.statSync(formTpl(formOf(q.kind, s) as Exclude<FormKind, 'check'>)); stamp = st.mtimeMs + ':' + st.size; }
        const key = JSON.stringify([q.kind, q.date, q.sheet || '', q.sigs || null, q.headId || '', stamp, JSON.stringify(readMeta().printPrefs || {})]);
        let p = pvCache.get(key);
        if (p) return { ...(await p), ms: 0 };
        if (pvCache.size >= 8) pvCache.delete(pvCache.keys().next().value as string);
        p = produce(q.kind, q.date, s, q.sigs, q.headId).then(out => previewOf(out, readMeta().printPrefs?.[printKey(out.name)], q.sheet)); pvCache.set(key, p);
        try { return await p; } catch (e) { pvCache.delete(key); throw e; }
      } catch (e) { const tplStop = tplStopOf(q.kind, store.state, e); return { ok: false, error: e instanceof Error ? e.message : String(e), ...(tplStop ? { tplStop } : {}) }; }
    });
    ipcMain.handle('rep:run', async (_e, r: Report, file: string, ids: (number | string)[], date: ISODate, print: boolean, force?: boolean, opts?: { quiet?: boolean; again?: boolean; headId?: string }): Promise<RepOut> => {
      try {
        const s = store.state; const t0 = Date.now(); let res: RepOut;
        if (r.out === 'sheet' && !print) {
          res = await serial(() => writeRepSheet(r, file, ids, date, !!force));
          if (res.ok) { logWrite('Έντυπο ' + r.name + ' (φύλλο)', t0); notify(); }
        } else {
          const buf = await tplBuf(file); const rs = savedSigs(r, file);
          const out = await off('fillReport', [buf, rs, ids, date, { headId: opts?.headId }], () => fillReport(buf, s, rs, ids, date, { headId: opts?.headId }), s);
          const ext = /\.xlsm$/i.test(file) ? '.xlsm' : '.xlsx';
          const [f] = await serial(() => writeAll([{ dir: outputDir(), name: out.name.replace(/\.xlsx$/, ext), data: out.data }]));
          logWrite('Έντυπο ' + r.name, t0);
          const warnings = [...(out.warnings || [])];
          if (print) { const p = await printPreview(f, out.sheets, !!r.fixsz, true); if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error); } else if (!opts?.quiet) shell.openPath(f);
          res = { ok: true, file: f, warnings, sheets: out.sheets };
        }
        if (!res.ok) return res;
        if (r.pick.mode === 'random' && !opts?.again) countTimes(r.id, ids);
        const at = today() + ' ' + nowHM(); const m = readMeta();
        const h: RepHist = { at, date, ids: ids.slice(0, 2000), n: ids.length, file: res.file, ...(res.sheets && r.out === 'sheet' && !print ? { sheets: res.sheets } : {}) };
        writeMeta({ repLast: { ...(m.repLast || {}), [r.id]: at }, repHist: { ...(m.repHist || {}), [r.id]: [h, ...(m.repHist?.[r.id] || [])].slice(0, HIST_MAX) } });
        return res;
      } catch (e) {
        if (e instanceof LockedError) return { ok: false, error: e.message, locked: true };
        if (e instanceof ChangedError) return { ok: false, error: 'Το ' + path.basename(e.file || '') + ' άλλαξε την ώρα που γραφόταν. Πάτα ξανά.' };
        if (e instanceof TemplateError) return { ok: false, error: e.message };
        return fail(e);
      }
    });
    ipcMain.handle('rep:times', (_e, id: string) => repTimes(id));
    ipcMain.handle('rep:hist', (_e, id: string) => (readMeta().repHist?.[id] || []).map(h => ({ ...h, exists: fs.existsSync(h.file) })));
    // «Φύλλο σε άλλο Excel…»: το αρχείο που θα πάρει το φύλλο
    ipcMain.handle('rep:pickFile', async () => {
      const res = await dialog.showOpenDialog(win!, { title: 'Σε ποιο Excel θα γράφεται το φύλλο', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] });
      return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
    });
    ipcMain.handle('rep:openTpl', async (_e, file: string) => { if (TPL_NAME.test(file) && fs.existsSync(path.join(TPL_DIR, file))) await shell.openPath(path.join(TPL_DIR, file)); });
    ipcMain.handle('rep:files', (_e, files: string[]) => Object.fromEntries((Array.isArray(files) ? files : []).filter(f => TPL_NAME.test(f)).map(f => { try { return [f, { exists: true, mtime: Math.round(fs.statSync(path.join(TPL_DIR, f)).mtimeMs) }]; } catch { return [f, { exists: false, mtime: 0 }]; } })));
    ipcMain.handle('rep:last', () => readMeta().repLast || {});
    ipcMain.handle('roster:pick', () => pickRoster());
    ipcMain.handle('roster:apply', (_e, token: string, deactivateMissing: boolean) => {
      const p = pending.get(token); if (!p) return fail('Η εισαγωγή έληξε, διάλεξε ξανά το αρχείο');
      pending.delete(token);
      try { store.backup('πριν-εισαγωγή'); } catch (e) { return fail('Δεν πάρθηκε αντίγραφο ασφαλείας πριν την εισαγωγή: ' + String(e)); }
      const r = runCmd({ t: 'importPeople', rows: p.rows, source: path.basename(p.file), deactivateMissing });
      if (r.ok) afterRoster(p);
      return answer(r);
    });
    // Αρχεία Excel
    const pickXlsx = async (title: string) => { const res = await dialog.showOpenDialog(win!, { title, filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm', 'xls'] }], properties: ['openFile'] }); const file = res.canceled ? null : res.filePaths[0] || null; if (file) srcMeta.allow([file]); return file; };
    ipcMain.handle('src:pick', async (_e, kind: ListKind | null) => {
      const file = await pickXlsx(kind ? 'Excel για ' + KIND[kind].label : 'Εισαγωγή Excel'); if (!file) return null;
      try { return await bookOf(file); } catch (e) { return fail(e instanceof OldFormatError ? e.message : e); }
    });
    // Αρχείο οπλισμού άλλης μονάδας: μόνο ανάγνωση, με τους τύπους (fx) κάθε φύλλου και μετατροπή του .xls σε αντίγραφο
    ipcMain.handle('wpn:pick', async () => {
      const file = await pickXlsx('Αρχείο οπλισμού της μονάδας'); if (!file) return null;
      try { const r = await readBook(file, 2000, MAX_COLS, DEFAULT_CONVERTERS); return { ok: true, file, name: path.basename(file), mtime: r.mtime, size: r.size, sheets: r.sheets.map(x => ({ name: x.name, rows: x.rows.slice(0, 1000), fx: x.fx })), hits: [] }; } catch (e) { return fail(e instanceof OldFormatError ? e.message : e); }
    });
    ipcMain.handle('src:read', async (_e, kind: ListKind) => { try { const b = await current(kind); if (!b) return fail('Δεν έχει οριστεί αρχείο'); return { ...(await bookOf(b.file)), binding: b }; } catch (e) { return fail(e); } });
    ipcMain.handle('src:save', async (_e, kind: ListKind, b: SourceBinding | null) => {
      if (b && (typeof b.file !== 'string' || !srcMeta.allowed(b.file))) return fail('Άγνωστο αρχείο: διάλεξέ το με το «Διάλεξε Excel…»');
      try {
        saveBinding(kind, b);
        // προσωπικό: αφετηρία για τις διορθώσεις είναι ό,τι γράφει τώρα το Excel
        // αν η εφαρμογή έχει ήδη τα ίδια με το Excel γράφει μόνη της από εδώ και πέρα· αλλιώς πρώτα «Ενημέρωση Excel» με προεπισκόπηση
        if (b && kind === 'people' && !srcMeta.get('people')) {
          const book = await readBook(b.file); const sh = sheetOf(book.sheets, b.sheet);
          if (sh) { const snap = (b.own ? ownSnap : snapFromSheet)(sh, b, store.state.people); srcMeta.set('people', { snap, keys: [], ...syncStamp(b, book), at: (b.own ? planSourceOwn('people', sh, b, store.state, { snap }, today(), book.sheets) : planPeopleWrite(sh, b, store.state, snap)).sets.length ? '' : stampNow() }); }
        }
        notify(); return reply('');
      } catch (e) { return fail(e); }
    });
    const known = (b: SourceBinding | null | undefined) => !!b && typeof b.file === 'string' && srcMeta.allowed(b.file);
    ipcMain.handle('src:import', (_e, kind: StatusKind, b: SourceBinding, choices: Record<number, number | null>, keepRemoved: boolean, keepApp: string[]) => !known(b) ? fail('Άγνωστο αρχείο') : importStatuses(kind, b, choices || {}, !!keepRemoved, Array.isArray(keepApp) ? keepApp : []));
    ipcMain.handle('src:apply', (_e, kind: ListKind, b: SourceBinding, cmd: Command, keys?: string[]) => !known(b) ? fail('Άγνωστο αρχείο') : applySheet(kind, b, cmd, Array.isArray(keys) ? keys : []));
    ipcMain.handle('src:keys', (_e, kind: ListKind) => ({ keys: srcMeta.get(kind)?.keys || [], base: srcMeta.get(kind)?.base || {} }));
    ipcMain.handle('src:people', async (_e, b: SourceBinding) => { if (!b || typeof b.file !== 'string' || !srcMeta.allowed(b.file)) return fail('Άγνωστο αρχείο'); const nb = (await current('people', b))!; return rosterPreview(nb.file, nb); });
    ipcMain.handle('src:plan', (_e, kind: ListKind) => planOut(kind));
    ipcMain.handle('src:write', async (_e, kind: ListKind) => { const r = await syncOut(kind, false); notify(); return r.ok ? { ok: true, text: r.text, file: r.file } : r; });
    ipcMain.handle('src:new', (_e, kind: ListKind, name?: string) => createNew(kind, typeof name === 'string' ? name.slice(0, 120) : undefined));
    ipcMain.handle('src:status', async () => { retryPending(); return statusAll(); });
    ipcMain.handle('form:pick', async (_e, f: FormKind) => { const file = await pickXlsx('Template για ' + f); if (!file) return null; return formInfo(f, file); });
    ipcMain.handle('form:info', (_e, f: FormKind) => formInfo(f));
    ipcMain.handle('form:save', (_e, f: FormKind, b: FormBinding | null) => {
      const cur = formBinding(f);
      if (b?.file && b.file !== cur.file && !srcMeta.allowed(b.file)) return fail('Άγνωστο αρχείο: διάλεξέ το με το «Template…»');
      if (b?.dir && b.dir !== cur.dir && !srcMeta.allowed(b.dir)) return fail('Άγνωστος φάκελος: διάλεξέ τον με το «Φάκελος…»');
      const forms = { ...(store.state.settings.forms || {}) };
      if (b && Object.values(b).some(v => v !== undefined && v !== '')) forms[f] = b; else delete forms[f];
      const r = runCmd({ t: 'setSettings', settings: { forms }, text: 'έντυπο ' + f + (b?.file ? ': ' + path.basename(b.file) : b?.dir ? ': φάκελος ' + b.dir : ': προεπιλογή') });
      return r.ok ? reply(r.text, false) : r;
    });
    // Πρότυπο μονάδας: μόνο το template που έχει οριστεί για το έντυπο, ή αρχείο που διάλεξε ο χρήστης με το «Template…»
    const tplFile = (f: FormKind, file?: string): string => {
      if (f !== 'hkai') throw new Error('Η αντιστοίχιση αφορά την ΗΚΑΙ / ΗΚΑΛ');
      if (file && file !== formBinding(f).file && !srcMeta.allowed(file)) throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Template…»');
      return file || formTpl(f);
    };
    const asReq = (r: TplReq): TplReq => ({ choices: { cols: r?.choices?.cols || {}, rows: r?.choices?.rows || {}, words: r?.choices?.words || {} }, creates: Array.isArray(r?.creates) ? r.creates : [], ...(typeof r?.sheet === 'string' ? { sheet: r.sheet } : {}), ...(typeof r?.name === 'string' ? { name: r.name.slice(0, 80) } : {}) });
    // βαριά δουλειά (ανάγνωση, δοκιμαστική συμπλήρωση) στο νήμα των Excel: το παράθυρο δεν παγώνει σε αργό υπολογιστή· το .xls μετατρέπεται εδώ (ουρά, cache)
    ipcMain.handle('tpl:model', async (_e, f: FormKind, file?: string, sheet?: string) => { try { const x = await xlsxFile(tplFile(f, file)); const st = store.state, d = today(); return await off('tplModel', [x, d, sheet], async () => (await modelOfFile(x, st, d, sheet)).model, st); } catch (e) { return fail(e); } });
    ipcMain.handle('tpl:try', async (_e, f: FormKind, req: TplReq) => { try { const x = await xlsxFile(tplFile(f, req?.file)); const st = store.state, d = today(), r = asReq(req); return await off('tplTry', [x, d, r], async () => { const m = await modelOfFile(x, st, d, r.sheet); return tryFill(m.sheets, m.buf, st, d, r); }, st); } catch (e) { return fail(e); } });
    ipcMain.handle('tpl:save', async (_e, f: FormKind, req: TplReq) => {
      try {
        const m = await modelOfFile(tplFile(f, req?.file), store.state, today(), req?.sheet); const r = asReq(req);
        const file = req?.file || formBinding(f).file; const { profile, create } = profileFor(m.sheets, store.state, { ...r, name: r.name ?? (m.model.profileName || (file ? path.basename(file).replace(/\.[^.]+$/, '') : undefined)) });
        const c = runCmd({ t: 'adaptTpl', profile, create, text: (profile.name ? '«' + profile.name + '»' : 'αντιστοίχιση') });
        return c.ok ? reply(c.text, false) : c;
      } catch (e) { return fail(e); }
    });
    // Λίστες της μονάδας (3β): ΦΡΟΥΡΑ σε λίστα, Εξοδούχοι/Αδειούχοι, θαλαμιζόμενοι: μόνο όταν το έντυπο έχει δικό του template
    const listFile = (f: FormKind, file?: string): string => {
      if (f !== 'froura' && f !== 'frouraSpen' && f !== 'outs') throw new Error('Η αντιστοίχιση λίστας αφορά τα έντυπα ΦΡΟΥΡΑ και Εξοδούχοι');
      const own = formBinding(f).file;
      if (file && file !== own && !srcMeta.allowed(file)) throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Template…»');
      const x = file || own; if (!x) throw new Error('Το έντυπο δεν έχει δικό σου template: διάλεξε πρώτα «Template…»');
      return x;
    };
    const asListReq = (r: ListReq): ListReq => ({
      posts: Object.fromEntries(Object.entries(r?.posts || {}).filter(([k, v]) => typeof k === 'string' && typeof v === 'string')) as Record<string, string>,
      creates: Array.isArray(r?.creates) ? r.creates.filter(x => typeof x?.name === 'string').map(x => ({ name: x.name.slice(0, 60) })) : [],
      cols: Object.fromEntries(Object.entries(r?.cols || {}).filter(([, v]) => typeof v === 'number')) as Record<string, number>,
      rooms: Array.isArray(r?.rooms) ? r.rooms.filter(x => typeof x?.sheet === 'string').map(x => ({ sheet: x.sheet, who: String(x.who || ''), on: !!x.on })) : [],
      show: Object.fromEntries(Object.entries(r?.show || {}).filter(([, v]) => v === 'keep' || v === 'remove')) as Record<string, 'keep' | 'remove'>,
      add: Array.isArray(r?.add) ? r.add.filter(a => typeof a?.value === 'string' && typeof a?.after === 'string' && typeof a?.like === 'string').map(a => ({ value: a.value, after: a.after, like: a.like })) : [],
      ...(r?.name === 'short' ? { name: 'short' as const } : {}),
      ...(r?.fit === true ? { fit: true as const } : {}),
      ...(r?.heads && typeof r.heads === 'object' ? { heads: Object.fromEntries(Object.entries(r.heads).filter(([, v]) => typeof v === 'string')) as Record<string, string> } : {}),
      ...(typeof r?.sheet === 'string' ? { sheet: r.sheet } : {})
    });
    // στο νήμα των Excel (offload.ts), όπως το tpl:model: ένα μεγάλο αρχείο δεν παγώνει το παράθυρο (έλεγχος 25/11)
    ipcMain.handle('list:model', async (_e, f: FormKind, file?: string, sheet?: string) => { try { const x = listFile(f, file), st = store.state, form = f === 'outs' ? 'outs' as const : 'froura' as const; return await off('listModel', [x, form, sheet], async () => (await listModelOf(x, st, form, sheet)).model, st); } catch (e) { return fail(e); } });
    ipcMain.handle('list:try', async (_e, f: FormKind, req: ListReq) => { try { const r = asListReq(req); const x = listFile(f, req?.file), st = store.state, d = today(), form = f === 'outs' ? 'outs' as const : 'froura' as const; return await off('listTry', [x, form, d, r], async () => { const m = await listModelOf(x, st, form, r.sheet); return listTry(m.sheets, m.buf, st, d, form, m.model.sheet, r); }, st); } catch (e) { return fail(e); } });
    // «Χάρτης…» (Υπηρεσίες: shared/cellMapEdit.ts· ΗΚΑΙ: shared/cellMapHk.ts): η εικόνα του φύλλου με τις προτάσεις, η δοκιμή με μια μέρα και η αποθήκευση του χάρτη (εντολή setCellMap)
    const mapFile = (f: FormKind, file?: string): string => {
      if (f !== 'froura' && f !== 'frouraSpen' && f !== 'hkai' && f !== 'outs') throw new Error('Ο χάρτης προτύπου αφορά τα έντυπα υπηρεσιών, την ΗΚΑΙ / ΗΚΑΛ και τους Εξοδούχους');
      const own = formBinding(f).file;
      if (file && file !== own && !srcMeta.allowed(file)) throw new Error('Άγνωστο αρχείο: διάλεξέ το με το «Template…»');
      const x = file || own; if (!x) throw new Error('Το έντυπο δεν έχει δικό σου template: διάλεξε πρώτα «Template…»');
      if (/\.xls$/i.test(x)) throw new Error('Το ' + path.basename(x) + ' είναι παλιό .xls. Άνοιξέ το στο Excel, αποθήκευσέ το ως .xlsx και διάλεξέ το ξανά με το «Template…».');
      return x;
    };
    // η φάση του χάρτη: τα έντυπα υπηρεσιών που βγαίνουν με αυτό το έντυπο (ΣΒΕΝ ή ΣΠΕΝ και τα δικά σου με την ίδια βάση)· πρώτα το ενεργό
    const mapPhases = (f: FormKind) => { const st = store.state.settings; const b = f === 'frouraSpen' ? 'spen' : 'sven'; return phaseList(st).filter(x => x.base === b).map(x => ({ id: x.id, name: phaseName(st, x.id) })); };
    const mapPhase = (f: FormKind, want?: string): Phase => { const l = mapPhases(f); const cur = store.state.settings.phase || 'sven'; const p = l.find(x => x.id === want) || l.find(x => x.id === cur) || l[0]; if (!p) throw new Error('Δεν υπάρχει έντυπο υπηρεσιών για αυτό το template'); return p.id; };
    // η ΗΚΑΙ δεν έχει φάση· κρατά τις επικεφαλίδες που απάντησε ο χρήστης (heads) και τις νέες γραμμές και στήλες της («Πρόσθεσε στο έντυπο…», ops)
    const asMapReq = (f: FormKind, r: MapTryReq | MapSaveReq) => {
      const at = { sheet: String(r?.sheet || ''), slots: Array.isArray(r?.slots) ? r.slots : [], skip: Array.isArray(r?.skip) ? r.skip.filter(k => typeof k === 'string') : [] };
      const ops = Array.isArray(r?.ops) ? r.ops : []; const grow = Array.isArray(r?.grow) ? r.grow : [];   // grow: λίστες ονομάτων που παίρνουν νέες γραμμές (βήμα 5)
      if (f === 'outs') return { ...at, kind: 'outs' as const, phase: store.state.settings.phase || 'sven', ops, grow };   // οι Εξοδούχοι δεν έχουν φάση
      return f === 'hkai' ? { ...at, kind: 'hkai' as const, phase: store.state.settings.phase || 'sven', heads: Array.isArray(r?.heads) ? r.heads : [], ops, grow } : { ...at, kind: 'services' as const, phase: mapPhase(f, r?.phase), ops, grow };
    };
    const sheetPic = (file: string, data: Buffer, sheet: string) => previewOf({ name: path.basename(file), data }, undefined, sheet);
    // «Το αρχείο άλλαξε»: η εικόνα του εντύπου όπως έβγαινε πριν από την αλλαγή (το αντίγραφο που κρατά η εφαρμογή)
    const picWas = async (file: string, m: { old?: Buffer; oldSheet?: string }) => (m.old && m.oldSheet ? { pvWas: await sheetPic(file, m.old, m.oldSheet) } : {});
    ipcMain.handle('map:model', async (_e, f: FormKind, o?: { file?: string; sheet?: string; phase?: string; ops?: RowOp[]; moveTo?: boolean; side?: boolean }): Promise<MapScreen | Fail> => {
      try {
        const x = mapFile(f, o?.file), st = store.state; const to = o?.moveTo === true; const ops = Array.isArray(o?.ops) ? o.ops : undefined;
        // side: ένα άλλο φύλλο του ίδιου αρχείου, όπως είναι (βήμα 5)
        if (o?.side === true) { const kind = f === 'hkai' ? 'hkai' as const : f === 'outs' ? 'outs' as const : 'services' as const; const ph = kind === 'services' ? mapPhase(f, o.phase) : st.settings.phase || 'sven'; const sheet = String(o.sheet || '');
          const m = await off('sideModel', [x, ph, sheet, kind], () => sideModelOf(x, st, ph, sheet, kind), st); return { ...m.model, phases: [], pv: await sheetPic(x, m.buf, m.model.sheet) }; }
        if (f === 'hkai') { const m = await off('hkModel', [x, o?.sheet, TPL_DIR, to, ops], () => hkModelOf(x, st, o?.sheet, TPL_DIR, to, ops), st); return { ...m.model, phases: [], pv: await sheetPic(x, m.buf, m.model.sheet), ...(await picWas(x, m)) }; }
        const kind = f === 'outs' ? 'outs' as const : 'services' as const; const ph = kind === 'outs' ? st.settings.phase || 'sven' : mapPhase(f, o?.phase);
        const m = await off('mapModel', [x, ph, o?.sheet, ops, TPL_DIR, to, kind], () => mapModelOf(x, st, ph, o?.sheet, ops, TPL_DIR, to, kind), st);
        return { ...m.model, phases: kind === 'outs' ? [] : mapPhases(f), pv: await sheetPic(x, m.buf, m.model.sheet), ...(await picWas(x, m)) };
      } catch (e) { return fail(e); }
    });
    ipcMain.handle('map:try', async (_e, f: FormKind, req: MapTryReq): Promise<MapTried | Fail> => {
      try {
        const x = mapFile(f, req?.file), st = store.state; const r: MapTryReq = { ...asMapReq(f, req), date: typeof req?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.date) ? req.date : today() };
        const out = await off('mapTry', [x, r], async () => mapTry(await xlsxBuffer(x), st, r), st);
        return { ok: true, written: out.written, refused: out.refused, warnings: out.warnings, pv: await sheetPic(x, out.data, typeof req?.view === 'string' && req.view ? req.view : r.sheet) };
      } catch (e) { return fail(e); }
    });
    ipcMain.handle('map:save', async (_e, f: FormKind, req: MapSaveReq) => {
      try {
        const x = mapFile(f, req?.file); const r = asMapReq(f, req); const data = await xlsxBuffer(x); const hash = tplHash(data); const ph = r.kind === 'services' ? r.phase : undefined;
        const old = cellMapFor(store.state.settings, r.kind, hash, ph);
        const map = draftMap({ ...r, done: req?.done === true }, hash, { id: old?.id || crypto.randomUUID(), name: mapName(x), done: req?.done === true });
        // έτοιμος χάρτης: η εφαρμογή κρατά το αρχείο όπως είναι τώρα (cellMapKeep.ts) και οι χάρτες των προηγούμενων μορφών του ίδιου εντύπου φεύγουν στην ίδια εντολή (μία αναίρεση)
        let drop: string[] = [];
        if (map.done) { try { await keepCopy(TPL_DIR, hash, data); } catch { /* χωρίς αντίγραφο ο χάρτης γεμίζει όπως πάντα */ } drop = priorMaps(store.state.settings, r.kind, map.name, hash, ph).map(m => m.id); }
        const c = runCmd({ t: 'setCellMap', map, ...(drop.length ? { drop } : {}), text: '«' + map.name + '» · ' + map.slots.length + ' κελιά' + (map.done ? '' : ' (δεν είναι έτοιμο)') });
        return c.ok ? reply(c.text, false) : c;
      } catch (e) { return fail(e); }
    });
    // «Αποθήκευση αντιγράφου ως…»: το έντυπο της μονάδας με τις αλλαγές γραμμών και στηλών του πρόχειρου, σε νέο αρχείο που διαλέγει ο χρήστης (ποτέ πάνω στο δικό της)
    ipcMain.handle('map:copy', async (_e, f: FormKind, o?: { file?: string; sheet?: string; ops?: RowOp[] }) => {
      try {
        const file = mapFile(f, o?.file); const data = await mapCopy(file, String(o?.sheet || ''), o?.ops);
        const name = path.basename(file).replace(/\.[^.]+$/, '');
        const pick = await dialog.showSaveDialog(win!, { title: 'Αποθήκευση αντιγράφου με τις αλλαγές', defaultPath: path.join(path.dirname(file), name + ' (με αλλαγές).xlsx'), filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
        if (pick.canceled || !pick.filePath) return null;
        if (path.resolve(pick.filePath) === path.resolve(file)) return fail('Διάλεξε άλλο όνομα: το αρχικό αρχείο δεν αλλάζει ποτέ');
        await fs.promises.writeFile(pick.filePath, data); srcMeta.allow([pick.filePath]);
        return { ok: true as const, file: pick.filePath };
      } catch (e) { return fail(e); }
    });
    ipcMain.handle('tpl:restore', async (_e, f: FormKind, req: TplReq) => {
      try {
        const file = tplFile(f, req?.file); const m = await modelOfFile(file, store.state, today(), req?.sheet);
        const out = await restoreCopy(m.sheets, m.buf, store.state, asReq(req));
        if (!out.applied) return fail('Δεν βρέθηκε σύνολο που να έχασε τον τύπο του');
        const base = path.basename(file).replace(/\.[^.]+$/, '');
        const pick = await dialog.showSaveDialog(win!, { title: 'Αποθήκευση αντιγράφου με τους τύπους', defaultPath: path.join(path.dirname(file), base + ' (με τύπους).xlsx'), filters: [{ name: 'Excel', extensions: ['xlsx'] }] });
        if (pick.canceled || !pick.filePath) return null;
        if (path.resolve(pick.filePath) === path.resolve(file)) return fail('Διάλεξε άλλο όνομα: το αρχικό αρχείο δεν αλλάζει ποτέ');
        await fs.promises.writeFile(pick.filePath, out.buffer); srcMeta.allow([pick.filePath]);
        return { ok: true as const, file: pick.filePath, applied: out.applied };
      } catch (e) { return fail(e); }
    });
    ipcMain.handle('form:dir', async (_e, f: FormKind) => {
      const r = await dialog.showOpenDialog(win!, { title: 'Φάκελος για το έντυπο', defaultPath: formBinding(f).dir || outputDir(), properties: ['openDirectory', 'createDirectory'] });
      const dir = r.canceled ? null : r.filePaths[0] || null; if (dir) srcMeta.allow([dir]); return dir;
    });
    ipcMain.handle('open:path', (_e, file: string) => { if (typeof file === 'string' && /\.xls[xm]?$/i.test(file) && knownPath(file) && fs.existsSync(file)) return shell.openPath(file); return 'άγνωστο αρχείο'; });
    ipcMain.handle('print:file', (_e, file: string, sheet?: string | string[]) => {
      // αρχεία που ξέρει η εφαρμογή ή έντυπα στους φακέλους εξαγωγής (και παλιότερων ημερών)
      const inside = (dir?: string) => !!dir && !path.relative(path.resolve(dir), path.resolve(file)).startsWith('..') && !path.isAbsolute(path.relative(path.resolve(dir), path.resolve(file)));
      const known = knownPath(file) || [outputDir(), ...Object.values(store.state.settings.forms || {}).map(b => b?.dir)].some(inside);
      if (!known || !/\.xls[xm]?$/i.test(file) || !fs.existsSync(file)) return fail('Δεν βρέθηκε το ' + path.basename(file));
      if (/\.xls$/i.test(file)) return fail('Το ' + path.basename(file) + ' είναι παλιό .xls. Άνοιξέ το στο Excel και αποθήκευσέ το ως .xlsx για να τυπώνεται από εδώ.');
      return printPreview(file, Array.isArray(sheet) ? sheet.filter(x => typeof x === 'string') : sheet ? [sheet] : undefined, undefined, isRepFile(file));
    });
    // από το παράθυρο προεπισκόπησης: νέα διάταξη (σελίδες, προσανατολισμός, φύλλα…) από το ήδη ανοιγμένο Excel
    ipcMain.handle('print:layout', async (e, req: { opts?: unknown; sheets?: unknown; save?: boolean }) => {
      const job = printJobs.get(e.sender.id); if (!job) return fail('Έκλεισε η εκτύπωση');
      try {
        const opts = cleanOpts(req?.opts, job.base);
        const sheets = Array.isArray(req?.sheets) ? req!.sheets.filter((x): x is string => typeof x === 'string') : job.sheets;
        const doc = await renderOpen(job.book, { file: path.basename(job.file), sheets, layout: opts });
        job.sheets = doc.sheets.map(x => x.name); job.opts = opts;
        if (req?.save) savePrintPrefs(job.key, opts);
        return { ok: true, html: sectionsHtml(doc), css: doc.css, info: infoOf(doc) };
      } catch (err) { return fail(err); }
    });
    // «Να θυμάται» ξετσεκαρισμένο ή «Αρχικές ρυθμίσεις»: σβήνει τις αποθηκευμένες, γυρίζει τις αρχικές του εντύπου
    ipcMain.handle('print:forget', e => { const job = printJobs.get(e.sender.id); if (!job) return null; savePrintPrefs(job.key, null); return job.base; });
    ipcMain.handle('print:duplex', (_e, on: unknown) => { writeMeta({ printDuplex: on === true }); });
    // PDF: ίδιο με το χαρτί, στον φάκελο του αρχείου (ή όπου διαλέξει)
    ipcMain.handle('print:pdf', async e => {
      const job = printJobs.get(e.sender.id); if (!job) return fail('Έκλεισε η εκτύπωση');
      const pw = BrowserWindow.fromWebContents(e.sender);
      const r = await dialog.showSaveDialog(pw!, { title: 'Αποθήκευση PDF', defaultPath: path.join(path.dirname(job.file), path.basename(job.file).replace(/\.xls[xm]?$/i, '') + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
      if (r.canceled || !r.filePath) return { ok: false, error: '' };
      try {
        const data = await e.sender.printToPDF({ printBackground: true, preferCSSPageSize: true });
        await fs.promises.writeFile(r.filePath, data);
        store.addAudit({ at: nowHM(), day: today(), text: 'PDF ' + path.basename(r.filePath) + ' από ' + path.basename(job.file), files: [path.basename(job.file)], source: 'app', undoable: false }, null);
        return { ok: true, name: path.basename(r.filePath) };
      } catch (err) { return fail(err); }
    });
    ipcMain.handle('print:printers', async e => {
      try { return (await e.sender.getPrintersAsync()).map(p => ({ name: p.name, label: p.displayName || p.name, def: !!p.isDefault })); } catch { return []; }
    });
    // Με εκτυπωτή από τη μπάρα: τυπώνει χωρίς τον διάλογο των Windows, ώστε να μένουν το χαρτί και ο προσανατολισμός
    // του φύλλου (ο διάλογος παίρνει τις προεπιλογές του εκτυπωτή, συνήθως κατακόρυφο, και κόβει τα οριζόντια φύλλα)
    ipcMain.handle('print:go', async (e, o: { landscape?: boolean; pageSize?: string; part?: string; device?: string; copies?: number; duplex?: string }) => {
      const job = printJobs.get(e.sender.id); if (!job) return fail('Έκλεισε η εκτύπωση');
      const pageSize = ['A3', 'A4', 'A5', 'Legal', 'Letter'].includes(String(o?.pageSize)) ? String(o.pageSize) : 'A4';
      let device = typeof o?.device === 'string' && o.device ? o.device : '';
      if (device) { try { if (!(await e.sender.getPrintersAsync()).some(p => p.name === device)) device = ''; } catch { device = ''; } }
      const copies = Math.min(99, Math.max(1, Math.floor(Number(o?.copies) || 1)));
      const duplexMode = o?.duplex === 'longEdge' || o?.duplex === 'shortEdge' ? o.duplex : 'simplex';
      return new Promise(res => e.sender.print({ silent: !!device, ...(device ? { deviceName: device, copies, collate: true } : {}), printBackground: true, landscape: !!o?.landscape, pageSize, duplexMode, margins: { marginType: 'none' } }, (ok, reason) => {
        if (ok) store.addAudit({ at: nowHM(), day: today(), text: 'Εκτύπωση ' + path.basename(job.file) + (job.sheets.length > 1 || o?.part ? ' (' + job.sheets.join(', ') + (o?.part ? ', μέρος ' + o.part : '') + ')' : ''), files: [path.basename(job.file)], source: 'app', undoable: false }, null);
        res(ok ? { ok: true } : { ok: false, error: reason === 'cancelled' ? '' : 'Δεν τυπώθηκε: ' + reason });
      }));
    });
    ipcMain.handle('print:close', e => { BrowserWindow.fromWebContents(e.sender)?.close(); });
    setInterval(retryPending, 60 * 1000);
    ipcMain.handle('backups:list', () => listBackups(BACKUPS));
    ipcMain.handle('backups:restore', async (_e, name: string) => {
      const file = path.join(BACKUPS, path.basename(name));
      const bad = fs.existsSync(file) ? store.validate(file) : 'Δεν βρέθηκε το αντίγραφο';
      if (bad) return { ok: false, error: 'Το αντίγραφο δεν είναι καλό: ' + bad };
      // πρώτα αντίγραφο δίπλα στη βάση και έλεγχος· η τωρινή βάση κλείνει μόνο αν αυτό πέτυχε
      const db = path.join(DATA, 'ilh.db'), tmp = db + '.restore.tmp';
      try { copyDurable(file, tmp); const b2 = store.validate(tmp); if (b2) throw new Error(b2); }
      catch (e) { fs.rmSync(tmp, { force: true }); return fail('Δεν έγινε η επαναφορά, η βάση έμεινε όπως ήταν: ' + (e instanceof Error ? e.message : String(e))); }
      // χωρίς αντίγραφο της τωρινής βάσης δεν γίνεται επαναφορά: αλλιώς ό,τι έγινε μετά το αντίγραφο θα χανόταν οριστικά
      try { store.backup('πριν-επαναφορά'); }
      catch (e) { fs.rmSync(tmp, { force: true }); return fail('Δεν έγινε η επαναφορά: δεν κρατήθηκε αντίγραφο της τωρινής βάσης πριν από αυτή (' + (e instanceof Error ? e.message : String(e)) + '). Η βάση έμεινε όπως ήταν. Δες αν ο φάκελος data\\backups γράφεται ή αν ο δίσκος είναι γεμάτος.'); }
      try { store.close(); } catch { /* συνεχίζουμε */ }
      try {
        for (let i = 0; ; i++) {
          try { fs.renameSync(tmp, db); break; }
          catch (e: any) { if (i >= 20 || !['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
        }
      } catch (e) {
        // η βάση ξανανοίγει όπως ήταν, ώστε η εφαρμογή να συνεχίσει να δουλεύει
        fs.rmSync(tmp, { force: true });
        try { await store.open(); } catch (e2) { dialog.showErrorBox('Γραφείο Λοχία', 'Δεν ξανάνοιξε η βάση: ' + String(e2)); app.exit(1); }
        return fail('Δεν έγινε η επαναφορά, η βάση έμεινε όπως ήταν: ' + (e instanceof Error ? e.message : String(e)));
      }
      holdAll(HOLD_RESTORE);
      app.relaunch(); app.exit(0);
      return { ok: true };
    });
    ipcMain.handle('diag', (): Diag => ({
      startupMs: ready - T0,
      procs: app.getAppMetrics().map(m => ({ type: m.type, kb: m.memory.workingSetSize, cpu: Math.round(m.cpu.percentCPUUsage * 10) / 10 })),
      gpuDisabled: !!readFlags().disableGpu, versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
      dbKb: Math.round(fs.statSync(path.join(DATA, 'ilh.db')).size / 1024), people: store.state.people.length, statuses: store.state.statuses.length, guardDays: Object.keys(store.state.guards).length,
      dataDir: DATA, backups: listBackups(BACKUPS).length, writes: writeLog, worker: workerUp()
    }));
    ipcMain.handle('flags:gpu', (_e, disable: boolean) => { writeJson(FLAGS, { ...readFlags(), disableGpu: !!disable }); app.relaunch(); app.exit(0); });
    // Αντίγραφο σε USB (έρευνα §4.2): αν χαλάσει ο δίσκος του PC, τα δεδομένα είναι αλλού
    ipcMain.handle('usb:copy', async () => {
      const m = readMeta();
      const r = await dialog.showOpenDialog(win!, { title: 'Διάλεξε το USB (ή φάκελο σε άλλο δίσκο)', defaultPath: m.usbDir && fs.existsSync(m.usbDir) ? m.usbDir : undefined, properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths[0]) return null;
      const chosen = r.filePaths[0]; const dir = path.join(chosen, USB_DIR);
      try {
        const file = store.backup('usb', dir);
        const bad = store.validate(file);
        if (bad) { fs.rmSync(file, { force: true }); return { ok: false, error: 'Το αντίγραφο δεν γράφτηκε σωστά (' + bad + '). Δοκίμασε άλλο USB.' }; }
        listBackups(dir).slice(USB_KEEP).forEach(b => fs.rmSync(path.join(dir, b.name), { force: true }));
        try { copyImages(DATA, dir); } catch (e) { console.error('eikones', e); }   // οι εικόνες των επικεφαλίδων (μόνο όσες λείπουν)
        try { copyTemplates(DATA, dir); } catch (e) { console.error('πρότυπα εντύπων', e); }   // τα πρότυπα εντύπων άλλων μονάδων (όσα λείπουν ή άλλαξαν)
        const day = today(); writeMeta({ lastUsb: day, usbDir: chosen });
        store.addAudit({ at: nowHM(), day, text: 'Αντίγραφο ασφαλείας σε ' + dir, files: [], source: 'app', undoable: false }, null);
        const same = path.parse(path.resolve(chosen)).root.toLowerCase() === path.parse(path.resolve(DATA)).root.toLowerCase();
        return { ok: true, file, day, warning: same ? 'Ο φάκελος είναι στον ίδιο δίσκο με την εφαρμογή. Αν χαλάσει ο δίσκος, χάνεται και το αντίγραφο. Προτίμησε USB.' : undefined };
      } catch (e) { return fail('Δεν γράφτηκε στο ' + chosen + ': ' + (e instanceof Error ? e.message : String(e))); }
    });
    // Φέρνει ένα αντίγραφο από USB στη λίστα αντιγράφων, για να γίνει επαναφορά από εκεί (π.χ. σε καινούργιο PC)
    ipcMain.handle('backups:import', async () => {
      const m = readMeta();
      const r = await dialog.showOpenDialog(win!, { title: 'Διάλεξε αντίγραφο (ilh_….db)', defaultPath: m.usbDir ? path.join(m.usbDir, USB_DIR) : undefined, filters: [{ name: 'Αντίγραφο Γραφείου Ίλης', extensions: ['db'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return null;
      const src = r.filePaths[0];
      const bad = store.validate(src);
      if (bad) return { ok: false, error: 'Το αρχείο δεν είναι καλό αντίγραφο: ' + bad };
      const d = nowParts(); const name = 'ilh_' + today() + '_' + [d.h, d.mi, d.s].map(n => String(n).padStart(2, '0')).join('') + '_από-αρχείο.db';
      fs.mkdirSync(BACKUPS, { recursive: true }); copyDurable(src, path.join(BACKUPS, name));
      try { restoreExtras(path.dirname(src), DATA); } catch (e) { console.error('επαναφορά εικόνων και προτύπων', e); }   // εικόνες και πρότυπα εντύπων δίπλα στο αντίγραφο (μόνο όσα λείπουν εδώ)
      return { ok: true, name };
    });
    // Εικόνες επικεφαλίδων: διάλεξε αρχείο → μικραίνει μία φορά → data/eikones/<sha1>.<png|jpg> (eikones.ts)
    ipcMain.handle('eikona:add', async () => {
      const r = await dialog.showOpenDialog(win!, { title: 'Διάλεξε εικόνα (έμβλημα, λογότυπο)', filters: [{ name: 'Εικόνα PNG ή JPG', extensions: ['png', 'jpg', 'jpeg'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return null;
      return addImage(DATA, r.filePaths[0], nativeImage);
    });
    ipcMain.handle('eikona:read', (_e, id: string) => readImage(DATA, id));
    ipcMain.handle('backup', () => { try { return { ok: true, file: store.backup('χειροκίνητο') }; } catch (e) { return { ok: false, error: String(e) }; } });
    ipcMain.handle('open', (_e, which: string) => {
      const dir = which === 'output' ? outputDir() : which === 'templates' ? USER_TPL : which === 'backups' ? path.join(DATA, 'backups') : DATA;
      fs.mkdirSync(dir, { recursive: true }); return shell.openPath(dir);
    });
    ipcMain.handle('outputDir:choose', async () => {
      const r = await dialog.showOpenDialog(win!, { title: 'Φάκελος για τα Excel', defaultPath: outputDir(), properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths[0]) return null;
      runCmd({ t: 'setSettings', settings: { outputDir: r.filePaths[0] }, text: 'φάκελος αρχείων ' + r.filePaths[0] });
      return r.filePaths[0];
    });
    // Φάκελοι αρχείων (Ρυθμίσεις): ο γενικός, ένας ανά έντυπο και ένας ανά είδος για τα νέα Excel. Κενό = ο γενικός.
    const setDir = (t: DirTarget, dir: string | undefined, what: string) => {
      if (t === 'output') return runCmd({ t: 'setSettings', settings: { outputDir: dir || '' }, text: 'φάκελος αρχείων ' + what });
      if ('form' in t) {
        const forms = { ...(store.state.settings.forms || {}) }; const b = { ...formBinding(t.form), dir };
        if (Object.values(b).some(v => v !== undefined && v !== '')) forms[t.form] = b; else delete forms[t.form];
        return runCmd({ t: 'setSettings', settings: { forms }, text: 'φάκελος για το έντυπο ' + t.form + ': ' + what });
      }
      const newDirs = { ...(store.state.settings.newDirs || {}) }; if (dir) newDirs[t.kind] = dir; else delete newDirs[t.kind];
      return runCmd({ t: 'setSettings', settings: { newDirs }, text: 'φάκελος για νέα Excel (' + KIND[t.kind].label + '): ' + what });
    };
    const okTarget = (t: DirTarget) => t === 'output' || (!!t && typeof t === 'object' && (('form' in t && FORM_KINDS.includes(t.form)) || ('kind' in t && canCreate(t.kind))));
    ipcMain.handle('dir:choose', async (_e, t: DirTarget) => {
      if (!okTarget(t)) return fail('άγνωστος φάκελος');
      const r = await dialog.showOpenDialog(win!, { title: 'Διάλεξε φάκελο', defaultPath: dirOf(t), properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths[0]) return null;
      const dir = r.filePaths[0];
      if (!writableDir(dir)) return fail('Δεν γράφεται ο φάκελος ' + dir + '. Διάλεξε άλλον.');
      const c = setDir(t, dir, dir); return c.ok ? reply(c.text, false) : c;
    });
    ipcMain.handle('dir:reset', (_e, t: DirTarget) => { if (!okTarget(t)) return fail('άγνωστος φάκελος'); const c = setDir(t, undefined, t === 'output' ? 'προεπιλογή' : 'ο γενικός'); return c.ok ? reply(c.text, false) : c; });
    ipcMain.handle('dir:open', (_e, t: DirTarget) => { if (!okTarget(t)) return 'άγνωστος φάκελος'; const dir = dirOf(t); fs.mkdirSync(dir, { recursive: true }); return shell.openPath(dir); });
    // ΕΣΣΟ (Ρυθμίσεις › ΕΣΣΟ)
    ipcMain.handle('esso:info', () => essoInfo());
    ipcMain.handle('esso:dir', async (_e, def?: string) => {
      const r = await dialog.showOpenDialog(win!, { title: 'Διάλεξε φάκελο', defaultPath: typeof def === 'string' && def ? def : DOCS(), properties: ['openDirectory', 'createDirectory'] });
      const dir = r.canceled ? null : r.filePaths[0] || null; if (dir) essoDirs.add(dir); return dir;
    });
    ipcMain.handle('esso:roster', async () => {
      const res = await dialog.showOpenDialog(win!, { title: 'Δυναμολόγιο της νέας ΕΣΣΟ', filters: [{ name: 'Excel', extensions: ['xlsx', 'xlsm'] }], properties: ['openFile'] });
      if (res.canceled || !res.filePaths[0]) return null;
      return rosterPreview(res.filePaths[0], null);
    });
    ipcMain.handle('esso:start', (_e, o: EssoStart) => startEsso(o));
    ipcMain.handle('esso:pick', async (): Promise<EssoArchiveInfo | { ok: false; error: string } | null> => {
      const r = await dialog.showOpenDialog(win!, { title: 'Φάκελος αρχείου ΕΣΣΟ (με το ΕΣΣΟ.json)', defaultPath: fs.existsSync(archiveRoot()) ? archiveRoot() : DOCS(), properties: ['openDirectory'] });
      const dir = r.canceled ? null : r.filePaths[0] || null; if (!dir) return null;
      const a = readArchive(dir); if (!a.ok) return a;
      essoDirs.add(dir);
      return { dir, name: a.manifest.name, at: a.manifest.at, people: a.manifest.people, files: new Set(a.manifest.files.map(f => f.copy)).size };
    });
    ipcMain.handle('esso:restore', (_e, dir: string) => restoreEsso(dir));
    ipcMain.handle('esso:open', (_e, dir: string) => {
      if (typeof dir !== 'string' || !(okEssoDir(dir) || knownArchives().some(d => sameDir(d, dir)) || sameDir(dir, outputDir()) || sameDir(dir, newRoot())) || !fs.existsSync(dir)) return 'άγνωστος φάκελος';
      return shell.openPath(dir);
    });
    registerUpdate();
    createWindow();
    ready = Date.now();
    win?.once('ready-to-show', () => { try { upd?.schedule(); } catch { /* σιωπηλά */ } });
    // Στην εκκίνηση: ό,τι δεν πρόλαβε να γραφτεί την προηγούμενη φορά (κλείσιμο, ρεύμα). Γράφεται μόνο ό,τι λείπει από τα
    // Excel και μόνο όπου ο πίνακας δεν άλλαξε στο μεταξύ, όπως σε κάθε αυτόματη εγγραφή.
    setTimeout(warmWorker, 2500);
    setTimeout(() => { for (const k of KINDS) if (bindingOf(k.id)) dirty.add(k.id); formsDirty = true; runAuto(); }, 4000);
  }).catch(e => {
    // λάθος στην εκκίνηση (π.χ. στην επαναφορά): μήνυμα και κλείσιμο, όχι διεργασία χωρίς παράθυρο που κρατά την εφαρμογή «ανοιχτή»
    console.error('startup', e);
    try { dialog.showErrorBox('Γραφείο Λοχία', 'Η εφαρμογή δεν ξεκίνησε:\n' + (e instanceof Error ? e.message : String(e)) + '\n\nΦάκελος: ' + DATA); } finally { app.exit(1); }
  });
  // Στο κλείσιμο: ό,τι περιμένει να γραφτεί στα Excel και στα έντυπα (το χρονόμετρο των 1,2 δευτ.) γράφεται πριν κλείσει
  // η εφαρμογή, το πολύ για 10 δευτ. Αλλιώς μια αλλαγή λίγο πριν το κλείσιμο δεν θα έφτανε ποτέ στο Excel.
  let quitting = false;
  app.on('before-quit', e => {
    if (quitting || !store || (!dirty.size && !formsDirty && !autoBusy)) return;
    e.preventDefault(); quitting = true; clearTimeout(autoTimer);
    const work = (async () => { while (autoBusy) await new Promise(r => setTimeout(r, 100)); await runAuto(); })();
    Promise.race([work, new Promise(r => setTimeout(r, 10000))]).catch(err => console.error('quit', err)).finally(() => app.quit());
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => { try { store?.close(); } catch { /* ήδη κλειστή */ } try { upd?.atQuit(); } catch { /* θα ξαναδοκιμαστεί στην επόμενη εκκίνηση */ } });
}
