// Browser-only development API (no Electron): same rules, data in memory, made-up names.
// Purpose: `mockApi()` gives `window.api` when the renderer runs in a plain browser (dev, UI screenshots, tests).
// Does NOT: write files, talk to the main process or ship in the Electron app (main.ts imports it only without `window.api`).
// Owner layer: renderer/shared/api. Why: screens and tests need an Api with realistic data and no Electron.
// Covering test: test/screens-main.test.ts, test/screens-dialogs-*.test.ts (they render the app on this Api).
import { apply, type Command } from '../../../shared/commands';
import { emptyState, type AppState, type AuditEntry, type Person } from '../../../shared/domain';
import { addDays, nowHM, nowMin, today } from '../../../shared/dates';
import { fillDay } from '../../../shared/rules';
import { mockRooms } from './roomPlansMock';
import { mockMerged, mockMirror, mockOrgRows, mockPool, orgMock } from './orgMock';
import { repOfficesMock } from './repOfficesMock';
import { mockTableRun, mockTableWho, mockViewCmd } from './tableviewMock';
import { guardApi } from '../../../shared/ipc/guard';
import type { Api, CmdResult, DirTarget, FormPv, FormPvReq, SourceBook, UpdInfo } from '../../../shared/api';
import type { RawSheet } from '../../../shared/roster';
import { KIND, ambiguousLines, describeSets, detectTables, diffStatuses, hkaiMapOf, parseStatuses, planSource, type ListKind, type SourceBinding } from '../../../shared/sources';
import { preflight, hasErrors } from '../../../shared/preflight';
import { blankFill, blankN, blankTags, byIds, cellValue, fieldOf, fieldValue, metricFn, moreRows, rowsOf, stNewCols, type BuildCol, type BuildOpts, type ColOpts, type Report } from '../../../shared/reports';
import { PV_PAGES, cutSample } from '../../../shared/repPage';
import { atOf, evalTables, rowText } from '../../../shared/values';
import { MAIN, bandsOf } from '../../../shared/repBands';
import { LAYOUT_SHEETS, type Block } from '../../../shared/layout';
import { sigsSaved } from '../../../shared/sigs';
import { rankTxt } from '../../../shared/ranks';

const SUR = ['ΔΟΚΙΜΙΟΣ', 'ΠΑΡΑΔΕΙΓΜΑΤΑΚΗΣ', 'ΥΠΟΘΕΤΙΔΗΣ', 'ΦΑΝΤΑΣΙΟΣ', 'ΠΛΑΣΜΑΤΙΚΟΣ', 'ΤΥΧΑΙΟΣ', 'ΑΓΝΩΣΤΟΠΟΥΛΟΣ', 'ΔΕΙΓΜΑΤΑΣ', 'ΕΙΚΟΝΙΚΟΣ', 'ΠΡΟΣΩΡΙΝΟΣ'];
const FIRST = ['ΑΛΦΑΣ', 'ΒΗΤΑΣ', 'ΓΑΜΜΑΣ', 'ΔΕΛΤΑΣ', 'ΕΨΙΛΟΝ', 'ΖΗΤΑΣ', 'ΘΗΤΑΣ', 'ΚΑΠΠΑΣ'];

