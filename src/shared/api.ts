// Το συμβόλαιο ανάμεσα στο UI (renderer) και στο main process. Ό,τι γράφει δεδομένα περνά από εδώ.
import type { AppState, AuditEntry, Settings } from './domain';
import type { Command } from './commands';
import type { ISODate } from './dates';
import type { Check } from './preflight';
import type { Esso } from './esso';
import type { RawSheet } from './roster';
import type { Sig } from './sigs';
import type { ImerReq } from './imer';
import type { HdDoc } from './hd';
import type { Block, Layout, LayoutForm, LayoutSheet } from './layout';
import type { BuildOpts, BuiltOut, RepCell, RepKind, Report, RepTpl } from './reports';
import type { ModelRes, TplReq, TryRes } from './tplMap';
import type { MapModel, MapSaveReq, MapTryReq, MapTryRes } from './cellMapEdit';
import type { RowOp } from './cellMap';
import type { ListModel, ListReq, ListTryRes } from './listMap';
import type { FormBinding, FormKind, HkaiMap, ListKind, PlanLine, SourceBinding, StatusKind, TableHit } from './sources';

export type ExportKind = 'froura' | 'hkai' | 'outs' | 'check' | 'frouraPsk' | 'outsPsk';
// print: προεπισκόπηση εκτύπωσης αντί για Excel · sigs: υπογραφές μόνο για αυτή τη φορά (Ρυθμίσεις › Υπογραφές για όλες)
// appTpl: αυτή τη φορά με το έντυπο της εφαρμογής, όχι με το αρχείο της μονάδας (το πρότυπό της δεν είναι έτοιμο)
export interface ExportOpts { open?: boolean; ack?: boolean; print?: boolean; sigs?: Sig[]; headId?: string; appTpl?: boolean }
// Το αρχείο υπηρεσιών της μονάδας δεν γεμίζει (χάρτης που δεν τελείωσε ή άγνωστο έντυπο): η οθόνη δείχνει κουμπί για τον «Χάρτη…» αυτού του εντύπου
export interface TplStop { form: FormKind; file: string }
// Φάκελος αρχείων στις Ρυθμίσεις: ο γενικός, ενός εντύπου ή των νέων Excel ενός είδους
export type DirTarget = 'output' | { form: FormKind } | { kind: ListKind };
export interface Boot { state: AppState; audit: AuditEntry[]; dataDir: string; outputDir: string; templatesDir: string; version: string; templates: TemplateInfo[]; lastUsb: string | null; seenUntil: number; sessionStart: number; dataFallback?: boolean }   // dataFallback: τα δεδομένα είναι στο προφίλ, όχι δίπλα στο exe
export interface TemplateInfo { id: string; name: string; file: string; ok: boolean; custom: boolean }
// Μετά από κάθε ενέργεια ο main στέλνει μόνο τα κομμάτια της κατάστασης που άλλαξαν (changes) και τις νέες γραμμές
// του ιστορικού (newAudit)· όλο το ιστορικό (audit) μόνο όταν άλλαξε κάποια παλιά γραμμή (αναίρεση).
// Σε έναν χρόνο οι καταστάσεις είναι πάνω από 400 KB: να μην περνούν σε κάθε κλικ.
export type CmdResult = { ok: true; changes: Partial<AppState>; newAudit: AuditEntry[]; audit?: AuditEntry[]; text: string } | { ok: false; error: string };
export type ExportResult = { ok: true; file: string; warnings: string[] } | { ok: false; error: string; checks?: Check[]; needAck?: boolean; locked?: boolean; tplStop?: TplStop };
export interface RepHistEntry { at: string; date: ISODate; ids: (number | string)[]; n: number; file: string; sheets?: string[]; exists: boolean }
export type RepRunResult = { ok: true; file: string; warnings: string[]; sheets?: string[] } | { ok: false; error: string; locked?: boolean; confirm?: string[] };
export type UsbResult = { ok: true; file: string; day: string; warning?: string } | { ok: false; error: string } | null;
// Αυτόματη ενημέρωση (main/update.ts): ο main κρατά την κατάσταση και στέλνει ολόκληρο το UpdInfo σε κάθε αλλαγή
export interface UpdAvail { version: string; date: string; size: number; notes: string[]; setup: boolean }   // setup: άλλο Electron, χρειάζεται το Setup.exe
export interface UpdInfo {
  version: string; canApply: boolean; auto: boolean; lastCheck: number; lastOk: boolean; lastError: string; checking: boolean;
  avail: UpdAvail | null; offer: boolean; phase: 'idle' | 'working' | 'ready'; step: number; got: number; total: number; backup: string;
  error: string; target: string; readyVersion: string; prev: string | null; releases: string;
}
export interface BackupInfo { name: string; day: string; label: string; size: number }
export interface Diag { startupMs: number; procs: { type: string; kb: number; cpu: number }[]; gpuDisabled: boolean; versions: Record<string, string>; dbKb: number; people: number; statuses: number; guardDays: number; dataDir: string; backups: number; writes: WriteTime[]; worker: boolean }
export interface WriteTime { at: string; what: string; ms: number; error?: string }   // μία εγγραφή στο Excel και πόσο κράτησε
export interface ExcelBusy { on: boolean; at?: string; error?: string }   // ένδειξη «Γράφεται στο Excel…» / «Γράφτηκε 10:42»
export interface ImportPreview { ok: true; token: string; file: string; total: number; active: number; added: number; updated: number; missing: number; warnings: string[]; essos: string; skipped: string[]; declared: number | null; found: number; suspicious: string[]; changes: { who: string; what: string }[]; same: number }

