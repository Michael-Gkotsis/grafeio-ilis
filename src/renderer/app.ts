// app/AppShell: πλοήγηση, συντομεύσεις, επίπεδα (dialogs/sheets), σύνδεση με το main process
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './errorBoundary';
import { html, cx, Badge, Caps, Button, Dialog, DiscardAsk, Icon, Kbd, Logo, Sheet, ToastProvider, useToast, useToastPrune } from './ui';
import { closeLeaveAsk, discardAll, requestLeave, saveAll, useLeaveAsk, usePendingList } from './pending';
import { FORM_PARAM } from '../shared/repPage';
import { StoreCtx, NavCtx, useStore, type StoreValue } from './store';
import { TodayScreen, RecordsScreen, StrengthScreen, HkaiScreen, HistoryScreen, CommandPalette } from './screens/other';
// Ρυθμίσεις και Διάγνωση φορτώνουν όταν τις ανοίξεις: λιγότερος κώδικας να διαβαστεί στο άνοιγμα της εφαρμογής
const TemplatesScreen = lazy(() => import('./screens/settings').then(m => ({ default: m.TemplatesScreen })));
const DiagScreen = lazy(() => import('./screens/diag').then(m => ({ default: m.DiagScreen })));
const ReportsScreen = lazy(() => import('./screens/reports').then(m => ({ default: m.ReportsScreen })));
const GuideScreen = lazy(() => import('./screens/guide').then(m => ({ default: m.GuideScreen })));
import { topicFor } from './guideTopic';
import { UpdateChip, UpdateDialog, useUpd, useUpdDialog } from './update';
import { CadreScreen, CadreSheet } from './screens/cadre';
import { PeopleScreen, PersonSheet, DeclareStatusDialog, BaselineReviewDialog, needsBaselineReview } from './screens/people';
import { GuardScreen, OutsScreen } from './screens/guard';
import { NoteDialog, NotesScreen } from './screens/notes';
import { WeaponsScreen } from './screens/weapons';
import { VehiclesScreen } from './screens/vehicles';
import { frouraEmpty } from './sheets';
import { ExportProvider, LegendDialog } from './common';
import { MapOpenCtx } from './mapOpen';
import { CellMapDialog } from './screens/cellMap';
import { HkMapDialog } from './screens/cellMapHk';
import type { FormKind } from '../shared/sources';
import { setRankNamesOn } from './rankName';
import { PrefsCtx, applyPrefs, load, loadPrefs, pushRecent, save, savePrefs, type Prefs, type PrefsValue } from './prefs';
import { clockChanged, onClockChange, useNowMin } from './clock';
import { DEFAULT_TZ, addDays, appVsOs, clockOf, clockShift, dm, dmy, dow, durLabel, osParts, today as todayFn, zoneLabel } from '../shared/dates';
import type { Boot, CmdResult, ExcelBusy } from '../shared/api';
import { DEFAULT_SETTINGS, isWaiting, noteNamesakes } from '../shared/domain';
import { dueCount } from '../shared/notes';
import { currentEssos } from '../shared/rosterLists';
import { appLogo, appTitle } from '../shared/brand';
import { essoPersonTxt } from '../shared/esso';
import { isUnit, essoRows } from '../shared/mode';
import { HK, setUnitKind } from '../shared/unit';
import type { Command } from '../shared/commands';
import { firstShown, hideNext, isShown } from './shown';

const SCREENS: Record<string, [string, any, any]> = {
  home: ['Σήμερα', Icon.home, TodayScreen], people: ['Στρατιώτες', Icon.people, PeopleScreen], cadre: ['Στελέχη', Icon.cadre, CadreScreen], guard: ['Υπηρεσίες', Icon.guard, GuardScreen],
  outs: ['Εξοδούχοι', Icon.out, OutsScreen], records: ['Ιατρικά', Icon.med, RecordsScreen], strength: ['Δύναμη', Icon.strength, StrengthScreen],
  hkai: ['ΗΚΑΙ', Icon.file, HkaiScreen], weapons: ['Οπλισμός', Icon.weapon, WeaponsScreen], vehicles: ['Οχήματα', Icon.vehicle, VehiclesScreen], reports: ['Έντυπα', Icon.print, ReportsScreen], notes: ['Σημειώσεις', Icon.notes, NotesScreen], history: ['Ιστορικό', Icon.history, HistoryScreen], templates: ['Ρυθμίσεις', Icon.gear, TemplatesScreen], guide: ['Οδηγός', Icon.help, GuideScreen],
  diag: ['Διάγνωση', Icon.gear, DiagScreen]   // κρυφή: Ctrl+Shift+D ή από την αναζήτηση
};
// το όνομα στο μενού: η ΗΚΑΙ λέγεται ΗΚΑΛ σε λόχο (Ρυθμίσεις › Μονάδα και έντυπα)
const screenName = (v: string) => (v === 'hkai' ? HK() : SCREENS[v][0]);
const NAV_MAIN = ['home', 'people', 'cadre', 'guard', 'outs', 'records', 'strength', 'hkai', 'weapons', 'vehicles', 'reports', 'notes'], NAV_MORE = ['templates'];   // ο Οδηγός: «?» πάνω δεξιά και F1, το Ιστορικό: κουμπί πάνω δεξιά (το μενού χωρά σε 1366×768 και με τις Σημειώσεις)
const NAV_ALL = [...NAV_MAIN.slice(0, 9), 'templates'];   // Alt+1 … Alt+9 το κύριο μενού με αυτή τη σειρά, Alt+0 οι Ρυθμίσεις· Έντυπα με Ctrl+E, Σημειώσεις: από το μενού, νέα σημείωση με Ctrl+Shift+N
// οθόνες με καρτέλες που από το μενού ανοίγουν πάντα στην πρώτη (Michael, 18/10: η ΗΚΑΙ προεπιλογή στο μενού ΗΚΑΙ)
const MENU_TAB: Record<string, string> = { hkai: 'hkTab', reports: FORM_PARAM };   // από το μενού: η ΗΚΑΙ ανοίγει στην πρώτη καρτέλα, τα Έντυπα στη λίστα (όχι στη σελίδα δημιουργίας)
const MOBILE_MAIN = ['home', 'people', 'guard', 'outs'], MOBILE_MORE = ['cadre', 'records', 'strength', 'hkai', 'weapons', 'vehicles', 'reports', 'notes', 'history', 'templates', 'guide'];