const updM: UpdInfo = { version: '0.1.232', canApply: true, auto: true, lastCheck: Date.now(), lastOk: true, lastError: '', checking: false, avail: { version: '0.1.240', date: '2026-11-04', size: 1782000, setup: false, notes: ['ΦΡΟΥΡΑ: Α/Α των πινάκων «1ο», όχι «1Ο»', 'Επεξεργασία όλων των υπηρεσιών (Νούμερα × Άτομα)', 'Έντυπα: IBAN/ΑΜΚΑ/ΑΦΜ στήλες'] }, offer: false, phase: 'idle', step: 0, got: 0, total: 0, backup: 'ilh_04-11_1830_πριν-ενημέρωση-0.1.240.db', error: '', target: '0.1.240', readyVersion: '', prev: '0.1.231', releases: '' };
const updCbs = new Set<(i: UpdInfo) => void>();
const updMock = (): UpdInfo => ({ ...updM });
const updEmit = () => updCbs.forEach(f => f(updMock()));
function seed(): AppState {
  const s = emptyState();
  s.people = Array.from({ length: 120 }, (_, i): Person => ({
    id: i + 1, rank: i % 23 === 4 ? 'ΛΧΙΑΣ' : i % 9 === 2 ? 'ΔΝΕΑΣ' : 'ΣΤΡ', ...(i % 23 === 4 ? { origin: 'ΕΠΟΠ' } : {}), spec: ['ΤΘ', 'ΤΧ', 'ΔΒ', 'ΠΖ'][i % 4],
    last: SUR[i % SUR.length] + (i >= SUR.length ? ' ' + String.fromCharCode(913 + Math.floor(i / SUR.length)) : ''), first: FIRST[(i * 3) % FIRST.length], father: 'ΠΑΤΕΡΑΣ',
    asm: String(100000 + i * 37), phone: '6900' + String(100000 + i * 7919).slice(0, 6), room: (i % 8) + 1,
    si: i % 17 === 3 ? 'Ι3 ΑΟΠΛΟ' : i % 13 === 5 ? 'Ι4' : 'Ι1', post: i === 8 ? 'ΚΨΜ' : i === 50 ? 'ΙΑΤΡΟΣ ΣΤΕΠ' : null,
    role: i % 15 === 0 ? 'ΘΑΛΑΜΑΡΧΗΣ' : null, essos: '2026 Γ΄', attached: false, active: true, notes: ''
  }));
  // weapon numbers: a few without one, one duplicate, one unarmed (Ι4) with a weapon
  s.people.forEach((p, i) => { if (i % 19 !== 6 && !(i % 13 === 5 && i !== 18)) p.weapon = String(4810000 + i * 137); });
  s.people[30].weapon = s.people[32].weapon;
  s.people.forEach((p, i) => { if (p.weapon && i % 4 !== 3) p.wtype = 'G3A3'; if (p.weapon && i < 24) { p.rack = i < 12 ? 'Ε' : 'Δ'; if (i !== 7) p.wpos = String(i % 12 + 1); } });
  s.people[5].rack = 'Ε'; s.people[5].wpos = '3';   // same seat as the 2nd; the 7th has a rack but no seat
  const t = today(); let n = 0; const id = () => 'm' + ++n;
  const st = (pid: number, type: any, a: number, b: number, extra: any = {}) => ({ id: id(), pid, type, from: addDays(t, a), to: addDays(t, b), ...extra });
  s.statuses = [st(5, 'LEAVE', -3, 0), st(10, 'LEAVE', -4, 2), st(12, 'SICK', -1, 2), st(47, 'NOS', -2, 3), st(18, 'EY', 0, 0), st(21, 'EA', -5, 4), st(44, 'EO', -10, 20), st(52, 'EA', -3, 0, { open: true }),
    st(27, 'PUN', -2, 3, { kind: 'Περιορισμός' }), st(88, 'PUN', 1, 5, { kind: 'Περιορισμός', pending: true, on: t, by: 'ΛΧΙΑ ΔΟΚΙΜΙΟ', reason: 'απουσίασε από το προσκλητήριο' }), st(23, 'OUT', 0, 0), st(24, 'OUT', 0, 0), st(25, 'DN', 0, 0), st(26, 'DN', -1, -1), st(28, 'HON', -1, 1), st(31, 'DN', 0, 0), st(15, 'EA', -6, -1),
    // restricted: one is removed from the present (ΗΚΑΙ «Υπηρεσία»), the other stays present and gets an out
    st(60, 'KOL', -1, 2, { note: 'Υπηρεσία ΣΤΕΠ', minus: true, hkCol: 'yp', noOut: true }), st(62, 'KOL', -1, 1, { note: 'Συνοδεία σε νοσοκομείο' })];
  s.requests = [{ id: id(), pid: 33, date: t, text: 'μετάθεση στην 2η ΕΠΧΙΑ' }, { id: id(), pid: 61, date: t, text: 'για οικογενειακούς λόγους', leave: { type: 'LEAVE', kind: 'Κανονική', from: addDays(t, 1), to: addDays(t, 3) } }];
  s.people[99] = { ...s.people[99], active: false, outOn: t, notes: 'μετάθεση στο 2ο ΣΠ' };
  // cadre with made-up names and ΗΚΑΙ statuses («Στελέχη» card)
  s.cadreList = [['ΙΛΧΟΣ', 'Ίλαρχοι', 'ΥΠΟΘΕΤΙΚΟΣ', 'ΓΙΑΝΝΗΣ', 'Διοικητής Ίλης'], ['ΑΝΘΛΓΟΣ', 'Ανθυπίλαρχοι-Ανθλγοι', 'ΔΟΚΙΜΑΚΗΣ', 'ΝΙΚΟΣ', 'Διοικητής ουλαμού'],
    ['ΑΛΧΙΑΣ', 'Αρχιλοχίες', 'ΠΑΡΑΔΕΙΓΜΑΤΑΣ', 'ΚΩΣΤΑΣ', 'Αρχιλοχίας'], ['ΕΠΧΙΑΣ', 'Επιλοχίες', 'ΔΕΙΓΜΑΤΙΔΗΣ', 'ΠΕΤΡΟΣ', 'Επιλοχίας'], ['ΛΧΙΑΣ', 'Λοχίες', 'ΤΥΧΑΙΟΥ', 'ΜΑΡΙΑ', 'Γραφείο']]
    .map(([rank, hk, last, first, role], i) => ({ id: 's' + i, rank, hk, last, first, role, spec: ['ΤΘ', 'ΠΖ', 'ΤΘ', 'ΔΒ', 'ΤΧ'][i], am: String(20450 + i * 113), phone: '69000000' + (10 + i), active: true }));
  // ΕΠΟΠ with duties in the month: enters the seats by hand only
  s.cadreList.push({ id: 's5', rank: 'ΣΤΡ', origin: 'ΕΠΟΠ', hk: 'ΕΠΟΠ Στρατιώτης', last: 'ΥΠΟΔΕΙΓΜΑΤΑΚΗΣ', first: 'ΛΕΩΝ', spec: 'ΠΖ', active: true, monthMax: 4, pid: -1 });
  s.cadreAbs = [{ id: id(), cid: 's1', kind: 'ka', from: addDays(t, -2), to: addDays(t, 3) }, { id: id(), cid: 's3', kind: 'yp', from: t, to: t }, { id: id(), cid: 's4', kind: 'ekp', from: addDays(t, 2), to: addDays(t, 9), note: 'Σχολείο' }];
  // ΦΡΟΥΡΑ ΣΠΕΝ: sentries (α/β parallel lines) and weapon guards «seat weapon», ΤΑΕ all day (armed duties per number)
  s.settings = { ...s.settings, phase: 'spen', blocksSpen: s.settings.blocksSpen.map(b => (b.id === 'op' || b.id === 'sk' ? { ...b, armWeapon: 'post' as const } : b)) };
  for (let i = -30; i <= 0; i++) s.guards = fillDay(s, addDays(t, i)).guards;
  // cadre on duty by hand (Michael, 26/10): the Λ/Υ sergeant today, the ΤΑΕ first sergeant with his weapon (OUTSIDE the number's hours)
  s.cadreList = s.cadreList.map(c => (c.id === 's2' ? { ...c, pid: -2 } : c.id === 's3' ? { ...c, pid: -3, wtype: 'G3A3', weapon: '4817777', rack: 'Ε', wpos: '30' } : c));
  s.guards = { ...s.guards, [t]: { ...(s.guards[t] || {}), ly: -2, tae: -3 } };
  // duties without a seat from the duty check (plain Θ or Μ) and old «previous duties» for the check after the upgrade
  s.dutyLog = { [addDays(t, -2)]: [{ pid: 40, kind: 'th' }, { pid: 41, kind: 'mg' }] };
  s.baseline = { 7: { th: 3, mg: 1, hol: 1 }, 19: { th: 2 } };
  // duties of the month written by hand (27/11)
  s.dutyHand = { [t.slice(0, 7)]: { 7: { on: t, n: { th: 2, mg: 1 }, hol: 1 }, 19: { on: t, n: { th: 1 } } } };
  // weapons outside the rack: three at ΕΚΠ since the morning, one under repair since yesterday, and one that came in
  s.weaponLog = [1, 2, 3].map(i => ({ id: id(), pid: s.people[i].id, weapon: s.people[i].weapon!, reason: 'ΕΚΠ', outDay: t, outTime: '07:40' }))
    .concat([{ id: id(), pid: s.people[11].id, weapon: s.people[11].weapon!, reason: 'ΕΠΙΣΚΕΥΗ', outDay: addDays(t, -1), outTime: '10:05', note: 'ΒΛΑΒΗ ΣΤΟΝ ΟΠΛΟΦΟΡΕΑ' } as any,
      { id: id(), pid: s.people[12].id, weapon: s.people[12].weapon!, reason: 'ΒΟΛΗ', outDay: t, outTime: '06:30', inDay: t, inTime: '11:20', inReason: 'ΛΗΞ ΒΟΛΗΣ' } as any]);
  // group ΒΟΛΗ since the morning (open) and the 3rd sentry (α) who also went to the range (stays OUTSIDE because of duty); the owner of the seat weapon has a number
  const g0 = s.guards[t] || {}; const owner = s.people.find(p => p.id === g0.op1); if (owner && !owner.weapon) owner.weapon = '4819999';
  const volley = [...s.people.slice(20, 30).filter(p => p.weapon && p.id !== g0.op1), ...s.people.filter(p => p.id === g0.sk3a && p.weapon)];
  s.weaponLog.push(...volley.map(p => ({ id: id(), pid: p.id, weapon: p.weapon!, reason: 'ΒΟΛΗ', outDay: t, outTime: '08:00' }) as any));
  // office notes: one general with a reminder that arrived, one for a soldier, one for a cadre member, one done
  s.notes = [
    { id: 'n1', text: 'Έλεγχος κλειδιών οπλοστασίου με τον υπαξιωματικό υπηρεσίας.', at: addDays(t, -4), rem: addDays(t, -2) },
    { id: 'n2', text: 'Ζήτησε να μην μπει ΣΚ αυτό τον μήνα. Να το δω πριν φτιάξω τη νέα ΦΡΟΥΡΑ.', at: addDays(t, -2), pids: [s.people[4].id], rem: t, star: true },
    { id: 'n3', text: 'Λείπει στο σεμινάριο 2–6 του επόμενου μήνα. Να μην μπει Υπεύθυνος.', at: addDays(t, -1), cids: ['s1'], rem: addDays(t, 5), star: true },
    { id: 'n4', text: 'Να ζητήσω νέα στρώματα για τον 2ο ουλαμό.', at: addDays(t, -3), rem: addDays(t, 3) },
    { id: 'n5', text: 'Παρουσιάστηκε με πονόλαιμο. Αν ξανασυμβεί να πάει ΚΕΠΙ.', at: addDays(t, -9), pids: [s.people[4].id, s.people[5].id] },
    { id: 'n6', text: 'Επιστροφή χαρτιών από το Στρατολογικό.', at: addDays(t, -20), pids: [s.people[6].id], done: addDays(t, -6) }
  ];
  Object.assign(s, mockRooms(s));
  return s;
}