// Αρχεία Excel: ένα βιβλίο όπως το βλέπει η αντιστοίχιση (τιμές κελιών και πίνακες που αναγνωρίστηκαν)
export interface SourceBook { ok: true; file: string; name: string; mtime: number; size: number; sheets: RawSheet[]; hits: TableHit[]; binding?: SourceBinding }   // binding: η αντιστοίχιση όπως είναι τώρα στο αρχείο
export type Fail = { ok: false; error: string; locked?: boolean; tplStop?: TplStop };
// Κατάσταση κάθε είδους: αν βρίσκεται το αρχείο, αν άλλαξε εκτός εφαρμογής, αν περιμένει εγγραφή (π.χ. ήταν ανοιχτό)
export interface SourceStatus { kind: ListKind; file: string; exists: boolean; changed: boolean; synced: boolean; at: string; error?: string; locked?: boolean; pending?: boolean;
  hold?: string;      // δεν γράφει μόνη της μέχρι νέα ανάγνωση ή «Ενημέρωση Excel» (και γιατί)
  month?: string;     // έλεγχος υπηρεσιών: ο μήνας του φύλλου
  remap?: string;     // δεν διαβάζει ούτε γράφει μόνη της: οι στήλες δεν βρίσκονται με σιγουριά (και γιατί)
  rosterNeeds?: number; // προσωπικό: το αρχείο έχει στελέχη, βαθμούς ή ΙΛΗ που ο υπάρχων αναγνώστης δεν ξέρει («Αντιστοίχιση…»)
  dutyNeeds?: number; // έλεγχος υπηρεσιών άλλης μονάδας: κωδικοί που η εφαρμογή δεν ξέρει ακόμα τι σημαίνουν («Αντιστοίχιση…»)
}
export interface WritePreview { ok: true; file: string; create: boolean; lines: PlanLine[]; total: number; foreign: number; notFound: string[]; ambiguous?: PlanLine[]; warn?: string[]; tidy?: string[] }   // tidy: μορφή που λείπει (τίτλος, λίστες επιλογής)
export interface FormInfo { ok: true; file: string; custom: boolean; sheets: string[]; sheet: string; sheet2?: string; hkai?: { map: HkaiMap; found: number; total: number; missing: string[] };
  adapt?: { sure: number; suggest: number; unknown: number; needs: boolean; saved: boolean } }   // adapt: τι κατάλαβε η μηχανή προσαρμογής από το template (Πρότυπο μονάδας): needs = χρειάζεται αντιστοίχιση, saved = υπάρχει ήδη
export interface FormOut { form: FormKind; date: string; file: string; at: string; error?: string; pending?: boolean; manual?: boolean }