function useToday() {
  const [d, setD] = useState(todayFn());
  useEffect(() => { const t = setInterval(() => setD(todayFn()), 30000); const off = onClockChange(() => setD(todayFn())); return () => { clearInterval(t); off(); }; }, []);
  return d;
}

// Ρυθμίσεις εμφάνισης του PC. Το μενού «auto» είναι στενό σε οθόνες κάτω από 1200px.
function usePrefsState(): PrefsValue {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  setRankNamesOn(prefs.rankNames !== false);   // πριν αποδοθούν οι οθόνες (Michael, 4/11)
  const [narrow, setNarrow] = useState(() => window.innerWidth < 1500);
  useEffect(() => { applyPrefs(prefs); savePrefs(prefs); }, [prefs]);
  useEffect(() => {
    if (prefs.nav !== 'auto') return;
    const f = () => setNarrow(window.innerWidth < 1500);
    window.addEventListener('resize', f); return () => window.removeEventListener('resize', f);
  }, [prefs.nav]);
  const set = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs(p => ({ ...p, [k]: v })), []);
  const rail = prefs.nav === 'auto' ? narrow : prefs.nav === 'rail';
  return useMemo(() => ({ prefs, set, rail }), [prefs, set, rail]);
}

// Τι θυμάται κάθε οθόνη όταν γυρνάς από το μενού. Μετά από επανεκκίνηση: μόνο ουλαμός και ταξινόμηση του Προσωπικού.
type Route = { view: string; params: Record<string, any> };
const PEOPLE_KEY = 'grafeio.people', PEOPLE_KEEP = ['unit', 'sort'];
const pick = (o: Record<string, any>, keys: string[]) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const sameRoute = (a: Route, b: Route) => a.view === b.view && JSON.stringify(a.params) === JSON.stringify(b.params);