// Made-up book with the structure of the Δυναμολόγιο (ΣΥΝΟΛΙΚΟ, ΤΙΜΩΡΗΜΕΝΟΙ, IATRIKA with 3 tables): fake names only
/** The preview of a form in the browser: there is no real file, one page with a note is enough. */
const fakeFormPv = (q: FormPvReq): FormPv => ({
  css: '',
  warnings: [],
  marks: [],
  ms: 0,
  sheets: [
    {
      name: 'δοκιμή',
      pages: 1,
      html: '<div class="pg" style="width:794px;height:240px;padding:24px;font:14px Arial">Δοκιμαστική προεπισκόπηση (' + q.kind + ' ' + q.date + '): το πραγματικό αρχείο φαίνεται μόνο στην εφαρμογή.</div>',
    },
  ],
});
// the browser mode has no Excel: one made-up card page
const cardPage = (n: number) =>
  '<div class="pg" style="width:794px;height:1123px;padding:60px;font:14px Arial;color:#000">' +
  '<h2 style="text-align:center">ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ</h2><p style="text-align:center">Δοκιμαστική σελίδα ' + n + ': το πραγματικό αρχείο φαίνεται μόνο στην εφαρμογή.</p>' +
  '<table style="width:100%;border-collapse:collapse">' +
  ['ΣΤΟΙΧΕΙΑ', 'ΑΔΕΙΕΣ', 'ΥΠΗΡΕΣΙΕΣ'].map((h) => '<tr><th style="text-align:left;border-bottom:1px solid #000;padding-top:18px">' + h + '</th></tr><tr><td style="border:1px solid #000;height:120px"></td></tr>').join('') +
  '</table></div>';