// ΕΣΣΟ (Ρυθμίσεις › ΕΣΣΟ): τι θα μπει στο αρχείο της τωρινής, πού, και τα αρχεία παλιών ΕΣΣΟ
export interface EssoArchiveInfo { dir: string; name: string; at: string; people: number; files: number }
export interface EssoInfo {
  people: number;                                  // σε δύναμη τώρα
  files: { label: string; file: string; exists: boolean }[];   // τα Excel που μπαίνουν στο αρχείο
  outDirs: string[];                               // πού μένουν τα έντυπα που βγήκαν
  archiveRoot: string; newRoot: string;            // προεπιλογές: πού γράφεται το αρχείο, μέσα σε ποιον φάκελο φτιάχνεται ο φάκελος της νέας
  archives: EssoArchiveInfo[];
}
// roster: προεπισκόπηση (token) του Δυναμολογίου της νέας ΕΣΣΟ, αν το έχεις ήδη· newDir: δικός σου φάκελος (αλλιώς newRoot\<όνομα ΕΣΣΟ>)
// unit: τύπος μονάδας (Ίλη/Λόχος), κεφαλίδα και μονάδα του τίτλου για τη νέα ΕΣΣΟ
export interface EssoStart { esso: Esso; archiveRoot: string; newDir?: string; roster?: string; rosterName?: string; unit?: Pick<Settings, 'unitKind' | 'unit' | 'unitName'> }
export type EssoResult = { ok: true; archive: string; dir: string; files: string[]; warnings: string[] } | Fail;