function Root({ boot: initial }: { boot: Boot }) {
  const toast = useToast();
  const [boot, setBoot] = useState(initial);
  const [state, setState] = useState(initial.state);
  const [audit, setAudit] = useState(initial.audit);
  noteNamesakes(state.people);   // πατρώνυμο στους συνονόματους, πριν αποδοθούν οι οθόνες
  clockOf(state.settings);       // ζώνη ώρας και διόρθωση, πριν χρησιμοποιηθεί το today()
  setUnitKind(state.settings);   // ΗΚΑΙ ή ΗΚΑΛ, Ίλη ή Λόχος στα κείμενα των οθονών
  const cur = useRef({ state: initial.state, audit: initial.audit });
  const today = useToday();
  useEffect(() => { clockChanged(); }, [state.settings.tz, state.settings.clockFix]);   // ισχύει αμέσως, χωρίς να περιμένει το ρολόι
  const refresh = useCallback(async () => { const b = await window.api.boot(); cur.current = { state: b.state, audit: b.audit }; setBoot(b); setState(b.state); setAudit(b.audit); }, []);
  // Ο main στέλνει μόνο ό,τι άλλαξε: τα υπόλοιπα κρατούν την ίδια αναφορά, άρα και τα ευρετήρια (rules.ts) και τα useMemo τους
  const merge = useCallback((r: Extract<CmdResult, { ok: true }>) => {
    const state = Object.keys(r.changes).length ? { ...cur.current.state, ...r.changes } : cur.current.state;   // τίποτα δεν άλλαξε: ούτε νέα απόδοση
    const audit = r.audit || (r.newAudit.length ? [...r.newAudit, ...cur.current.audit].slice(0, 300) : cur.current.audit);
    cur.current = { state, audit }; setState(state); setAudit(audit);
    return state;
  }, []);
  // όταν αλλάξει η μέρα (εφαρμογή ανοιχτή από χθες) ο main τρέχει τις εργασίες της μέρας (λήξεις, αντίγραφο) και στέλνει
  // μόνο ό,τι άλλαξε. Όχι στο πρώτο άνοιγμα: το boot μόλις ήρθε.
  const bootDay = useRef(today);
  useEffect(() => { if (today !== bootDay.current) { bootDay.current = ''; window.api.dayCheck().then(r => { if (r.ok) merge(r); }, () => refresh()); } }, [today]);   // eslint-disable-line react-hooks/exhaustive-deps
  const lastText = useRef('');
  const run = useCallback(async (cmd: Command, okText?: string | false) => {
    const r = await window.api.run(cmd);
    if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return null; }
    const next = merge(r); lastText.current = r.text || '';
    if (okText !== false && (okText || r.text)) toast({ text: okText || r.text });
    return next;
  }, [toast, merge]);
  // μία αναίρεση τη φορά (διπλό κλικ ή κρατημένο Ctrl+Z δεν αναιρούν δύο ενέργειες)
  const undoing = useRef(false);
  const undo = useCallback(async (id?: number) => {
    if (undoing.current) return; undoing.current = true;
    try {
      const r = await window.api.undo(id);
      if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
      merge(r); toast({ text: r.text });
    } finally { undoing.current = false; }
  }, [toast, merge]);
  const undoMark = useCallback(() => {
    const id = cur.current.audit.find(a => a.undoable && !a.undone)?.id ?? -1;
    return { label: 'Αναίρεση', fn: () => { undo(id); }, undoId: id };
  }, [undo]);
  const sync = useCallback(async () => { const r = await window.api.sync(); if (r.ok) merge(r); }, [merge]);
  const store = useMemo<StoreValue>(() => ({ state, audit, boot, today, tomorrow: addDays(today, 1), run, undo, undoMark, refresh, sync, lastText: () => lastText.current }), [state, audit, boot, today, run, undo, undoMark, refresh, sync]);
  return html`<${StoreCtx.Provider} value=${store}><${Shell}/><//>`;
}