const roomMock: Pick<Api, 'roomPreview' | 'roomExport'> = {
  roomPreview: async (p) => ({ css: '', warnings: [], marks: [], ms: 0, sheets: [{ name: 'ΘΑΛΑΜΟΙ', pages: 1, html: cardPage(1).replace('ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ', 'ΘΑΛΑΜΟΙ: ' + p.what) }] }),
  roomExport: async (p, how) => ({ ok: true, file: '(δοκιμή) ΘΑΛΑΜΟΙ ' + p.what + '.' + (how === 'pdf' ? 'pdf' : 'xlsx'), warnings: [] }),
};
const fakeCardPv = (): FormPv => ({ css: '', warnings: [], marks: [], ms: 0, sheets: [{ name: 'ΚΑΡΤΕΛΑ', pages: 2, html: cardPage(1) + cardPage(2) }] });
function fakeBook(s: AppState): SourceBook {
  const head = ['Α/Α', 'Βαθμός', 'Ο/Σ', 'Επώνυμο', 'Όνομα', 'Πατρώνυμο', 'ΑΣΜ', 'Τηλέφωνο', 'Θάλαμος'];
  const pr = (p: AppState['people'][number], i: number) => [i + 1, rankTxt(p), p.spec, p.last, p.first, p.father, p.asm || null, p.phone || null, p.room];
  const D = (iso: string) => new Date(iso + 'T00:00:00Z');
  const ppl = s.people.slice(0, 60);
  const sheets: RawSheet[] = [
    { name: 'ΣΥΝΟΛΙΚΟ', rows: [['ΔΥΝΑΜΟΛΟΓΙΟ Β\' ΕΣΣΟ 2026'], ['ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ 4ης ΙΛΗΣ'], [...head, 'Σ.Ι', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'], ...ppl.map((p, i) => [...pr(p, i), i % 9 === 0 ? 'Ι3 ΑΟΠΛΟ' : 'Ι1', p.role || null])] },
    { name: 'ΤΙΜΩΡΗΜΕΝΟΙ', rows: [['ΤΙΜΩΡΗΜΕΝΟΙ'], [...head, 'ΑΠΌ', 'ΕΩΣ', 'ΕΙΔΟΣ\nΠΟΙΝΗΣ'], [...pr(ppl[3], 0), D(addDays(today(), -1)), D(addDays(today(), 2)), 'ΠΕΡΙΟΡΙΣΜΟΣ'], [2], [3]] },
    { name: 'IATRIKA', rows: [['ΕΙΣΑΓΩΓΕΣ ΝΟΣΟΚΟΜΕΙΟ-ΑΝ.ΑΔ.'], [...head, 'Εισαγωγή', 'ΕΙΣ', 'ΕΞ', 'Παρατηρήσεις'], [1, 'ΣΤΡ'], [], ['ΕΙΣΑΓΩΓΕΣ ΣΤΕΠ'], [...head, 'ΕΙΣ', 'ΕΞ', 'Παρατηρήσεις'], [...pr(ppl[7], 0), D(addDays(today(), -2)), D(addDays(today(), -1))], [], [], ['ΕΑ-ΕΥ'],
      [...head, 'ΕΑ-ΕΥ', 'ΑΠΌ', 'ΕΩΣ', 'Παρατηρήσεις'], [...pr(ppl[10], 0), 'ΕΑ', D(addDays(today(), -3)), D(addDays(today(), 4)), 'ΓΟΝΑΤΟ'], [...pr(ppl[11], 1), 'ΕΛ ΑΡΒ', D(addDays(today(), -1)), D(addDays(today(), 6)), ''],
      [2, 'ΣΤΡ', 'ΠΖ', 'ΚΑΝΕΝΑΣ', 'ΑΓΝΩΣΤΟΣ', '', null, null, 3, 'ΕΥ', D(today()), D(addDays(today(), 1)), '']] },
    { name: 'ΠΟΣΤΑ', rows: [['ΠΟΣΤΑ'], [...head, 'Πόστο'], [...pr(ppl[20], 0), 'ΚΨΜ'], [...pr(ppl[21], 1), 'ΙΑΤΡΟΣ ΣΤΕΠ'], [...pr(ppl[22], 2), 'ΓΡΑΦΕΙΟ']] },
    { name: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ', rows: [['ΕΚΤΟΣ ΔΥΝΑΜΗΣ'], [...head, 'ΠΑΡΑΤΗΡΗΣΕΙΣ'], [...pr(ppl[30], 0), 'ΑΝΑΒΟΛΗ'], [...pr(ppl[31], 1), 'ΑΠΟΣΠΑΣΗ']] },
    { name: 'ΔΥΝΑΤΟΤΗΤΑ', rows: [['ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΠΑΤΡΩΝΥΜΟ', 'ΘΑΛΑΜΟΦΥΛΑΚΑΣ', 'ΟΠΛΟΦΥΛΑΚΑΣ', 'ΜΑΓΕΙΡΙΑ', 'ΣΚΟΠΙΑ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'],
      ...ppl.slice(40, 46).map((p, i) => [p.last, p.first, p.father, null, i === 2 ? '-' : null, i % 2 ? '-' : null, '-', i < 3 ? 'ΛΟΓΩ Ι' : null])] },
    (() => {
      const prev = addDays(today().slice(0, 8) + '01', -1); const ym = prev.slice(0, 7); const nd = +prev.slice(8);
      const mon = ['ΙΑΝΟΥΑΡΙΟΥ', 'ΦΕΒΡΟΥΑΡΙΟΥ', 'ΜΑΡΤΙΟΥ', 'ΑΠΡΙΛΙΟΥ', 'ΜΑΪΟΥ', 'ΙΟΥΝΙΟΥ', 'ΙΟΥΛΙΟΥ', 'ΑΥΓΟΥΣΤΟΥ', 'ΣΕΠΤΕΜΒΡΙΟΥ', 'ΟΚΤΩΒΡΙΟΥ', 'ΝΟΕΜΒΡΙΟΥ', 'ΔΕΚΕΜΒΡΙΟΥ'][+ym.slice(5) - 1];
      const days = Array.from({ length: nd }, (_, i) => i + 1);
      return { name: 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ', rows: [['ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + mon + ' ' + ym.slice(0, 4)], ['Α/Α', 'ΒΘΜ', 'Ο-Σ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΘΑΛΑΜΟΣ', 'ΑΡΓΕΙΑ', 'ΚΑΘΗΜΕΡΙΝΗ', 'ΣΥΝΟΛΟ', ...days.map(String)],
        ...ppl.map((p, i) => [i + 1, rankTxt(p), p.spec, p.last, p.first, p.room, null, null, null, ...days.map(d => ((d * 7 + i) % 13 === 0 ? (i % 3 ? 'Θ' + ((d + i) % 4 + 1) + 'α' : 'Θ') : (d * 5 + i) % 17 === 0 ? (i % 2 ? 'Μ' + ((d + i) % 5 + 1) : 'Μ') : null))])] };
    })()
  ];
  return { ok: true, file: 'C:\\Γραφείο\\ΔΥΝΑΜΟΛΟΓΙΟ Β ΕΣΣΟ 2026.xlsm', name: 'ΔΥΝΑΜΟΛΟΓΙΟ Β ΕΣΣΟ 2026.xlsm', mtime: 0, size: 0, sheets, hits: detectTables(sheets) };
}

// The browser cannot read files: every file picker says so, and no picture is found.
const noFileMsg = 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.';
const noFiles: Pick<Api, 'pickHdTpl' | 'saveHdTpl' | 'pickRoster' | 'pickImage' | 'readImage'> = {
  pickHdTpl: async () => ({ ok: false, error: noFileMsg }),
  saveHdTpl: async () => ({ ok: false, error: noFileMsg }),
  pickRoster: async () => ({ ok: false, error: noFileMsg }),
  pickImage: async () => ({ ok: false, error: noFileMsg }),
  readImage: async () => null,
};

// The three cadre Excel exports (the list of the day, the leave balances, the monthly leave plan) always «work».
const assetExports: Pick<Api, 'exportAssets' | 'exportVehicles' | 'exportMonthCal'> = {
  exportMonthCal: async ym => ({ ok: true, file: '(δοκιμή) ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ ' + ym + '.xlsx', warnings: [] }),
  exportAssets: async () => ({ ok: true, file: '(δοκιμή) ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ.xlsx', warnings: [] }),
  exportVehicles: async () => ({ ok: true, file: '(δοκιμή) ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ.xlsx', warnings: [] }),
};
const cadreExports: Pick<
  Api,
  'exportCadre' | 'exportCadreLeave' | 'exportCadrePlan' | 'exportCadreDuty' | 'exportDutyTotals'
> = {
  exportDutyTotals: async who => ({ ok: true, file: '(δοκιμή) ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ' + (who === 'cadre' ? 'ΣΤΕΛΕΧΩΝ' : 'ΣΤΡΑΤΙΩΤΩΝ') + '.xlsx', warnings: [] }),
  exportCadreLeave: async year => ({ ok: true, file: '(δοκιμή) ΑΔΕΙΕΣ-ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ ' + year + '.xlsx', warnings: [] }),
  exportCadrePlan: async ym => ({ ok: true, file: '(δοκιμή) ΠΡΟΓΡΑΜΜΑ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ ' + ym + '.xlsx', warnings: [] }),
  exportCadreDuty: async ym => ({ ok: true, file: '(δοκιμή) ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ ' + ym + '.xlsx', warnings: [] }),
  exportCadre: async date => ({ ok: true, file: '(δοκιμή) ΔΥΝΑΜΙΚΟ ΣΤΕΛΕΧΩΝ ' + date + '.xlsx', warnings: [] }),
};

const tplMock: Pick<Api, 'tplModel' | 'tplTry' | 'tplSave' | 'tplRestore' | 'listModel' | 'listTry'> = {
  tplModel: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
  tplTry: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
  tplSave: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γράφονται αρχεία.' }),
  tplRestore: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γράφονται αρχεία.' }),
  listModel: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
  listTry: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
};
const backupsMock: Pick<Api, 'listBackups' | 'restoreBackup' | 'restorePlan' | 'restoreSeen'> = {
  listBackups: async () => [{ name: 'ilh_' + today() + '_090000_ημερήσιο.db', day: today(), time: '09:00', label: 'ημερήσιο', size: 123456 }],
  restoreBackup: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γίνεται επαναφορά.' }),
  restorePlan: async () => ({ ok: true, days: 2, actions: 14 }),
  restoreSeen: async () => {},
};
const mapMock: Pick<Api, 'mapModel' | 'mapTry' | 'mapSave' | 'mapCopy'> = {
  mapModel: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
  mapTry: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
  mapSave: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γράφονται αρχεία.' }),
  mapCopy: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γράφονται αρχεία.' }),
};

// the preview of a form: every cell has an address, as in the picture of main (the form page finds a column by it);
// a table per 500 rows
const pvRef = (k: number, ci: number, row: number) => String.fromCharCode(65 + ci) + (k * 500 + 7 + row);

/** The same guard as the preload (shared/ipc/guard.ts), so browser mode behaves like Electron. */
function withGuard(raw: Omit<Api, 'guard' | 'setZoom'>): Api {
  let guarded = false;
  const methods = guardApi(raw as unknown as Record<string, (...a: never[]) => unknown>, () => guarded);
  return {
    ...methods,
    guard: (on: boolean) => { guarded = !!on; },
    // browser mode has no webFrame: CSS zoom on the root is the nearest thing (ds:local, screen tests)
    setZoom: (factor: number) => { document.documentElement.style?.setProperty?.('zoom', String(factor)); },
  } as unknown as Api;
}

export function mockApi(): Api {
  let state = seed(); let seq = 0; const audit: AuditEntry[] = []; const undo: { id: number; prev: AppState }[] = [];
  const setDirMock = (t: DirTarget, d: string | undefined) => {
    const st = state.settings;
    if (t === 'output') state = { ...state, settings: { ...st, outputDir: d || '' } };
    else if ('form' in t) state = { ...state, settings: { ...st, forms: { ...(st.forms || {}), [t.form]: { ...(st.forms?.[t.form] || {}), dir: d } } } };
    else { const n = { ...(st.newDirs || {}) }; if (d) n[t.kind] = d; else delete n[t.kind]; state = { ...state, settings: { ...st, newDirs: n } }; }
  };
  const res = (text: string): CmdResult => ({ ok: true, changes: state, newAudit: [], audit: [...audit], text });
  return withGuard({
    boot: async () => ({ state, audit, dataDir: '(δοκιμή)', outputDir: '(δοκιμή)', templatesDir: '(δοκιμή)', version: 'dev', lastUsb: null, seenUntil: 0, sessionStart: audit.length ? audit[0].id : 0, templates: [
      { id: 'froura', name: 'Κατάσταση υπηρεσιών (ΦΡΟΥΡΑ ΣΒΕΝ)', file: 'froura.xlsx', ok: true, custom: false },
      { id: 'froura', name: 'Κατάσταση υπηρεσιών (ΦΡΟΥΡΑ ΣΠΕΝ)', file: 'froura-spen.xlsx', ok: true, custom: false },
      { id: 'hkai', name: 'ΗΚΑΙ (μπροστινο, πισω)', file: 'hkai.xlsx', ok: true, custom: false },
      { id: 'outs', name: 'Εξοδούχοι / Παραμένοντες', file: 'exodouxoi.xlsx', ok: true, custom: false },
      { id: 'check', name: 'Έλεγχος υπηρεσιών (μηνιαίο πλέγμα)', file: 'δημιουργείται από την εφαρμογή', ok: true, custom: false }] }),
    run: async (cmd: Command) => {
      try {
        const r = apply(state, cmd, { today: today(), newId: () => 'x' + ++seq });
        const prev = state; state = r.state;
        if (r.text) { const e: AuditEntry = { id: ++seq, at: nowHM(), day: today(), text: r.text, files: r.files, source: r.source || 'app', undoable: r.undoable !== false, undone: false }; audit.unshift(e); if (e.undoable) undo.push({ id: e.id, prev }); }
        return res(r.text);
      } catch (e: any) { return { ok: false, error: e.message }; }
    },
    sync: async () => res(''),
    dayCheck: async () => res(''),
    undo: async id => {
      const u = undo[undo.length - 1]; if (!u) return { ok: false, error: 'Δεν υπάρχει κάτι για αναίρεση' };
      if (typeof id === 'number' && u.id !== id) return { ok: false, error: 'Έγινε άλλη ενέργεια μετά από αυτή, οπότε δεν αναιρείται από εδώ.' };
      undo.pop();
      state = u.prev; const e = audit.find(x => x.id === u.id); if (e) e.undone = true; return res('Αναιρέθηκε');
    },
    exportFile: async (kind, date, opts) => {
      const checks = preflight(kind, state, date);
      if (hasErrors(checks)) return { ok: false, error: 'Ο προέλεγχος βρήκε λάθη', checks };
      if (checks.length && !opts?.ack) return { ok: false, error: 'Θέλει επιβεβαίωση', checks, needAck: true };
      return { ok: true, file: '(δοκιμή) ' + kind + ' ' + date + '.xlsx', warnings: [] };
    },
    exportWeapons: async date => ({ ok: true, file: '(δοκιμή) ΟΠΛΙΣΜΟΣ ' + date + '.xlsx', warnings: [] }),
    ...cadreExports, ...assetExports,
    exportLists: async date => ({ ok: true, file: '(δοκιμή) ΔΥΝΑΜΟΛΟΓΙΟ ΚΑΤΑΣΤΑΣΕΙΣ ' + date + '.xlsx', warnings: [] }),
    exportHd: async req => ({ ok: true, file: '(δοκιμή) ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ' + req.date + '.docx', warnings: [] }),
    exportImer: async req => ({ ok: true, file: '(δοκιμή) ΗΜΕΡΟΛΟΓΙΟ ΚΩΛΥΟΜΕΝΩΝ ' + req.from + '.xlsx', warnings: [] }),
    exportRoster: async date => ({ ok: true, file: '(δοκιμή) ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ ' + date + '.xlsx', warnings: [] }),
    applyRoster: async () => ({ ok: false, error: 'δοκιμή' }),
    ...noFiles,
    backup: async () => ({ ok: true, file: '(δοκιμή)' }),
    openFolder: async () => {},
    chooseOutputDir: async () => null,
    dirChoose: async t => { const d = 'D:\\Δοκιμή\\' + (t === 'output' ? 'Γενικός' : 'form' in t ? t.form : t.kind); setDirMock(t, d); return res(''); },
    dirReset: async t => { setDirMock(t, undefined); return res(''); },
    dirOpen: async () => '', dirPick: async () => null,
    diag: async () => ({ startupMs: 0, procs: [{ type: 'Browser', kb: 0, cpu: 0 }], gpuDisabled: false, versions: { electron: '—', chrome: navigator.userAgent.match(/Chrome\/([\d.]+)/)?.[1] || '—', node: '—' }, dbKb: 0, people: state.people.length, statuses: state.statuses.length, guardDays: Object.keys(state.guards).length, dataDir: '(δοκιμή)', backups: 1, writes: [], worker: false }),
    // update: in the browser it shows a made-up new version and downloads nothing
    updInfo: async () => updMock(),
    updCheck: async () => { updM.lastCheck = Date.now(); updM.lastOk = true; return updMock(); },
    updAuto: async on => { updM.auto = on; return updMock(); },
    updStart: async () => { updM.phase = 'working'; updM.step = 2; updM.total = 1782000; for (let i = 1; i <= 10; i++) { updM.got = Math.round(updM.total * i / 10); updEmit(); await new Promise(r => setTimeout(r, 250)); if (updM.phase !== 'working') return; } updM.phase = 'ready'; updM.readyVersion = '0.1.240'; updEmit(); },
    updCancel: async () => { updM.phase = 'idle'; updM.step = 0; updEmit(); },
    updSeen: async () => { updM.offer = false; updEmit(); },
    updSkip: async () => { updM.avail = null; updM.offer = false; updEmit(); },
    updRestart: async () => {},
    updFile: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    updRollback: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γίνεται επιστροφή.' }),
    updOpenReleases: async () => {},
    onUpdate: cb => { updCbs.add(cb); return () => { updCbs.delete(cb); }; },
    setGpu: async () => {},
    usbCopy: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γράφονται αρχεία.' }),
    importBackup: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    // Excel files: a made-up Δυναμολόγιο from the fake people, to try the matching in the browser
    srcPick: async () => fakeBook(state),
    srcRead: async () => fakeBook(state), wpnPick: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    srcSave: async (kind, b) => { const sources = { ...(state.settings.sources || {}) }; if (b) sources[kind] = b; else delete sources[kind]; state = { ...state, settings: { ...state.settings, sources } }; return res(''); },
    srcKeys: async () => ({ keys: [], base: {} }),
    srcApply: async (kind, b, cmd) => {
      state = { ...state, settings: { ...state.settings, sources: { ...(state.settings.sources || {}), [kind]: b } } };
      const r = apply(state, cmd, { today: today(), newId: () => 'x' + ++seq }); state = r.state; return res(r.text || 'Δεν βρέθηκε κάτι νέο');
    },
    srcImport: async (kind, b, choices) => {
      const book = fakeBook(state); const sh = book.sheets.find(x => x.name === b.sheet)!;
      const d = diffStatuses(kind, state, parseStatuses(kind, sh, b, state.people, today(), state.settings.lists), b, choices);
      state = { ...state, settings: { ...state.settings, sources: { ...(state.settings.sources || {}), [kind]: b } } };
      const r = apply(state, { t: 'importRecords', adds: d.add, updates: d.update, source: book.name, what: KIND[kind].label.toLowerCase() }, { today: today(), newId: () => 'x' + ++seq });
      state = r.state; return res(r.text || 'Δεν βρέθηκε κάτι νέο');
    },
    srcPeople: async () => ({ ok: false, error: 'Στη δοκιμή στον browser η εισαγωγή προσωπικού δεν γίνεται.' }),
    srcPlan: async kind => {
      const b = state.settings.sources?.[kind]; if (!b) return { ok: false, error: 'Δεν έχει οριστεί αρχείο' };
      const book = fakeBook(state); const sh = book.sheets.find(x => x.name === b.sheet) || { name: b.sheet, rows: [] };
      const plan = planSource(kind, sh, b, state, undefined, today());
      return { ok: true, file: b.file, create: false, lines: describeSets(kind, sh, b, plan.sets), total: plan.added + plan.changed + plan.cleared, foreign: plan.foreign, notFound: plan.notFound, ambiguous: ambiguousLines(sh, b, plan.ambiguous) };
    },
    srcWrite: async kind => ({ ok: true, text: 'Δοκιμή: δεν γράφτηκε αρχείο (' + kind + ')', file: '(δοκιμή)' }),
    srcNewFile: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γράφονται αρχεία.' }),
    srcStatus: async () => ({ sources: (Object.entries(state.settings.sources || {}) as [ListKind, SourceBinding][]).map(([kind, b]) => ({ kind, file: b.file, exists: true, changed: kind === 'medical', synced: true, at: today() + ' 09:12' })), forms: [] }),
    onSources: () => () => {},
    onBusy: () => () => {}, onRemote: () => () => {},
    formPick: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    formInfo: async f => ({ ok: true, file: f + '.xlsx', custom: false, sheets: f === 'hkai' ? ['μπροστινο', 'πισω'] : f === 'outs' ? ['ΕΞΟΔΟΥΧΟΙ', 'ΠΑΡΑΜΕΝΟΝΤΕΣ'] : ['ΦΡΟΥΡΑ ΣΒΕΝ'], sheet: f === 'hkai' ? 'μπροστινο' : f === 'outs' ? 'ΕΞΟΔΟΥΧΟΙ' : 'ΦΡΟΥΡΑ ΣΒΕΝ', sheet2: f === 'hkai' ? 'πισω' : f === 'outs' ? 'ΠΑΡΑΜΕΝΟΝΤΕΣ' : undefined, hkai: f === 'hkai' ? { map: hkaiMapOf(), found: 40, total: 40, missing: [] } : undefined }),
    formSave: async (f, b) => { const forms = { ...(state.settings.forms || {}) }; if (b) forms[f] = b; else delete forms[f]; state = { ...state, settings: { ...state.settings, forms } }; return res(''); },
    formDir: async () => null, ...tplMock, ...mapMock, ...backupsMock, ...orgMock, orgMirror: async id => mockMirror(state, id), orgMerged: async root => mockMerged(state, root), orgPool: async () => mockPool(state), orgRows: async (date, root) => mockOrgRows(state, date, root), tableRun: (scope, def, when) => mockTableRun(state, scope, def, when), tableWho: (scope, def, row, col, when) => mockTableWho(state, scope, def, row, col, when), viewCmd: async cmd => { const r = mockViewCmd(state, cmd, { today: today(), newId: () => 'x' + ++seq }); state = r.state; return r.answer; }, exportAnalysis: async (title, _p, date, _print) => ({ ok: true, file: '(δοκιμή) ΑΝΑΛΥΣΗ ' + title + ' ' + date + '.xlsx', warnings: [] }),
    openPath: async () => {},
    printFile: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν τυπώνονται αρχεία.' }),
    essoInfo: async () => ({ people: state.people.filter(p => p.active).length, files: (Object.entries(state.settings.sources || {}) as [ListKind, SourceBinding][]).map(([k, b]) => ({ label: KIND[k].label, file: b.file, exists: true })), outDirs: ['C:\\Έγγραφα\\Γραφείο Ίλης'], archiveRoot: 'C:\\Έγγραφα\\Γραφείο Ίλης\\Αρχείο ΕΣΣΟ', newRoot: 'C:\\Έγγραφα\\Γραφείο Ίλης', archives: [{ dir: 'C:\\Έγγραφα\\Γραφείο Ίλης\\Αρχείο ΕΣΣΟ\\Β΄ ΕΣΣΟ 2026 (έως 10-08-2026)', name: 'Β΄ ΕΣΣΟ 2026', at: '2026-08-10 09:12', people: 118, files: 2 }] }),
    essoDir: async () => 'D:\\USB', essoEndArchive: async (root: string, name: string) => ({ ok: true as const, dir: root + '\\' + name }),
    essoRoster: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    essoStart: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν ξεκινά νέα ΕΣΣΟ.' }),
    essoPick: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    essoRestore: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν γίνεται επαναφορά.' }),
    essoOpen: async () => {},
    // Forms: there is no Excel in the browser; the preview is a plain table with the data
    repUpload: async () => ({ ok: false, error: 'Στη δοκιμή στον browser δεν διαβάζονται αρχεία.' }),
    repInspect: async () => ({ ok: false, error: 'δοκιμή' }),
    repBuild: async (o: BuildOpts, kind) => ({ ok: true, file: crypto.randomUUID() + '.xlsx', mtime: Date.now(), sheet: 'ΚΑΤΑΣΤΑΣΗ', head: 7, cols: (o.nopeople && !(o.more || []).length ? [] : o.cols).map((c, i) => ({ c: i + 1, f: c.f, h: c.h || fieldOf(kind, c.f)?.head || '', o: c.o })), cells: [],
      ...(o.vals ? { vals: o.vals.map((v, i) => ({ id: v.id, c1: 1 + 6 * (i % 2), c2: 6 + 6 * (i % 2) })) } : {}),
      more: (o.more || []).map((t, j) => ({ id: t.id, head: 11 + j * 4, cols: t.cols.map((c, i) => ({ c: i + 1, f: c.f, h: c.h || fieldOf(t.kind, c.f)?.head || '', o: c.o })) })) }),
    // preview: plain tables (one per table of the form) in pages of 30 rows, with the same sample and counts as main
    repPreview: async (src, r: Report, ids, date, _raw, opts) => {
      type Col = { f: string; h?: string; text?: string; o?: ColOpts };
      const build = 'build' in src ? src.build : null;
      // «Κενός πίνακας»: the grid cells go into the columns (without Α/Α), as main puts them
      const gridCols = (cs: BuildCol[], t: { grid?: string[][]; nrows?: number; src?: "people" | "cadre" }): Col[] => { let gj = 0; return cs.map(c => { if (c.f === 'aa') return c; const j = gj++; return { ...c, o: { ...c.o, vals: (t.grid || []).slice(0, blankN(t.nrows, t.src)).map(row => row?.[j] ?? '') } }; }); };
      const cols1: Col[] = build ? (r.kind === 'blank' ? gridCols(build.cols, build) : build.cols) : r.cols;
      const sample = opts?.sample; const cut = <T>(x: T[]) => (sample == null ? x : cutSample(x, sample));
      const esc = (v: unknown) => String(v ?? '').replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]!));
      const extra = moreRows(state, { more: (r.more || []).map(m => ({ ...m, who: build?.more?.find(b => b.id === m.id)?.who ?? m.who, src: build?.more?.find(b => b.id === m.id)?.src ?? m.src })) }, date);
      const nop = !!build?.nopeople && !(build.more || []).length;   // value tables only
      const tabs = [{ title: build ? build.title : r.title || r.name, kind: r.kind, cols: nop ? [] : stNewCols(cols1, r.pick), rows: nop ? [] : r.kind === 'blank' && (build?.src ?? r.src) ? rowsOf(state, { ...r, src: build?.src ?? r.src, who: build?.who ?? r.who }, date).slice(0, ids.length) : byIds(state, r.kind, ids.slice(0, sample == null ? 40 : 2000), date, build?.who ?? r.who) },
        ...(build?.more || []).map((t, i) => ({ title: t.title, kind: t.kind, cols: stNewCols((t.kind === 'blank' ? gridCols(t.cols, t) : t.cols) as Col[], (r.more || []).find(m => m.id === t.id)?.pick), rows: extra[(r.more || []).findIndex(m => m.id === t.id)] || [] }))];
      const counts = tabs.map(t => ({ shown: cut(t.rows).length, total: t.rows.length }));
      const at = atOf(state, r.at, date, today(), nowMin()); const vo = evalTables(state, date, at, r.vals);
      const bx = blankTags(state, r, vo, metricFn(state, date, () => at, today()), k => cellValue(state, k, date, r, tabs[0].rows.length, ''), date);   // «Κενός πίνακας»: tags in the cells
      // each table (and each value table) is one piece; the bands (r.bands) put them one under the other or side by side
      const th = 'border:1px solid #333;background:#d9d9d9';
      const parts = new Map<string, { h: string; n: number }>();
      tabs.forEach((t, k) => {
        const nohead = k ? (build ? build.more![k - 1].nohead : (r.more || [])[k - 1]?.nohead) : build ? build.nohead : r.nohead;
        const ls = ['<tr><th colspan="' + Math.max(1, t.cols.length) + '" style="border:0;background:#fff;text-align:left">' + esc(t.title) + '</th></tr>', ...(nohead ? [] : ['<tr>' + t.cols.map((c, ci) => '<td data-a="' + pvRef(k, ci, 0) + '" style="' + th + ';font-weight:bold;text-align:center">' + esc(c.h) + '</td>').join('') + '</tr>'])];
        cut(t.rows).forEach((x, i) => ls.push('<tr>' + t.cols.map((c, ci) => '<td data-a="' + pvRef(k, ci, i + 1) + '" style="border:1px solid #333">' + esc(t.kind === 'blank' && c.f !== 'aa' && c.o?.vals?.[i]?.includes('{') ? blankFill(c.o.vals[i], bx).v : fieldValue(state, t.kind, x, c.f, i, date, c.text, c.o)) + '</td>').join('') + '</tr>'));
        parts.set(k ? build ? build.more![k - 1].id : (r.more || [])[k - 1]?.id : MAIN, { h: '<table class="mock" style="font:12px Calibri,Arial">' + ls.join('') + '</table>', n: ls.length });
      });
      // value tables: text on the left, number on the right
      for (const v of vo) {
        const ls = (v.title ? ['<tr><th colspan="2" style="' + th + ';text-align:left">' + esc(v.title) + '</th></tr>'] : []).concat(v.rows.map(x => '<tr><td style="border:1px solid #333;min-width:160px">' + esc(x.label) + '</td><td style="border:1px solid #333;text-align:right">' + esc(rowText(x)) + '</td></tr>'));
        parts.set(v.id, { h: '<table class="mock" style="font:12px Calibri,Arial">' + ls.join('') + '</table>', n: ls.length });
      }
      const bands = bandsOf([...parts.keys()], nop ? undefined : r.bands);
      const pages: string[] = []; let cur = '', used = 0;
      for (const b of bands) {
        const ps = b.map(id => parts.get(id)).filter(Boolean) as { h: string; n: number }[]; if (!ps.length) continue;
        const n = Math.max(...ps.map(x => x.n)) + 1;
        if (cur && used + n > 30) { pages.push(cur); cur = ''; used = 0; }
        cur += '<div style="display:flex;gap:16px;align-items:flex-start;margin-bottom:12px">' + ps.map(x => x.h).join('') + '</div>'; used += n;
      }
      if (cur || !pages.length) pages.push(cur);
      const wrap = (h: string) => '<div class="pg" style="width:794px;height:760px;padding:24px">' + h + '</div>';
      return { html: pages.slice(0, PV_PAGES).map(wrap).join(''), css: '', pages: pages.length || 1, ...(sample == null ? {} : { counts }) };
    },
    // Seats on paper: a fake 12×26-cell paper with a header, a date and signatures
    layoutPreview: async q => {
      const sheets = 'report' in q ? [{ key: 'main', label: q.report.name }] : LAYOUT_SHEETS[q.form];
      const sg = 'report' in q ? sigsSaved(state.settings, 'reports') : (q.sigs || sigsSaved(state.settings, q.form));
      return { css: '', warnings: [], sheets: sheets.map(x => {
        const mv = ('report' in q ? q.report.layout : q.layout?.[x.key]) || {};
        const base: Block[] = [{ id: 'head', r1: 1, c1: 10, r2: 3, c2: 12 }, { id: 'date', r1: 19, c1: 9, r2: 19, c2: 12 }, ...sg.map((_, i) => ({ id: 's' + i, r1: 21, c1: 1 + Math.floor(i * 12 / sg.length), r2: 22, c2: Math.floor((i + 1) * 12 / sg.length) }))];
        const blocks = base.map(b => { const m = mv[b.id] || [0, 0]; return { ...b, r1: b.r1 + m[0], r2: b.r2 + m[0], c1: b.c1 + m[1], c2: b.c2 + m[1] }; });
        const text = (b: Block, r: number) => b.id === 'head' ? state.settings.unit[r - b.r1] : b.id === 'date' ? state.settings.place + ', 20 ΟΚΤ 26' : (r === b.r1 ? sg[+b.id.slice(1)].art : sg[+b.id.slice(1)].title);
        let html = '<div class="pg" style="width:794px;height:700px;padding:40px"><table style="table-layout:fixed;width:714px">';
        for (let r = 1; r <= 30; r++) {
          html += '<tr style="height:20px">';
          for (let c = 1; c <= 12; c++) {
            const b = blocks.find(z => z.r1 <= r && r <= z.r2 && z.c1 === c);
            if (b) { html += '<td data-a="' + String.fromCharCode(64 + c) + r + '" colspan="' + (b.c2 - b.c1 + 1) + '" style="text-align:center;font:11px Arial">' + (text(b, r) || '') + '</td>'; c = b.c2; continue; }
            html += '<td data-a="' + String.fromCharCode(64 + c) + r + '" style="font:11px Arial">' + (r >= 6 && r <= 16 && c <= 8 ? r - 5 : '') + '</td>';
          }
          html += '</tr>';
        }
        return { key: x.key, sheet: x.label, blocks, html: html + '</table></div>', pages: 1 };
      }) };
    },
    ...roomMock, ...repOfficesMock, cardPreview: async () => fakeCardPv(), cardExport: async (_w, _p, how) => ({ ok: true, file: '(δοκιμή) ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ.' + (how === 'pdf' ? 'pdf' : 'xlsx'), warnings: [] }), formPreview: async q => fakeFormPv(q), repRun: async (r, _f, ids) => ({ ok: true, file: '(δοκιμή) ' + r.name + ' (' + ids.length + ').xlsx', warnings: [] }),
    repTimes: async () => ({}),
    repHist: async () => [],
    repPickFile: async () => null,
    repOpenTpl: async () => {},
    repFiles: async files => Object.fromEntries(files.map(f => [f, { exists: true, mtime: 0 }])),
    repLast: async () => ({})
  });
}