// Έντυπα: πρότυπο όπως το βρήκε η εφαρμογή (φύλλα, γραμμή επικεφαλίδων, στήλες, {ΕΤΙΚΕΤΕΣ})
export interface TplInspect { sheets: string[]; sheet: string; head: number; data: number; headers: { c: number; text: string; f: string | null }[]; tags: RepCell[]; unknown?: { ref: string; tag: string }[]; prepared: number; guessed: boolean }
// counts: ανά πίνακα, πόσες γραμμές φαίνονται από πόσες (μόνο όταν ζητήθηκε δείγμα)
export interface RepPreview { html: string; css: string; pages: number; counts?: { shown: number; total: number }[] }
// Θέσεις πάνω στο χαρτί: το έντυπο όπως θα βγει (με τις θέσεις layout/sigs αν δόθηκαν), ή ένα από τα Έντυπα
export type LayoutReq = { form: LayoutForm; date: ISODate; sigs?: Sig[]; layout?: Layout; headId?: string } | { report: Report; file?: string; build?: BuildOpts; ids: (number | string)[]; date: ISODate; headId?: string };
export interface LayoutPv { css: string; sheets: (LayoutSheet & { html: string; pages: number })[]; warnings: string[] }
// Προεπισκόπηση του ίδιου αρχείου που γράφει η εξαγωγή (Michael, 24/11): kind/date όπως στο exportFile· sheet: μόνο αυτό το φύλλο
export interface FormPvReq { kind: ExportKind; date: ISODate; sheet?: string; sigs?: Sig[]; headId?: string }
// marks: κελιά (όπως βγήκαν στο πρώτο φύλλο) των κενών θέσεων, μόνο για την οθόνη· ms: πόσο κράτησε (0 = από τη μνήμη)
export interface FormPv { css: string; sheets: { name: string; html: string; pages: number }[]; warnings: string[]; marks: string[]; ms: number }
export type { Block };
// «Χάρτης…»: το μοντέλο του main μαζί με την εικόνα του φύλλου (όπως τυπώνεται, με το κελί κάθε td στο data-a) και τα έντυπα υπηρεσιών που βγαίνουν με αυτό το template
export type MapScreen = MapModel & { phases: { id: string; name: string }[]; pv: FormPv; pvWas?: FormPv };   // pvWas: «Το αρχείο άλλαξε», το έντυπο όπως έβγαινε πριν από την αλλαγή
export type MapTried = MapTryRes & { pv: FormPv };
export interface TplFile { exists: boolean; mtime: number }
// Πρόχειρο εντύπου για προεπισκόπηση: από αρχείο προτύπου, ή από τις επιλογές του «Φτιάξ' το εδώ» (χωρίς αρχείο ακόμα)
export type RepSource = { file: string } | { build: BuildOpts };
export interface Api {
  boot(): Promise<Boot>;
  run(cmd: Command): Promise<CmdResult>;
  undo(id?: number): Promise<CmdResult>;   // id: αναιρεί μόνο αν αυτή είναι ακόμα η τελευταία ενέργεια
  sync(): Promise<CmdResult>;
  dayCheck(): Promise<CmdResult>;   // άλλαξε η μέρα με την εφαρμογή ανοιχτή: λήξεις, αντίγραφο της μέρας, και ό,τι άλλαξε   // ό,τι άλλαξε στον main χωρίς εντολή από το UI (εξαγωγή, λήξεις, φάκελος)
  exportFile(kind: ExportKind, date: ISODate, opts?: ExportOpts): Promise<ExportResult>;
  // sigs: υπογραφές μόνο για αυτή τη φορά (αλλιώς Ρυθμίσεις › Υπογραφές)
  exportLists(date: ISODate, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Δυναμολόγιο: ένα Excel με ένα φύλλο ανά φίλτρο (rosterLists.ts), ανοίγει μόλις γραφτεί
  exportHd(req: { date: ISODate; doc: HdDoc; print?: boolean; sigs?: Sig[]; headId?: string }): Promise<ExportResult>;   // Ημερήσια Διαταγή: Word (δικό σου πρότυπο ή το έτοιμο) ή εκτύπωση χωρίς Word
  pickHdTpl(): Promise<{ ok: true; file: string; name: string } | { ok: false; error: string } | null>;   // δικό σου πρότυπο Word με ετικέτες {…}
  exportImer(req: ImerReq, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Ημερολόγιο κωλυομένων: Excel με φύλλο ανά ουλαμό· print: προεπισκόπηση εκτύπωσης
  exportRoster(date: ISODate, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Συνολικό Δυναμολόγιο με κεφαλίδα ΗΚΑΙ· print: προεπισκόπηση εκτύπωσης
  exportWeapons(date: ISODate, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Οπλισμός: ένα Excel με ένα φύλλο ανά φίλτρο (weapons.ts)· print: προεπισκόπηση εκτύπωσης
  exportCadreLeave(year: number, cid?: string, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Άδειες και απαλλαγές στελεχών: νέο Excel (υπόλοιπα όλων, και η καρτέλα του στελέχους), ανοίγει μόλις γραφτεί
  exportCadrePlan(ym: string, print?: boolean, filter?: string, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Πρόγραμμα αδειών στελεχών: νέο Excel για τον μήνα ym (ΕΕΕΕ-ΜΜ)· print: προεπισκόπηση εκτύπωσης αντί για Excel
  exportMonthCal(ym: string, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Ημερολόγιο μήνα στρατιωτών: νέο Excel για τον μήνα ym (ΕΕΕΕ-ΜΜ), φύλλο ανά ουλαμό και υπόμνημα· print: προεπισκόπηση εκτύπωσης
  exportCadreDuty(ym: string, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Υπηρεσίες στελεχών: νέο Excel για τον μήνα ym (ΕΕΕΕ-ΜΜ), φύλλα ανά άτομο και ανά ημέρα· print: προεπισκόπηση εκτύπωσης
  exportAssets(print?: boolean, view?: { cat?: string; filter?: string; q?: string; kind?: 'weapon' | 'material'; keys?: string[] }, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Μητρώο οπλισμού και υλικού: νέο Excel («ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ») με ό,τι φαίνεται στην οθόνη· print: προεπισκόπηση εκτύπωσης
  exportVehicles(print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Οχήματα: νέο Excel («ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»), φύλλο ανά κατηγορία, ΚΑΥΣΙΜΑ και ΣΥΝΤΗΡΗΣΕΙΣ· print: προεπισκόπηση
  exportCadre(date: ISODate, sigs?: Sig[], headId?: string): Promise<ExportResult>;   // Στελέχη: ένα Excel (στελέχη, καταστάσεις, εκτός δύναμης), ανοίγει μόλις γραφτεί
  pickRoster(): Promise<ImportPreview | { ok: false; error: string } | null>;
  applyRoster(token: string, deactivateMissing: boolean): Promise<CmdResult>;
  pickImage(): Promise<{ ok: true; id: string; ext: 'png' | 'jpg'; w: number; h: number } | { ok: false; error: string } | null>;   // εικόνα επικεφαλίδας: διάλεξε αρχείο, μικραίνει μία φορά, αποθηκεύεται στο data/eikones (id = sha1)
  readImage(id: string): Promise<string | null>;   // η εικόνα ως data URL (null αν λείπει το αρχείο)
  backup(): Promise<{ ok: boolean; file?: string; error?: string }>;
  openFolder(which: 'output' | 'templates' | 'data' | 'backups'): Promise<void>;
  chooseOutputDir(): Promise<string | null>;
  dirChoose(t: DirTarget): Promise<CmdResult | null>;
  dirReset(t: DirTarget): Promise<CmdResult>;
  dirOpen(t: DirTarget): Promise<string>;
  listBackups(): Promise<BackupInfo[]>;
  restoreBackup(name: string): Promise<{ ok: boolean; error?: string }>;
  diag(): Promise<Diag>;
  updInfo(): Promise<UpdInfo>;
  updCheck(): Promise<UpdInfo>;
  updAuto(on: boolean): Promise<UpdInfo>;
  updStart(): Promise<void>;
  updCancel(): Promise<void>;
  updSeen(later: boolean): Promise<void>;       // το παράθυρο «Νέα έκδοση» ανοίγει μόνο του μία φορά τη μέρα
  updSkip(): Promise<void>;                     // «Να μη με ξαναρωτήσει για αυτή την έκδοση»
  updRestart(): Promise<void>;
  updFile(): Promise<{ ok: boolean; error?: string } | null>;
  updRollback(): Promise<{ ok: boolean; error?: string }>;
  updOpenReleases(): Promise<void>;
  onUpdate(cb: (i: UpdInfo) => void): () => void;
  setGpu(disable: boolean): Promise<void>;
  usbCopy(): Promise<UsbResult>;
  importBackup(): Promise<{ ok: boolean; error?: string; name?: string } | null>;
  srcPick(kind: ListKind | null): Promise<SourceBook | Fail | null>;
  srcRead(kind: ListKind): Promise<SourceBook | Fail>;
  wpnPick(): Promise<SourceBook | Fail | null>;   // αρχείο οπλισμού άλλης μονάδας (και .xls μέσω μετατροπέα), με τους τύπους κάθε φύλλου· μόνο ανάγνωση
  srcSave(kind: ListKind, b: SourceBinding | null): Promise<CmdResult>;
  // keepApp: εγγραφές που άλλαξαν και στις δύο πλευρές και κρατιέται η τιμή της εφαρμογής (γράφεται μετά στο Excel)
  srcImport(kind: StatusKind, b: SourceBinding, choices: Record<number, number | null>, keepRemoved?: boolean, keepApp?: string[]): Promise<CmdResult>;
  srcKeys(kind: ListKind): Promise<{ keys: string[]; base: Record<string, string> }>;
  srcApply(kind: ListKind, b: SourceBinding, cmd: Command, keys?: string[]): Promise<CmdResult>;   // πόστα, εκτός δύναμης, δυνατότητες, έλεγχος υπηρεσιών (keys: κελιά που είδε η εφαρμογή)
  srcPeople(b: SourceBinding): Promise<ImportPreview | Fail>;
  srcPlan(kind: ListKind): Promise<WritePreview | Fail>;
  srcWrite(kind: ListKind): Promise<{ ok: true; text: string; file: string } | Fail>;
  // sheet: το φύλλο που φτιάχτηκε· inRoster: μπήκε ως φύλλο στο Δυναμολόγιο· found: το Δυναμολόγιο είχε ήδη τέτοιο πίνακα
  srcNewFile(kind: ListKind, name?: string): Promise<{ ok: true; file: string; sheet: string; inRoster?: boolean; found?: boolean; sheets?: string[] } | Fail | null>;   // sheets: τα φύλλα που μπήκαν μαζί στο νέο Δυναμολόγιο
  srcStatus(): Promise<{ sources: SourceStatus[]; forms: FormOut[] }>;
  onSources(cb: (st: { sources: SourceStatus[]; forms: FormOut[] }) => void): () => void;
  onBusy(cb: (b: ExcelBusy) => void): () => void;
  formPick(form: FormKind): Promise<FormInfo | Fail | null>;
  formInfo(form: FormKind): Promise<FormInfo | Fail>;
  formSave(form: FormKind, b: FormBinding | null): Promise<CmdResult>;
  formDir(form: FormKind): Promise<string | null>;
  // Πρότυπο μονάδας (ΗΚΑΙ/ΗΚΑΛ): το μοντέλο της οθόνης αντιστοίχισης, η δοκιμή με τα σημερινά, η αποθήκευση (εντολή adaptTpl) και το αντίγραφο με τους τύπους πίσω (διάλογος «Αποθήκευση ως», null = ακύρωσε)
  tplModel(form: FormKind, file?: string, sheet?: string): Promise<ModelRes | Fail>;
  tplTry(form: FormKind, req: TplReq): Promise<TryRes | Fail>;
  tplSave(form: FormKind, req: TplReq): Promise<CmdResult>;
  // Λίστες άλλης μονάδας (ΦΡΟΥΡΑ σε λίστα, Εξοδούχοι/Αδειούχοι, θαλαμιζόμενοι): μοντέλο και δοκιμή· η αποθήκευση γίνεται με την εντολή adaptTpl
  listModel(form: FormKind, file?: string, sheet?: string): Promise<ListModel | Fail>;
  listTry(form: FormKind, req: ListReq): Promise<ListTryRes | Fail>;
  tplRestore(form: FormKind, req: TplReq): Promise<{ ok: true; file: string; applied: number } | Fail | null>;
  // «Χάρτης…» (Υπηρεσίες, cellMapEdit.ts): η εικόνα του φύλλου με τις προτάσεις, η δοκιμή του πρόχειρου με μια μέρα, η αποθήκευση (εντολή setCellMap)
  // ops: οι αλλαγές γραμμών του πρόχειρου· η εικόνα και τα κείμενα έρχονται όπως είναι το έντυπο μετά από αυτές
  mapModel(form: FormKind, o?: { file?: string; sheet?: string; phase?: string; ops?: RowOp[]; moveTo?: boolean; side?: boolean }): Promise<MapScreen | Fail>;   // moveTo: «Μετάφερε τον χάρτη σε αυτό το φύλλο» («Το αρχείο άλλαξε»)· side: το φύλλο sheet ως άλλο φύλλο του αρχείου (βήμα 5)
  mapTry(form: FormKind, req: MapTryReq): Promise<MapTried | Fail>;
  mapCopy(form: FormKind, o: { file?: string; sheet: string; ops: RowOp[] }): Promise<{ ok: true; file: string } | Fail | null>;   // «Αποθήκευση αντιγράφου ως…»: το έντυπο με τις αλλαγές του χάρτη σε νέο αρχείο (null = ο χρήστης ακύρωσε)
  mapSave(form: FormKind, req: MapSaveReq): Promise<CmdResult>;
  openPath(file: string): Promise<void>;
  printFile(file: string, sheet?: string | string[]): Promise<{ ok: true } | Fail>;   // προεπισκόπηση εκτύπωσης χωρίς Excel (sheet: τα φύλλα που τσεκάρονται)
  essoInfo(): Promise<EssoInfo>;
  essoDir(def?: string): Promise<string | null>;                 // διάλογος φακέλου (αρχείο ή φάκελος νέας ΕΣΣΟ)
  essoRoster(): Promise<ImportPreview | Fail | null>;           // το Δυναμολόγιο της νέας ΕΣΣΟ (προεπισκόπηση, χωρίς εισαγωγή)
  essoStart(o: EssoStart): Promise<EssoResult>;
  essoPick(): Promise<EssoArchiveInfo | Fail | null>;            // διάλεξε φάκελο αρχείου ΕΣΣΟ για επαναφορά
  essoRestore(dir: string): Promise<{ ok: true } | Fail>;        // επαναφορά και επανεκκίνηση
  essoOpen(dir: string): Promise<void>;
  // Έντυπα (file: όνομα αρχείου στον φάκελο «Πρότυπα εντύπων»)
  repUpload(kind: RepKind): Promise<{ ok: true; tpl: RepTpl; insp: TplInspect } | Fail | null>;
  repInspect(file: string, kind: RepKind, sheet?: string, head?: number): Promise<TplInspect | Fail>;
  repBuild(o: BuildOpts, kind: RepKind, file?: string): Promise<({ ok: true; file: string; mtime: number } & BuiltOut) | Fail>;
  repPreview(src: RepSource, r: Report, ids: (number | string)[], date: ISODate, raw?: boolean, opts?: { sample?: number }): Promise<RepPreview | Fail>;
  layoutPreview(q: LayoutReq): Promise<LayoutPv | Fail>;
  formPreview(q: FormPvReq): Promise<FormPv | Fail>;
  // out 'sheet': γράφει φύλλο στο Δυναμολόγιο/άλλο Excel· confirm: φύλλα με ίδιο όνομα που δεν έφτιαξε το έντυπο (ξανά με force)
  repRun(r: Report, file: string, ids: (number | string)[], date: ISODate, print?: boolean, force?: boolean, opts?: { quiet?: boolean; again?: boolean; headId?: string }): Promise<RepRunResult>;
  repHist(id: string): Promise<RepHistEntry[]>;   // ιστορικό εκδόσεων: τα 10 τελευταία, νεότερο πρώτο
  repTimes(id: string): Promise<Record<string, number>>;   // τυχαίοι: πόσες φορές βγήκε ο καθένας σε αυτό το έντυπο σε αυτή την ΕΣΣΟ
  repPickFile(): Promise<string | null>;
  repOpenTpl(file: string): Promise<void>;
  repFiles(files: string[]): Promise<Record<string, TplFile>>;
  repLast(): Promise<Record<string, string>>;   // πότε βγήκε τελευταία φορά κάθε έντυπο (id → «2026-10-19 09:12»)
}
declare global { interface Window { api: Api } }