function Shell() {
  const { state, audit, today, tomorrow, undo, boot, run } = useStore(); const toast = useToast();
  const nm = useNowMin(); const hm = String(Math.floor(nm / 60)).padStart(2, '0') + ':' + String(nm % 60).padStart(2, '0');
  // επεξήγηση της ώρας: ζώνη, διόρθωση και, αν διαφέρει, η ώρα των Windows
  const clockTip = useMemo(() => {
    const st = state.settings, fx = clockShift(), vs = appVsOs(), os = osParts();
    return 'Η ώρα της εφαρμογής (' + zoneLabel(st.tz || DEFAULT_TZ) + (fx ? ' · διόρθωση ' + (fx > 0 ? '+' : '−') + Math.abs(fx) + '′' : '') + '). Με αυτήν μετρούν η ΗΚΑΙ των 08:00, οι έξοδοι και οι επιστροφές. Κλικ: Ρυθμίσεις › Ώρα και ζώνη ώρας'
      + (Math.abs(vs) >= 1 ? ' Τα Windows δείχνουν ' + String(os.h).padStart(2, '0') + ':' + String(os.mi).padStart(2, '0') + ' (διαφέρουν ' + durLabel(vs) + ').' : '');
  }, [state.settings.tz, state.settings.clockFix, nm]);   // eslint-disable-line react-hooks/exhaustive-deps
  // «Αναίρεση» σε παλιό μήνυμα: μόνο όσο η ενέργειά του είναι ακόμα η τελευταία
  const prune = useToastPrune();
  useEffect(() => { prune(audit.find(a => a.undoable && !a.undone)?.id ?? -1); }, [audit, prune]);
  // τι θα αναιρέσει το κουμπί: όπως ο main (db.lastUndoable), μέσα στις 50 πιο πρόσφατες ενέργειες που αναιρούνται
  const lastUndo = useMemo(() => audit.filter(a => a.undoable).slice(0, 50).find(a => !a.undone), [audit]);
  // η ΕΣΣΟ των Ρυθμίσεων (Νέα ΕΣΣΟ), αλλιώς η πιο συχνή όσων είναι σε δύναμη
  // λειτουργία μονάδας: «ΜΟΝΑΔΑ 140» (σε δύναμη) αντί για την ΕΣΣΟ
  const unitMode = isUnit(state.settings);
  const [activeN, essoN] = useMemo(() => unitMode ? [state.people.filter(p => p.active).length, essoRows(state.people.filter(p => p.active)).length] : [0, 0], [unitMode, state.people]);
  const essos = useMemo(() => (state.settings.essos ? essoPersonTxt(state.settings.essos) : currentEssos(state.people)), [state.settings.essos, state.people]);
  const [route, setRoute] = useState<Route>(() => ({ view: firstShown(state.settings, NAV_MAIN), params: {} }));   // Σήμερα, ή η πρώτη οθόνη που φαίνεται όταν το Σήμερα είναι κρυφό
  const hidRef = useRef({ settings: state.settings, run, toast }); hidRef.current = { settings: state.settings, run, toast };
  const [layer, setLayer] = useState<any>(null);
  // Υπόμνημα (Shift+F1) και αναζήτηση (Ctrl+K) ανοίγουν από πάνω, χωρίς να κλείσουν τη δήλωση που γράφεις
  const [over, setOver] = useState<'legend' | 'palette' | null>(null);
  const [personId, setPersonId] = useState<number | null>(null);
  const [personList, setPersonList] = useState<number[] | null>(null);   // ↑/↓ στην καρτέλα: η λίστα από την οποία άνοιξε
  const [cadreId, setCadreId] = useState<string | null>(null);   // η καρτέλα στελέχους, πλαϊνή όπως του στρατιώτη
  const [cadreOrder, setCadreOrder] = useState<string[] | null>(null);
  // σημείωση που γράφεται σε κάρτα ατόμου και δεν έχει αποθηκευτεί: πριν αλλάξει άτομο, καρτέλα ή κλείσει η κάρτα, ρωτά
  const noteDirty = useRef(false); const [leaveNote, setLeaveNote] = useState<(() => void) | null>(null);
  const setDirty = useCallback((on: boolean) => { noteDirty.current = on; }, []);
  const guard = useCallback((go: () => void) => { if (noteDirty.current) setLeaveNote(() => go); else go(); }, []);
  const [baseLater, setBaseLater] = useState(false);
  const prefsV = usePrefsState(); const { rail } = prefsV;
  const toggleRail = useCallback(() => prefsV.set('nav', rail ? 'full' : 'rail'), [prefsV.set, rail]);
  // μνήμη ανά οθόνη (§1) και ιστορικό για το «Πίσω» (§2)
  const memory = useRef<Record<string, Record<string, any>>>({ people: load(PEOPLE_KEY, {}) });
  const [back, setBack] = useState<Route[]>([]);
  useEffect(() => { memory.current[route.view] = route.params; if (route.view === 'people') save(PEOPLE_KEY, pick(route.params, PEOPLE_KEEP)); }, [route]);
  useEffect(() => { memory.current = { people: load(PEOPLE_KEY, {}) }; }, [today]);   // νέα μέρα: οι ημερομηνίες ξεκινούν από σήμερα
  const cur = useRef({ route, back, person: personId, cadre: cadreId }); cur.current = { route, back, person: personId, cadre: cadreId };
  // σε άλλη οθόνη: αν μια κάρτα έχει αλλαγές που δεν αποθηκεύτηκαν, πρώτα ρωτά (pending.ts)
  const moveTo = useCallback((next: Route, push: boolean, before?: () => void) => {
    const r = cur.current.route;
    const doIt = () => {
      before?.();
      if (push && !sameRoute(r, next)) setBack(b => [...b.slice(-29), r.params[FORM_PARAM] ? { ...r, params: { ...r.params, [FORM_PARAM]: undefined } } : r]);   // το «Πίσω» δεν ξανανοίγει σελίδα δημιουργίας εντύπου
      setRoute(next); setLayer(null); setOver(null); setPersonId(null); setCadreId(null); window.scrollTo(0, 0);
    };
    // το κλείσιμο της σελίδας δημιουργίας εντύπου (πάτημα «Έντυπα» στο μενού) ρωτά κι αυτό αν έχει αλλαγές που δεν αποθηκεύτηκαν
    if (r.params[FORM_PARAM] && !next.params[FORM_PARAM]) { guard(() => requestLeave(doIt)); return; }
    guard(() => { if (next.view === r.view) doIt(); else requestLeave(doIt); });
  }, [guard]);
  // από το μενού (χωρίς params): ό,τι άφησες. Με params (π.χ. από το «Σήμερα»): μόνο αυτά, για να ταιριάζουν οι αριθμοί.
  const go = useCallback((view: string, params?: Record<string, any>) => {
    // κρυφή οθόνη (Ρυθμίσεις › Οθόνες και καρτέλες): μήνυμα με κουμπί που την ξανανοίγει, αντί να ανοίξει
    const hs = hidRef.current;
    if (!isShown(hs.settings, view)) {
      hs.toast({ text: 'Η οθόνη «' + screenName(view) + '» είναι κρυφή. Ρυθμίσεις › Οθόνες και καρτέλες', actions: [{ label: 'Άνοιξε τη', fn: () => { const t = 'εμφάνιση οθόνης «' + screenName(view) + '»'; hs.run({ t: 'setSettings', settings: { hide: hideNext(hidRef.current.settings, view, false) }, text: t }, t); } }] });
      return;
    }
    const r = cur.current.route; let base = view === r.view ? r.params : params ? {} : memory.current[view] || {};
    if (!params && MENU_TAB[view]) base = { ...base, [MENU_TAB[view]]: undefined };
    moveTo({ view, params: { ...base, ...(params || {}) } }, true);
  }, [moveTo]);
  const goBack = useCallback(() => {
    // το «Πίσω» προσπερνά οθόνες που κρύφτηκαν στο μεταξύ (Ρυθμίσεις › Οθόνες και καρτέλες)
    const st = hidRef.current.settings; const b = cur.current.back; let i = b.length - 1;
    while (i >= 0 && !isShown(st, b[i].view)) i--;
    if (i < 0) { if (b.length) setBack([]); return; }
    moveTo(b[i], false, () => setBack(b.slice(0, i)));
  }, [moveTo]);
  // οδηγός χρήσης στο θέμα της οθόνης που βλέπεις· μέσα στον οδηγό μένει όπου είσαι
  const help = useCallback(() => { const r = cur.current.route; if (r.view !== 'guide') go('guide', { topic: topicFor(r.view, r.params) }); }, [go]);
  const setParams = useCallback((params: Record<string, any>) => setRoute(r => ({ view: r.view, params: { ...r.params, ...params } })), []);
  const declare = useCallback((data: any) => setLayer({ kind: 'declare', data }), []);
  const note = useCallback((data?: any) => setLayer({ kind: 'note', data: data || {} }), []);
  // η καρτέλα στελέχους ανοίγει πάνω από κάθε οθόνη (και αντίστροφα με του στρατιώτη: μία κάρτα τη φορά)
  const openCadre = useCallback((id: string, list?: string[]) => guard(() => { setCadreId(id); setCadreOrder(list && list.includes(id) ? list : null); setPersonId(null); setLayer(null); }), [guard]);
  // στέλεχος σε θέση (ΕΠΟΠ/ΟΒΑ, αρνητικός αριθμός): η καρτέλα του στελέχους
  const openPerson = useCallback((id: number, list?: number[]) => {
    if (id < 0) { const c = state.cadreList.find(x => x.pid === id); if (c) openCadre(c.id); else go('cadre'); return; }
    guard(() => { setPersonId(id); setPersonList(list && list.includes(id) ? list : null); setCadreId(null); setLayer(null); pushRecent(id); });
  }, [go, guard, openCadre, state.cadreList]);
  const nav = useMemo(() => ({ view: route.view, params: { ...route.params, person: personId, cadre: cadreId }, go, set: setParams, declare, note, openPerson, openCadre, guard, setDirty }), [route, personId, cadreId, go, setParams, declare, note, openPerson, openCadre, guard, setDirty]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(); const mod = e.ctrlKey || e.metaKey; const typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName || '');
      if (mod && (k === 'k' || k === 'κ')) { e.preventDefault(); setOver('palette'); }
      else if (mod && e.shiftKey && (k === 'n' || k === 'ν')) { e.preventDefault(); const pid = cur.current.person; setLayer({ kind: 'note', data: pid != null && pid > 0 ? { pid } : cur.current.cadre ? { cid: cur.current.cadre } : {} }); }   // νέα σημείωση, δεμένη στην ανοιχτή καρτέλα στρατιώτη ή στελέχους
      else if (mod && (k === 'n' || k === 'ν')) { e.preventDefault(); setLayer({ kind: 'declare', data: {} }); }
      else if (mod && (k === 'z' || k === 'ζ') && !typing) { e.preventDefault(); if (!e.repeat) undo(); }
      else if (mod && e.shiftKey && (k === 'd' || k === 'δ')) { e.preventDefault(); go('diag'); }
      else if (mod && (k === 'b' || k === 'β')) { e.preventDefault(); toggleRail(); }
      else if (mod && !e.shiftKey && (k === 'e' || k === 'ε')) { e.preventDefault(); go('reports'); }
      else if (e.altKey && !mod && e.key === 'ArrowLeft') { e.preventDefault(); goBack(); }
      else if (e.altKey && !mod && /^Digit[0-9]$/.test(e.code) && NAV_ALL[(+e.code.slice(5) + 9) % 10]) { e.preventDefault(); go(NAV_ALL[(+e.code.slice(5) + 9) % 10]); }
      else if (mod && (k === 'f' || k === 'φ')) {   // αναζήτηση στη λίστα της οθόνης, αλλιώς η γενική
        e.preventDefault(); const el = document.querySelector('.main input[type="search"]') as HTMLInputElement | null;
        if (el) { el.focus(); el.select(); } else setOver('palette');
      }
      // F1 = οδηγός στο θέμα της οθόνης (όπως σε κάθε πρόγραμμα), Shift+F1 = υπόμνημα κωδικών
      else if (e.key === 'F1' && e.shiftKey) { e.preventDefault(); setOver('legend'); }
      else if (e.key === 'F1') { e.preventDefault(); help(); }
    };
    // πλαϊνό κουμπί «πίσω» του ποντικιού
    const m = (e: MouseEvent) => { if (e.button === 3) { e.preventDefault(); goBack(); } };
    document.addEventListener('keydown', h); document.addEventListener('mouseup', m);
    return () => { document.removeEventListener('keydown', h); document.removeEventListener('mouseup', m); };
  }, [undo, go, goBack, toggleRail, help]);
  const Screen = SCREENS[route.view][2];
  // ο τίτλος (Ρυθμίσεις › Εμφάνιση) και στη γραμμή του παραθύρου
  const upd = useUpd(); const [updOpen, setUpdOpen] = useUpdDialog(upd);
  const [mapDlg, setMapDlg] = useState<FormKind | null>(null);   // «Άνοιξε τον χάρτη…» από το παράθυρο της εξαγωγής ή από μια προεπισκόπηση (mapOpen.ts)
  const title = appTitle(state.settings);
  useEffect(() => { document.title = title; }, [title]);
  const emptyTomorrow = useMemo(() => (state.people.some(p => p.active) ? frouraEmpty(state, tomorrow) : 0), [state, tomorrow]);
  const waiting = useMemo(() => state.requests.filter(r => isWaiting(r) && state.people.some(p => p.id === r.pid && p.active)).length, [state.requests, state.people]);
  const notesDue = useMemo(() => dueCount(state.notes, today), [state.notes, today]);
  const vis = (v: string) => isShown(state.settings, v);   // κρυφές οθόνες: έξω από το μενού, μαζί με τις ενδείξεις τους
  const navItem = (v: string, inRail = false) => {
    const [, icon] = SCREENS[v]; const label = screenName(v); const n = v === 'guard' ? emptyTomorrow : v === 'hkai' ? waiting : v === 'notes' ? notesDue : 0;
    const what = v === 'guard' ? 'κενές θέσεις αύριο' : v === 'notes' ? 'υπενθυμίσεις σημειώσεων' : 'αιτήσεις περιμένουν';
    const tip = v === 'guard' ? 'Κενές θέσεις στις υπηρεσίες αύριο' : v === 'notes' ? 'Υπενθυμίσεις σημειώσεων που έφτασαν' : 'Αιτήσεις που περιμένουν απάντηση';
    const ix = NAV_ALL.indexOf(v); const key = ix < 0 || ix > 9 ? '' : String((ix + 1) % 10); const kb = key ? ' (Alt+' + key + ')' : v === 'reports' ? ' (Ctrl+E)' : v === 'guide' ? ' (F1)' : '';
    return html`<button key=${v} type="button" className="navbtn" aria-current=${route.view === v ? 'page' : undefined} aria-label=${inRail ? label + (n > 0 ? ' (' + n + ')' : '') : undefined} aria-keyshortcuts=${key ? 'Alt+' + key : undefined}
      data-tip=${inRail ? label + (n > 0 ? ': ' + n + ' ' + what : '') + kb : undefined} data-tip-side=${inRail ? 'right' : undefined} title=${inRail ? undefined : label + kb} onClick=${() => go(v)}>
      ${icon}<span className="navbtn__lbl">${label}</span>${n > 0 && html`<${Badge} tone=${v === 'guard' || v === 'notes' ? 'bad' : 'warn'} data-tip=${inRail ? undefined : tip} data-tip-side="left">${n}<//>`}</button>`;
  };
  return html`<${PrefsCtx.Provider} value=${prefsV}><${NavCtx.Provider} value=${nav}><${MapOpenCtx.Provider} value=${setMapDlg}><${ExportProvider}>
    <div className=${cx('shell', rail && 'is-rail')}>
      <header className="topbar">
        <${Button} variant="ghost" size="icon" className="backbtn" aria-label="Πίσω" data-tip=${back.length ? 'Πίσω στο ' + screenName(back[back.length - 1].view) + ' (Alt+←)' : 'Πίσω (Alt+←)'} disabled=${!back.length} onClick=${goBack}>${Icon.back}<//>
        <div className="brand" data-tip=${'Έκδοση ' + boot.version}><${Logo} size=${30} ...${appLogo(state.settings)}/><span><${Caps} t=${title}/><small>${state.settings.unit[2] === DEFAULT_SETTINGS.unit[2] && !state.people.length && !state.cadreList.length ? '' : state.settings.unit[2] || ''}</small></span></div>
        <button type="button" className="searchbtn" aria-label="Αναζήτηση" data-tip="Βρες άνθρωπο ή ενέργεια από οπουδήποτε (Ctrl+K)" onClick=${() => setOver('palette')}>${Icon.search}<span>Αναζήτηση προσώπου ή ενέργειας…</span><${Kbd}>Ctrl K<//></button>
        ${unitMode ? html`<span className="essochip" data-tip=${'Σε δύναμη τώρα, από ' + essoN + ' ΕΣΣΟ'} data-tip-side="bottom"><small>ΜΟΝΑΔΑ</small><b>${activeN}</b></span>` : essos && html`<span className="essochip" data-tip=${state.settings.essos ? 'Η τωρινή ΕΣΣΟ (Ρυθμίσεις › ΕΣΣΟ)' : 'ΕΣΣΟ όσων είναι σε δύναμη (από το Δυναμολόγιο)'} data-tip-side="bottom"><small>ΕΣΣΟ</small><b>${essos}</b></span>`}
        <div className="topbar__right">
          <${UpdateChip} u=${upd} onOpen=${() => setUpdOpen(true)}/>
          <${ExcelChip}/>
          ${boot.version === 'dev' && html`<span className="mockchip" data-tip="Δοκιμή στον browser: φανταστικά δεδομένα, τίποτα δεν αποθηκεύεται" data-tip-side="left">Δοκιμαστικό<//>`}
          <${Button} variant="ghost" size="sm" data-tip="Τι σημαίνει κάθε κωδικός (Shift+F1)" data-tip-side="left" onClick=${() => setOver('legend')}>Υπόμνημα<//>
          <${Button} variant="ghost" size="icon" aria-label="Ιστορικό ενεργειών" data-tip="Ιστορικό ενεργειών και αναίρεση" data-tip-side="bottom" className=${route.view === 'history' ? 'is-on' : undefined} onClick=${() => go('history')}>${Icon.history}<//>
          <${Button} variant="ghost" size="icon" aria-label="Οδηγός χρήσης" data-tip="Οδηγός: πώς δουλεύει αυτή η οθόνη και τι επηρεάζει (F1)" data-tip-side="left" onClick=${help}>${Icon.help}<//>
          <button type="button" className="today-lbl" aria-label=${'Σήμερα ' + dow(today) + ' ' + dmy(today) + ' ώρα ' + hm} data-tip=${clockTip} data-tip-side="bottom" onClick=${() => go('templates', { tab: 'clock' })}>${dow(today)}<b>${dm(today)}<span className="today-yr">${dmy(today).slice(5)}</span></b><b className="today-time">${hm}</b></button>
          <${Button} variant="outline" size="sm" disabled=${!lastUndo} data-tip=${lastUndo ? 'Αναίρεση: ' + lastUndo.text + ' (' + (lastUndo.day === today ? '' : dm(lastUndo.day) + ' ') + lastUndo.at + ') · Ctrl+Z' : 'Δεν υπάρχει κάτι για αναίρεση'} data-tip-side="left" onClick=${() => undo()}>Αναίρεση<//>
        </div>
      </header>
      <nav className="sidenav" aria-label="Κύριο μενού">${NAV_MAIN.filter(vis).map(v => navItem(v, rail))}<div className="sidenav__sep"></div>${NAV_MORE.filter(vis).map(v => navItem(v, rail))}
        <button type="button" className="navbtn sidenav__toggle" aria-expanded=${!rail} aria-label=${rail ? 'Άνοιγμα μενού' : undefined} data-tip=${rail ? 'Άνοιγμα μενού (Ctrl+B)' : 'Στενό μενού, για περισσότερο χώρο (Ctrl+B)'} data-tip-side=${rail ? 'right' : undefined} onClick=${toggleRail}>${rail ? Icon.expand : Icon.collapse}<span className="navbtn__lbl">${rail ? 'Άνοιγμα' : 'Σύμπτυξη μενού'}</span></button></nav>
      <main className="main"><${ErrorBoundary} key=${route.view}><${Suspense} fallback=${html`<div className="empty">Φόρτωση…</div>`}><${Screen}/><//><//><${PendingBar}/></main>
    </div>
    <nav className="bottomnav" aria-label="Κύριο μενού">
      ${MOBILE_MAIN.filter(vis).map(v => html`<button key=${v} type="button" aria-current=${route.view === v ? 'page' : undefined} onClick=${() => go(v)}>${SCREENS[v][1]}${screenName(v)}${v === 'guard' && emptyTomorrow > 0 && html`<span className="dot">${emptyTomorrow}</span>`}</button>`)}
      <button type="button" aria-current=${MOBILE_MORE.includes(route.view) ? 'page' : undefined} onClick=${() => setLayer({ kind: 'more' })}>${Icon.more}Άλλα</button>
    </nav>
    ${personId != null && html`<${PersonSheet} pid=${personId} list=${personList} onMove=${(id: number) => guard(() => setPersonId(id))} onClose=${() => guard(() => setPersonId(null))}/>`}
    ${cadreId != null && html`<${CadreSheet} cid=${cadreId} list=${cadreOrder} onMove=${(id: string) => guard(() => setCadreId(id))} onClose=${() => guard(() => setCadreId(null))}/>`}
    ${leaveNote && html`<${DiscardAsk} title="Να φύγεις χωρίς αποθήκευση;" text="Η σημείωση δεν αποθηκεύτηκε. Αν συνεχίσεις, χάνεται." leave="Συνέχισε χωρίς αποθήκευση" stay="Πίσω στη σημείωση" onStay=${() => setLeaveNote(null)} onLeave=${() => { const go = leaveNote; setLeaveNote(null); go(); }}/>`}
    ${layer && layer.kind === 'declare' && html`<${DeclareStatusDialog} initial=${layer.data || {}} onClose=${() => setLayer(null)}/>`}
    ${layer && layer.kind === 'note' && html`<${NoteDialog} start=${layer.data} onClose=${() => setLayer(null)}/>`}
    ${layer && layer.kind === 'more' && html`<${Sheet} title=${html`<h2 style=${{ fontSize: '18px' }}>Άλλα</h2>`} onClose=${() => setLayer(null)}><div className="morelist">${MOBILE_MORE.filter(vis).map(v => navItem(v))}</div><//>`}
    ${!baseLater && !layer && state && needsBaselineReview(state) && html`<${BaselineReviewDialog} onClose=${() => setBaseLater(true)}/>`}
    ${updOpen && upd && html`<${UpdateDialog} u=${upd} onClose=${() => setUpdOpen(false)}/>`}
    ${mapDlg && (mapDlg === 'hkai' ? html`<${HkMapDialog} onClose=${() => setMapDlg(null)}/>` : html`<${CellMapDialog} form=${mapDlg} onClose=${() => setMapDlg(null)}/>`)}
    ${over === 'legend' && html`<${LegendDialog} onClose=${() => setOver(null)}/>`}
    ${over === 'palette' && html`<${CommandPalette} onClose=${() => setOver(null)}/>`}
  <//><//><//><//>`;
}

// Κάτω μπάρα όσο μια κάρτα έχει αλλαγές που δεν αποθηκεύτηκαν (π.χ. στις Ρυθμίσεις, όπου το «Αποθήκευση» μπορεί να είναι
// πιο κάτω από ό,τι φαίνεται), και η ερώτηση πριν φύγεις από τη σελίδα
function PendingBar() {
  const list = usePendingList(); const asking = useLeaveAsk(); const [busy, setBusy] = useState(false);
  const names = [...new Set(list.map(p => p.label))].join(', ');
  const shown = list.some(p => p.bar !== false);
  const saveThen = async (go?: () => void) => { setBusy(true); const ok = await saveAll(); setBusy(false); if (ok && go) { closeLeaveAsk(); go(); } else if (!ok) closeLeaveAsk(); };
  return html`${shown && html`<div className="pendbar" role="status"><span>Δεν αποθηκεύτηκαν οι αλλαγές: <b>${names}</b></span>
      <${Button} variant="ghost" size="sm" disabled=${busy} data-tip="Γυρίζουν όπως ήταν πριν τις αλλάξεις" onClick=${discardAll}>Άκυρο<//><${Button} size="sm" disabled=${busy} onClick=${() => saveThen()}>Αποθήκευση<//></div>`}
    ${asking && list.length > 0 && html`<${Dialog} role="alertdialog" title="Δεν αποθηκεύτηκαν οι αλλαγές" onClose=${closeLeaveAsk}
      footer=${html`<${Button} variant="ghost" onClick=${closeLeaveAsk}>Μείνε εδώ<//><${Button} variant="outline" disabled=${busy} onClick=${() => { discardAll(); closeLeaveAsk(); asking(); }}>Πέτα τις αλλαγές<//><${Button} data-autofocus="" disabled=${busy} onClick=${() => saveThen(asking)}>Αποθήκευση και συνέχεια<//>`}>
      <p style=${{ margin: 0 }}>Άλλαξες <b>${names}</b> και δεν το αποθήκευσες. Αν συνεχίσεις χωρίς αποθήκευση, οι αλλαγές χάνονται.</p><//>`}`;
}

// Πάνω μπάρα: οι εγγραφές στο Excel γίνονται στο παρασκήνιο, εδώ φαίνεται πότε γράφει και πότε τελείωσε
function ExcelChip() {
  const [b, setB] = useState<ExcelBusy | null>(null);
  useEffect(() => window.api.onBusy?.(setB), []);
  if (!b) return null;
  if (b.on) return html`<span className="xlchip is-on" role="status" data-tip="Η εφαρμογή γράφει τις αλλαγές στα αρχεία Excel. Μπορείς να συνεχίσεις κανονικά." data-tip-side="bottom"><span className="xlchip__dot"></span><span className="xlchip__txt">Γράφεται στο Excel…</span><span className="xlchip__short">Excel…</span></span>`;
  return html`<span className=${cx('xlchip', b.error && 'is-bad')} role="status" data-tip=${b.error ? 'Η τελευταία εγγραφή στο Excel δεν έγινε: ' + b.error + ' (Ρυθμίσεις › Αρχεία Excel)' : 'Οι αλλαγές γράφτηκαν στα αρχεία Excel στις ' + b.at} data-tip-side="bottom"><span className="xlchip__txt">${b.error ? 'Δεν γράφτηκε στο Excel' : 'Γράφτηκε ' + b.at}</span>${b.error && html`<span className="xlchip__short">Excel ✗</span>`}</span>`;
}
export function App({ boot }: { boot: Boot }) {
  return html`<${ToastProvider}><${Root} boot=${boot}/><//>`;
}
