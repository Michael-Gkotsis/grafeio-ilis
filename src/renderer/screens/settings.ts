// Ρυθμίσεις (μενού Ρυθμίσεις): φορτώνεται όταν ανοίξει η οθόνη, για να ανοίγει πιο γρήγορα η εφαρμογή.
import { useEffect, useMemo, useState } from 'react';
import { html, Alert, Badge, Button, Why, missingOf, Card, Dialog, PageHeader, Segmented, useDirty, useToast } from '../ui';
import { Select } from '../select';
import { useNav, useStore } from '../store';
import { requestLeave, usePending } from '../pending';
import { DateField, useUsbCopy } from '../common';
import { USB_DAYS, usbDue } from '../../shared/reminders';
import { ADIK_GROUPS, ADIK_APS_TYPES, PHASE_NAME, TYPES, adikGroupDefault, adikGroupOf, blockShape, blocksOf, type BlockDef, isOutsAll, phaseList, type AdikGroup, type Phase, type Settings } from '../../shared/domain';
import { DAY_GROUPS } from '../../shared/outsDay';
import { AddBlockDialog, PhaseDialog } from './guard';
import { MenuBtn } from './assets';
import { useBlockForm, BlockForm } from '../blockForm';
import { phaseDelWhy } from '../../shared/commands';
import { addDays, DEFAULT_TZ, DOW_FULL, FIX_MAX, appVsOs, dmy, dow, durLabel, greekHolidays, nowParts, osParts, utcLabel, weekday, zoneLabel, zoneOffset, type Parts } from '../../shared/dates';
import { useNowMin } from '../clock';
import { SCREEN_TABLE, hiddenNow, hideNext, isShown, lastTab, settingShown } from '../shown';
import { codeErrors } from '../../shared/codes';
import type { BackupInfo, ImportPreview } from '../../shared/api';
import { usePrefs, type Prefs } from '../prefs';
import { FoldersCard, RosterPreview, SourcesView } from './sources';
import { ListsCard } from './lists';
import { CadreLeaveCard } from './cadreLeave';
import { CadreDutyCard } from './cadreDutySet';
import { AssetsCard } from './assetsSet';
import { FileNamesCard } from './fileNamesCard';
import { UpdatesCard } from '../update';
import { SiCard } from './si';
import { StatCard } from './stat';
import { BrandCard, RoomsCard } from './units';
import { EssoCards } from './esso';
import { cadreCountRows } from '../../shared/ranks';
import { UNIT_KINDS, hkRowLabel, unitKindOf, unitSettingsFor, unitText, type UnitKind, HK } from '../../shared/unit';
import { isUnit } from '../../shared/mode';
import { capsOrd } from '../../shared/text';
import { HkHeadFields, HkRowsButton, HkRowsCard, UnitKindField } from './hkrows';
import { HkColsCard, TypeColsCard } from './hkcols';
import { SigEditor } from '../sigs';
import { LayoutDialog } from '../layout';
import { HeadsSection } from './docHeads';
import { dropSigMoves, moved, type Layout, type LayoutForm } from '../../shared/layout';
import { XL_FONTS, XL_H, XL_LOOK, XL_PARTS, XL_SIZES, XL_STYLES, XL_V, sameLook, tablePart, xlLook, type XlLook, type XlPart, type XlPartKey } from '../../shared/xlLook';
import { MADE_FORMS, OUTS_SIG2, SIG_FORMS, outsSig2Of, sameSigs, sigDefaults, sigLabel, sigsClean, sigsCustom, sigsPage2, sigsSaved, sigsText, type OutsSig2, type Sig, type SigForm } from '../../shared/sigs';
type P = any;

function ImportCard() {
  const nav = useNav();
  const [pv, setPv] = useState<ImportPreview | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const pick = async () => { setErr(''); setBusy(true); try { const r = await window.api.pickRoster(); if (!r) return; if (!r.ok) setErr(r.error); else setPv(r); } finally { setBusy(false); } };
  return html`<${Card} title="Εισαγωγή από το Δυναμολόγιο">
    <p style=${{ marginTop: 0 }}>Διαβάζει το φύλλο <b>ΣΥΝΟΛΙΚΟ</b> (βαθμός, Ο/Σ, ονοματεπώνυμο, πατρώνυμο, ΑΣΜ, τηλέφωνο, θάλαμος, Σ.Ι., ρόλος), τα <b>ΠΟΣΤΑ</b> και το <b>ΕΚΤΟΣ ΔΥΝΑΜΗΣ</b>. Οι στήλες βρίσκονται από τις επικεφαλίδες· αν κάτι δεν βρεθεί σωστά, το δείχνεις στα <${Button} variant="link" onClick=${() => nav.set({ tab: 'files' })}>Αρχεία Excel<//>.</p>
    <p className="note">Όσοι υπάρχουν ήδη ενημερώνονται (ταίριασμα με ΑΣΜ, αλλιώς ονοματεπώνυμο και πατρώνυμο). Οι υπηρεσίες, τα ιατρικά και οι ποινές τους μένουν. Μετά την εισαγωγή, όταν διορθώνεις στοιχεία ατόμου στην εφαρμογή (π.χ. Σ.Ι., τηλέφωνο), η διόρθωση γράφεται και στο κελί του στο Δυναμολόγιο.</p>
    ${!pv && html`<${Button} disabled=${busy} onClick=${pick}>${busy ? 'Ανάγνωση…' : 'Διάλεξε αρχείο Δυναμολογίου…'}<//>`}
    ${pv && html`<${RosterPreview} pv=${pv} onDone=${() => { setPv(null); nav.go('people'); }} onCancel=${() => setPv(null)}/>`}
    ${err && html`<${Alert} tone="bad"><span>${err}</span><//>`}
  <//>`;
}

// Ρυθμίσεις του PC (όχι της βάσης): ισχύουν αμέσως, χωρίς επανεκκίνηση
function AppearanceCard() {
  const { prefs, set } = usePrefs();
  const row = <K extends keyof Prefs>(k: K, label: string, help: string, items: { value: Prefs[K]; label: string }[]) => html`<div className="pref" key=${k}>
    <div><b>${label}</b><small>${help}</small></div><${Segmented} small=${true} value=${prefs[k]} onChange=${(v: Prefs[K]) => set(k, v)} items=${items}/></div>`;
  return html`<${Card} title="Εμφάνιση (αυτό το PC)">
    ${row('theme', 'Θέμα', 'Στα Windows 7 το «Όπως τα Windows» είναι φωτεινό.', [{ value: 'light', label: 'Φωτεινό' }, { value: 'dark', label: 'Σκοτεινό' }, { value: 'auto', label: 'Όπως τα Windows' }])}
    ${row('density', 'Πυκνότητα', 'Η συμπαγής χωρά περισσότερες γραμμές σε οθόνη 1024×768.', [{ value: 'normal', label: 'Κανονική' }, { value: 'compact', label: 'Συμπαγής' }])}
    ${row('nav', 'Μενού', 'Αυτόματο: στενό μενού σε οθόνες κάτω από 1500px. Αλλάζει και με Ctrl+B.', [{ value: 'full', label: 'Πλήρες' }, { value: 'rail', label: 'Στενό' }, { value: 'auto', label: 'Αυτόματο' }])}
    ${row('xlZoom', 'Προεπισκόπηση Excel', 'Το «Χωρά» μικραίνει το έντυπο για να φαίνεται όλο το πλάτος.', [{ value: 'fit', label: 'Χωρά' }, { value: '100', label: '100%' }])}
    <div className="pref"><div><b>Βαθμός και όπλο πριν το όνομα</b><small>π.χ. ΣΤΡ (ΠΖ) ΠΑΠΑΔΟΠΟΥΛΟΣ Γ. στις οθόνες· τα Excel δεν αλλάζουν</small></div><${Segmented} small=${true} value=${prefs.rankNames ? 'on' : 'off'} onChange=${(v: string) => set('rankNames', v === 'on')} items=${[{ value: 'on', label: 'Ναι' }, { value: 'off', label: 'Όχι' }]}/></div>
  <//>`;
}

export function SettingsCard() {
  const { state, run, boot, today } = useStore(); const toast = useToast();
  const fromState = (st = state.settings) => ({ unitKind: unitKindOf(st), unit: [...st.unit] as [string, string, string], unitName: st.unitName, place: st.place, cadre: { ...st.cadre }, head: [st.hkai?.head?.[0] || '', st.hkai?.head?.[1] || ''] });
  const [s, setS] = useState(fromState);
  const dirty = JSON.stringify(s) !== JSON.stringify(fromState());
  // άλλος τύπος μονάδας: η κεφαλίδα και ο τίτλος αλλάζουν μαζί («4η ΙΛΗ» → «4ος ΛΟΧΟΣ»), για να τα δεις πριν την αποθήκευση
  const setKind = (k: UnitKind) => setS({ ...s, unitKind: k, ...unitSettingsFor(s, k), head: s.head.map(x => unitText(x, k)) });
  const save = async () => {
    const head = s.head.map(x => x.trim()); const hkai = { ...(state.settings.hkai || {}) }; if (head.some(Boolean)) hkai.head = head; else delete hkai.head;
    const ok = await run({ t: 'setSettings', settings: { unitKind: s.unitKind, unit: s.unit, unitName: s.unitName, place: s.place, cadre: s.cadre, hkai }, text: 'μονάδα (' + UNIT_KINDS.find(k => k.id === s.unitKind)!.label + '), στελέχη ' + HK() }, false);
    if (ok) { setS(fromState(ok.settings)); toast({ text: 'Αποθηκεύτηκαν οι ρυθμίσεις' }); }   // η φόρμα ξαναγίνεται όπως αποθηκεύτηκε (κενά στην κεφαλίδα): αλλιώς μένει η μπάρα «Δεν αποθηκεύτηκαν»
    return ok;
  };
  usePending(dirty, { label: 'Μονάδα και έντυπα', save, discard: () => setS(fromState()) });
  // Λειτουργία κέντρου ή μονάδας: ισχύει αμέσως, δεν σβήνει τίποτα (Michael, 13/11)
  const mode = isUnit(state.settings) ? 'unit' : 'centre';
  const setMode = async (m: 'centre' | 'unit') => {
    if (m === mode) return;
    if (await run({ t: 'setSettings', settings: { mode: m }, text: m === 'unit' ? 'λειτουργία μονάδας' : 'λειτουργία κέντρου εκπαίδευσης' }, false)) toast({ text: m === 'unit' ? 'Λειτουργία μονάδας' : 'Λειτουργία κέντρου εκπαίδευσης' });
  };
  // Αυτόματοι εξοδούχοι (Michael, 4/12): ισχύει αμέσως· το «Ναι» ξεκινά από σήμερα, το «Όχι» δεν σβήνει τα «Μένει» (autoOut.ts)
  const autoFrom = isUnit(state.settings) ? state.settings.autoOut?.from : undefined;
  const setAutoOut = async (v: string, from?: string) => {
    if (v === 'on' ? from === undefined && !!autoFrom : !autoFrom) return;
    const on = v === 'on'; const d = from || autoFrom || today;
    if (await run({ t: 'setSettings', settings: { autoOut: on ? { from: d } : undefined }, text: on ? 'αυτόματοι εξοδούχοι από ' + dmy(d) : 'χωρίς αυτόματους εξοδούχους' }, false)) toast({ text: on ? 'Αυτόματοι εξοδούχοι από ' + dmy(d) : 'Οι εξοδούχοι μπαίνουν πάλι μόνο με το χέρι' });
  };
  return html`<${Card} title="Μονάδα και έντυπα">
    <div className="field"><span className="field__label">Λειτουργία</span>
      <${Segmented} value=${mode} onChange=${setMode} items=${[{ value: 'centre', label: 'Κέντρο εκπαίδευσης (ΕΣΣΟ)' }, { value: 'unit', label: 'Μονάδα (συνεχής ροή)' }]}/>
      <span className="field__help"><b>Κέντρο:</b> όπως σήμερα, μία ΕΣΣΟ τη φορά και «Νέα ΕΣΣΟ» όταν έρχεται η επόμενη σειρά. <b>Μονάδα:</b> σταθερό Δυναμολόγιο με στρατιώτες από πολλές ΕΣΣΟ, που μπαίνουν και βγαίνουν από τη δύναμη όποτε χρειαστεί (μετάθεση, απόσπαση, απόλυση). Η αλλαγή δεν σβήνει τίποτα· γυρνάς πίσω όποτε θέλεις.</span></div>
    ${mode === 'unit' && html`<div className="field" id="st-autoout"><span className="field__label">Αυτόματοι εξοδούχοι (μόνο μονάδα)</span>
      <div className="field-row" style=${{ alignItems: 'center' }}><${Segmented} value=${autoFrom ? 'on' : 'off'} onChange=${setAutoOut} items=${[{ value: 'off', label: 'Όχι' }, { value: 'on', label: 'Ναι' }]}/>
        ${autoFrom && html`<span>από</span><span style=${{ width: '170px' }}><${DateField} id="st-autoout-from" aria-label="Αυτόματοι εξοδούχοι από" value=${autoFrom} onChange=${(e: any) => { const d = e.target.value; if (d && d !== autoFrom) setAutoOut('on', d); }}/></span>`}</div>
      <span className="field__help">Όταν συμπληρωθούν οι υπηρεσίες μιας μέρας, όσοι δεν έχουν υπηρεσία ή κατάσταση που τους κρατά μέσα (άδεια, νοσοκομείο, ΣΤΕΠ, ΕΥ, ποινή...) γίνονται εξοδούχοι μόνοι τους: στους Εξοδούχους, στη Δύναμη και στα Excel τους. Όποιον θέλεις τον αλλάζεις σε «Μένει» ή «ΔΝ». Ισχύει από την ημερομηνία που γράφεις· οι παλιότερες μέρες δεν αλλάζουν.</span></div>`}
    <${UnitKindField} value=${s.unitKind} onChange=${setKind}/>
    <div className="field"><span className="field__label">Κεφαλίδα εντύπων (3 γραμμές)</span><div className="field-row">${[0, 1, 2].map(i => html`<input key=${i} className="ui-input" style=${{ flex: 1, minWidth: '160px' }} value=${s.unit[i]} onChange=${(e: any) => { const u = [...s.unit] as [string, string, string]; u[i] = e.target.value; setS({ ...s, unit: u }); }}/>`)}</div></div>
    <${HkHeadFields} value=${s.head} onChange=${(head: string[]) => setS({ ...s, head })} kind=${s.unitKind} inSettings=${true}/>
    <div className="field-row"><div className="field"><label className="field__label" htmlFor="st-un">Μονάδα στον τίτλο της ${HK()}</label><input id="st-un" className="ui-input" value=${s.unitName} onChange=${(e: any) => setS({ ...s, unitName: e.target.value })}/></div>
      <div className="field"><label className="field__label" htmlFor="st-pl">Τόπος (υπογραφές)</label><input id="st-pl" className="ui-input" value=${s.place} onChange=${(e: any) => setS({ ...s, place: e.target.value })}/></div></div>
    <div className="field"><span className="field__label" style=${{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>Στελέχη ανά βαθμό (${HK()}, στήλη «Τοποθετημένοι») <${HkRowsButton}/></span><div className="settings-grid">${cadreCountRows(state.settings.lists).map(r => html`<label key=${r} className="field"><span className="field__help">${hkRowLabel(r)}</span><input className="ui-input" type="number" min="0" value=${s.cadre[r] || 0} onChange=${(e: any) => setS({ ...s, cadre: { ...s.cadre, [r]: Math.max(0, +e.target.value || 0) } })}/></label>`)}</div>
      <span className="field__help">Μόνο τα στελέχη, χωρίς ονόματα. Οι στρατιώτες του Δυναμολογίου μετρώνται μόνοι τους, στη γραμμή του βαθμού τους.</span></div>
    <p className="note" style=${{ margin: 0 }}>Οι θάλαμοι εξόδου του Σαββατοκύριακου είναι στους <b>Θαλάμους και ουλαμούς</b>.</p>
    <div><${Button} onClick=${save}>Αποθήκευση ρυθμίσεων<//></div>
    <hr style=${{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }}/>
    <dl className="kv"><dt>Αρχεία</dt><dd>Στο ${state.settings.outputDir || boot.outputDir}, εκτός αν διάλεξες άλλο στους <b>Φακέλους αρχείων</b> παρακάτω.</dd>
      <dt>Δεδομένα</dt><dd>${boot.dataDir} <${Button} variant="link" onClick=${() => window.api.openFolder('data')}>Άνοιξε<//></dd>
      <dt>Αντίγραφα</dt><dd>Κάθε μέρα αυτόματα και πριν από κάθε εισαγωγή (όλα των 14 τελευταίων ημερών, 1 ανά εβδομάδα για 8 εβδομάδες, 1 ανά μήνα). <${Button} variant="link" onClick=${async () => { const r = await window.api.backup(); toast({ ...(r.ok ? { text: 'Κρατήθηκε αντίγραφο της βάσης' } : { tone: 'bad', title: 'Δεν κρατήθηκε αντίγραφο.', text: r.error }), actions: [{ label: 'Φάκελος', fn: () => window.api.openFolder('backups') }] }); }}>Αντίγραφο τώρα<//></dd>
      <dt>Έκδοση</dt><dd>${boot.version}</dd></dl>
  <//>`;
}

// Γράμματα Excel (Michael, 20/10): γραμματοσειρά, μέγεθος και στοίχιση των κελιών σε ό,τι φτιάχνει η εφαρμογή στο Excel.
// Προεπιλογή Arial 12, στο κέντρο οριζόντια και κάθετα. Τα έντυπα με σταθερή διάταξη και τα δικά σου Excel μένουν όπως είναι.
// Κάθε κομμάτι με δικό του μέγεθος, έντονα, πλάγια, υπογράμμιση (Michael, 21/10): κεφαλίδα και υπογραφές και στα έντυπα.
const lookText = (x: XlLook) => x.font + ' ' + x.sz + ', ' + XL_H.find(o => o.value === x.h)!.label.toLowerCase() + ' / ' + XL_V.find(o => o.value === x.v)!.label.toLowerCase() + (x.parts ? ', με δικά τους γράμματα σε κομμάτια' : '');
const PART_LBL: Record<XlPartKey, [string, string]> = {
  hdr: ['Κεφαλίδα', 'Οι γραμμές της μονάδας (μονάδα, γραφείο). Σε όλα τα έντυπα.'],
  title: ['Τίτλος', 'Ο τίτλος του φύλλου ή του εντύπου.'],
  head: ['Επικεφαλίδες στηλών', 'Η γραμμή με τα ονόματα των στηλών.'],
  data: ['Γραμμές του πίνακα', 'Τα στοιχεία κάτω από τις επικεφαλίδες.'],
  sig: ['Υπογραφές', 'Λέξη, θέση και όνομα κάτω από τον πίνακα. Σε όλα τα έντυπα.']
};
const STYLE_BTN: [typeof XL_STYLES[number], string, string, Record<string, string>][] = [
  ['b', 'Β', 'Έντονα', { fontWeight: '800' }], ['i', 'Π', 'Πλάγια', { fontStyle: 'italic', fontFamily: 'Georgia,serif' }], ['u', 'Υ', 'Υπογράμμιση', { textDecoration: 'underline' }]
];
const formLike = (k: XlPartKey) => k === 'hdr' || k === 'sig';
// Πώς βγαίνει το κομμάτι: για κεφαλίδα και υπογραφές ό,τι όρισες (τα υπόλοιπα όπως το έντυπο), για τον πίνακα με τις προεπιλογές του
const partNow = (x: XlLook, k: XlPartKey): XlPart => (formLike(k) ? x.parts?.[k] || {} : tablePart(x, k as 'title' | 'head' | 'data'));
export function XlLookCard() {
  const { state, run } = useStore(); const toast = useToast();
  const saved = xlLook(state.settings);
  const [x, setX] = useState<XlLook>(saved);
  const changed = !sameLook(x, saved);
  const save = async (v: XlLook) => {
    const ok = await run({ t: 'setSettings', settings: { xl: v }, text: 'γράμματα Excel: ' + lookText(v) }, false);
    if (ok) { setX(v); toast({ text: 'Αποθηκεύτηκαν τα γράμματα Excel: ' + lookText(v) }); }
    return ok;
  };
  usePending(changed, { label: 'Γράμματα Excel', save: () => save(x), discard: () => setX(saved) });
  // αλλαγή σε ένα κομμάτι (undefined: η προεπιλογή του)· τα κενά κομμάτια φεύγουν
  const setPart = (k: XlPartKey, ch: XlPart) => {
    const p: XlPart = { ...x.parts?.[k], ...ch }; (Object.keys(p) as (keyof XlPart)[]).forEach(f => p[f] === undefined && delete p[f]);
    const parts = { ...x.parts, [k]: p }; if (!Object.keys(p).length) delete parts[k];
    const { parts: _, ...rest } = x; setX(Object.keys(parts).length ? { ...rest, parts } : rest);
  };
  const row = (label: string, help: string, ctl: unknown) => html`<div className="pref"><div><b>${label}</b><small>${help}</small></div>${ctl}</div>`;
  const ff = x.font === 'Times New Roman' ? '"Times New Roman",serif' : x.font === 'Calibri' ? 'Calibri,Carlito,Arial,sans-serif' : 'Arial,"Liberation Sans",sans-serif';
  // το δείγμα: κάθε κομμάτι με τα γράμματά του (κεφαλίδα και υπογραφές του δείγματος: 10 και 12 κανονικά όταν μένουν όπως το έντυπο)
  const look = (k: XlPartKey) => { const p = partNow(x, k); const sz = k === 'data' ? x.sz : p.sz ?? (k === 'hdr' ? 10 : x.sz);
    return { fontFamily: ff, fontSize: sz + 'pt', fontWeight: p.b ? 700 : 400, fontStyle: p.i ? 'italic' : 'normal', textDecoration: p.u ? 'underline' : 'none', color: '#202124' }; };
  const cell = (k: XlPartKey) => ({ ...look(k), textAlign: x.h, verticalAlign: x.v === 'center' ? 'middle' : x.v, border: '1px solid #9aa0a6', padding: '0 6px', height: (x.sz * 2.6) + 'pt', background: k === 'head' ? '#d9d9d9' : '#fff' });
  const sizeAuto = (k: XlPartKey) => (formLike(k) ? 'Όπως το έντυπο' : k === 'title' ? 'Αυτόματα (' + (x.sz + 2) + ')' : 'Όπως οι γραμμές (' + x.sz + ')');
  const partRow = (k: XlPartKey) => {
    const p = partNow(x, k); const own = x.parts?.[k];
    const size = k === 'data'
      ? html`<${Select} className="ui-select" aria-label="Μέγεθος: γραμμές του πίνακα" value=${String(x.sz)} onChange=${(e: any) => setX({ ...x, sz: +e.target.value })}>${XL_SIZES.map(n => html`<option key=${n} value=${String(n)}>${n}</option>`)}<//>`
      : html`<${Select} className="ui-select" aria-label=${'Μέγεθος: ' + PART_LBL[k][0]} value=${own?.sz ? String(own.sz) : ''} onChange=${(e: any) => setPart(k, { sz: e.target.value ? +e.target.value : undefined })}>
          <option value="">${sizeAuto(k)}</option>${XL_SIZES.map(n => html`<option key=${n} value=${String(n)}>${n}</option>`)}<//>`;
    const btns = STYLE_BTN.map(([f, t, tip, css]) => html`<button key=${f} type="button" className="ui-chip" style=${{ ...css, minWidth: '34px', padding: '0 8px' }} aria-pressed=${!!p[f]} aria-label=${tip + ': ' + PART_LBL[k][0]} data-tip=${tip}
      onClick=${() => setPart(k, { [f]: !p[f] })}>${t}</button>`);
    const back = formLike(k) && own && html`<${Button} variant="ghost" size="sm" data-tip="Ξανά όπως είναι στο έντυπο" onClick=${() => setPart(k, { sz: undefined, b: undefined, i: undefined, u: undefined })}>Επαναφορά<//>`;
    return html`<div key=${k} className="pref"><div><b>${PART_LBL[k][0]}</b><small>${PART_LBL[k][1]}</small></div>
      <div style=${{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>${size}${btns}${back}</div></div>`;
  };
  return html`<${Card} title="Γράμματα Excel">
    <p className="note" style=${{ marginTop: 0 }}>Σε ό,τι φτιάχνει η εφαρμογή στο Excel: τα Excel που βγάζεις (Δυναμολόγιο και καταστάσεις, Συνολικό δυναμολόγιο, Στελέχη, Οπλισμός, Έλεγχος υπηρεσιών), τα νέα αρχεία και φύλλα στα <b>Αρχεία Excel</b> (π.χ. Ιατρικά, Ποινές, ΘΑΛΑΜΟΙ, νέος μήνας) και τα πρότυπα του «Φτιάξ' το εδώ» στα Έντυπα (εκεί το μέγεθος των γραμμών το διαλέγεις στο πρότυπο).
      Οι ${HK()}, ΦΡΟΥΡΑ και Εξοδούχοι κρατούν τη διάταξη του εντύπου· σε αυτά αλλάζουν μόνο η <b>κεφαλίδα</b> και οι <b>υπογραφές</b>, αν τους δώσεις δικά τους γράμματα. Στα δικά σου Excel οι νέες γραμμές παίρνουν τη μορφή της γραμμής από πάνω. Ό,τι δεν χωρά μικραίνει λίγο ή αναδιπλώνεται, για να μην κόβεται.</p>
    ${row('Γραμματοσειρά', 'Υπάρχουν σε κάθε PC με Windows 7.', html`<${Segmented} small=${true} value=${x.font} onChange=${(font: string) => setX({ ...x, font })} items=${XL_FONTS.map(f => ({ value: f, label: f }))}/>`)}
    ${row('Οριζόντια στοίχιση', 'Στα κελιά του πίνακα και στις επικεφαλίδες. Ο τίτλος μένει στο κέντρο.', html`<${Segmented} small=${true} value=${x.h} onChange=${(h: XlLook['h']) => setX({ ...x, h })} items=${XL_H}/>`)}
    ${row('Κάθετη στοίχιση', 'Πού κάθεται το κείμενο όταν η γραμμή είναι ψηλότερη.', html`<${Segmented} small=${true} value=${x.v} onChange=${(v: XlLook['v']) => setX({ ...x, v })} items=${XL_V}/>`)}
    <h3 style=${{ fontSize: '15px', margin: '14px 0 2px' }}>Μέγεθος και μορφή ανά κομμάτι</h3>
    ${XL_PARTS.map(partRow)}
    <div style=${{ overflowX: 'auto', margin: '8px 0 12px', background: '#fff', padding: '10px', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }} aria-label="Δείγμα">
      <div style=${look('hdr')}>${(state.settings.unit.filter(Boolean).slice(0, 2).length ? state.settings.unit.filter(Boolean).slice(0, 2) : ['ΚΕΘΤ', 'ΓΡΑΦΕΙΟ ΛΟΧΙΑ']).map((u: string, i: number) => html`<div key=${i}>${capsOrd(u)}</div>`)}</div>
      <div style=${{ ...look('title'), textAlign: 'center', margin: '6px 0' }}>ΚΑΤΑΣΤΑΣΗ ΠΡΟΣΩΠΙΚΟΥ</div>
      <table style=${{ borderCollapse: 'collapse', minWidth: '360px', margin: '0 auto' }}><tbody>
        <tr>${['Α/Α', 'ΕΠΙΘΕΤΟ', 'ΟΝΟΜΑ'].map(t => html`<td key=${t} style=${cell('head')}>${t}</td>`)}</tr>
        <tr>${['1', 'ΠΑΠΑΔΟΠΟΥΛΟΣ', 'ΓΕΩΡΓΙΟΣ'].map(t => html`<td key=${t} style=${cell('data')}>${t}</td>`)}</tr>
      </tbody></table>
      <div style=${{ ...look('sig'), textAlign: 'right', marginTop: '10px' }}>Ο<br/>ΔΙΟΙΚΗΤΗΣ</div>
    </div>
    <div className="toolbar"><${Button} disabled=${!changed} why="Δεν άλλαξε κάτι" onClick=${() => save(x)}>Αποθήκευση<//>
      ${changed && html`<${Button} variant="ghost" onClick=${() => setX(saved)}>Άκυρο<//>`}
      ${!sameLook(x, XL_LOOK) && html`<${Button} variant="ghost" onClick=${() => (sameLook(saved, XL_LOOK) ? setX(XL_LOOK) : save(XL_LOOK))} data-tip=${'Προεπιλογή: ' + lookText(XL_LOOK)}>Προεπιλογή<//>`}</div>
  <//>`;
}

// Υπογραφές ανά έντυπο (Michael, 20/10): όσες θέλεις, από αριστερά προς τα δεξιά. Αλλάζουν και τη στιγμή που βγαίνει
// το έντυπο («Υπογραφές…» δίπλα στο «Βγάλε το Excel»). Σε όλα τα έντυπα, και στα Excel της εφαρμογής (Michael, 22/10).
const SIG_LABEL = (f: SigForm) => sigLabel(f, HK());
// Εξοδούχοι «Όλη η δύναμη» (Michael, 31/10): η σελίδα 2 (ΔΥΝΑΜΗ) έχει τις ίδιες υπογραφές με τη σελίδα 1, καμία, ή δική της λίστα
function OutsSig2() {
  const { state, run } = useStore(); const toast = useToast();
  const mode = outsSig2Of(state.settings); const saved = sigsPage2(state.settings);
  const [edit, setEdit] = useState<Sig[] | undefined>(undefined);
  const list = edit ?? saved; const changed = !!edit && !sameSigs(edit, saved);
  const pick = (v: OutsSig2) => run({ t: 'setSettings', settings: { outsSig2: v === 'same' ? undefined : v }, text: 'υπογραφές εξοδούχων, σελίδα 2: ' + OUTS_SIG2.find(x => x[0] === v)![1] }, false);
  const save = async () => {
    const v = sigsClean(list);
    if (await run({ t: 'setSettings', settings: { outsSigs2: v }, text: 'υπογραφές εξοδούχων, σελίδα 2: ' + sigsText(v) }, false)) { setEdit(undefined); toast({ text: 'Αποθηκεύτηκαν οι υπογραφές της σελίδας 2' }); return true; }
    return false;
  };
  usePending(changed, { label: 'Υπογραφές σελίδας 2', save, discard: () => setEdit(undefined) });
  return html`<div className="sigs2" style=${{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--line, #d0d4c4)' }}>
    <div className="toolbar" style=${{ alignItems: 'center', marginBottom: '6px' }}><b>Σελίδα 2 (ΔΥΝΑΜΗ)</b>
      <${Select} className="ui-select" aria-label="Υπογραφές στη σελίδα 2 των Εξοδούχων" value=${mode} onChange=${(e: any) => pick(e.target.value as OutsSig2)}>${OUTS_SIG2.map(([v, l]) => html`<option key=${v} value=${v}>${l}</option>`)}<//></div>
    <p className="note" style=${{ marginTop: 0 }}>Στη μορφή «Όλη η δύναμη» το Excel έχει δύο σελίδες: η 1 οι εξοδούχοι (Πίνακας Α), η 2 η υπόλοιπη δύναμη. Η σελίδα 1 έχει τις υπογραφές της λίστας πάνω. ${mode === 'same' ? 'Η σελίδα 2 έχει τις ίδιες.' : mode === 'none' ? 'Η σελίδα 2 βγαίνει χωρίς υπογραφές.' : 'Η σελίδα 2 έχει τη δική της λίστα, εδώ κάτω.'}</p>
    ${mode === 'own' && html`<${SigEditor} value=${list} onChange=${setEdit} id="sg-outs2"/>
      <div className="toolbar" style=${{ marginTop: '8px' }}><${Button} disabled=${!changed} why="Δεν άλλαξε κάτι" onClick=${save}>Αποθήκευση<//>${changed && html`<${Button} variant="ghost" onClick=${() => setEdit(undefined)}>Άκυρο<//>`}</div>`}
  </div>`;
}
// Εξοδούχοι «Όλη η δύναμη»: σε ποια ομάδα Β της ΔΥΝΑΜΗΣ μπαίνει όποιος είναι σε Άγνοια, Λιποταξία ή Αδικαιολόγητη απουσία (προεπιλογή: η δική τους, Β5)
function OutsAdik() {
  const { state, run } = useStore();
  const pick = (type: string, g: AdikGroup) => {
    const cur = { ...(state.settings.outsAdik || {}) }; if (g === adikGroupDefault(type)) delete cur[type]; else cur[type] = g;
    return run({ t: 'setSettings', settings: { outsAdik: Object.keys(cur).length ? cur : undefined }, text: 'ΔΥΝΑΜΗ εξοδούχων, ' + TYPES[type as 'AGN'].label + ': ομάδα ' + DAY_GROUPS.find(x => x[0] === g)![2] }, false);
  };
  return html`<div className="adikgrp" style=${{ marginTop: '14px', paddingTop: '10px', borderTop: '1px solid var(--line, #d0d4c4)' }}>
    <div style=${{ marginBottom: '6px' }}><b>Στη ΔΥΝΑΜΗ των Εξοδούχων μπαίνει στην ομάδα</b></div>
    ${ADIK_APS_TYPES.map(ty => html`<div key=${ty} className="toolbar" style=${{ alignItems: 'center', marginBottom: '4px' }}><span style=${{ minWidth: '170px' }}>${TYPES[ty].label}</span>
      <${Select} className="ui-select" aria-label=${'Ομάδα ΔΥΝΑΜΗΣ για: ' + TYPES[ty].long} value=${adikGroupOf(state.settings, ty)} onChange=${(e: any) => pick(ty, e.target.value as AdikGroup)}>${ADIK_GROUPS.map(g => html`<option key=${g} value=${g}>${'Β' + g[1] + '. ' + DAY_GROUPS.find(x => x[0] === g)![2]}</option>`)}<//></div>`)}
    <p className="note" style=${{ marginTop: 0 }}>Ισχύει στη μορφή «Όλη η δύναμη», στη σελίδα 2 (ΔΥΝΑΜΗ). Οι ομάδες Β5 και Β6 γράφονται μόνο όταν υπάρχει κάποιος σε αυτήν.</p>
  </div>`;
}
export function SigsCard() {
  const { state, run, today } = useStore(); const toast = useToast();
  const [form, setForm] = useState<SigForm>('hkai'); const [lay, setLay] = useState(false);
  const lf = form === 'reports' ? null : form as LayoutForm;
  // άλλο πλήθος υπογραφών: οι θέσεις που είχες σύρει για τις υπογραφές δεν ταιριάζουν πια
  const layoutFor = (n: number) => (lf && n !== saved.length && state.settings.layout?.[lf] ? { layout: { ...state.settings.layout, [lf]: dropSigMoves(state.settings.layout[lf]) } } : {});
  const saveLayout = async (l: Layout | undefined) => {
    if (!lf) return; const all = { ...(state.settings.layout || {}) }; if (l) all[lf] = l; else delete all[lf];
    if (await run({ t: 'setSettings', settings: { layout: all }, text: 'θέσεις στο χαρτί: ' + SIG_LABEL(form) }, false)) toast({ text: 'Αποθηκεύτηκαν οι θέσεις: ' + SIG_LABEL(form) });
  };
  const movedAny = !!lf && Object.values(state.settings.layout?.[lf] || {}).some(ms => Object.values(ms).some(moved));
  const [edit, setEdit] = useState<Partial<Record<SigForm, Sig[]>>>({});
  const saved = sigsSaved(state.settings, form); const list = edit[form] ?? saved;
  const changed = !sameSigs(list, saved);
  const setList = (v: Sig[]) => setEdit({ ...edit, [form]: v });
  // αλλαγές σε όποιο έντυπο (και σε όσα δεν φαίνονται τώρα): μπάρα «Δεν αποθηκεύτηκαν» και ερώτηση πριν φύγεις
  const dirtyForms = SIG_FORMS.filter(f => edit[f] && !sameSigs(edit[f]!, sigsSaved(state.settings, f)));
  const saveForms = async () => {
    const sigs = { ...(state.settings.sigs || {}) }; let layout = state.settings.layout;
    for (const f of dirtyForms) {
      const v = sigsClean(edit[f]!); sigs[f] = v; const l = f === 'reports' ? null : f as LayoutForm;
      if (l && layout?.[l] && v.length !== sigsSaved(state.settings, f).length) layout = { ...layout, [l]: dropSigMoves(layout[l]!) };
    }
    const ok = await run({ t: 'setSettings', settings: { sigs, ...(layout !== state.settings.layout ? { layout } : {}) }, text: 'υπογραφές ' + dirtyForms.map(SIG_LABEL).join(', ') }, false);
    if (ok) setEdit({});
    return ok;
  };
  usePending(dirtyForms.length > 0, { label: 'Υπογραφές', save: saveForms, discard: () => setEdit({}) });
  const save = async () => {
    const v = sigsClean(list);
    if (await run({ t: 'setSettings', settings: { sigs: { ...(state.settings.sigs || {}), [form]: v }, ...layoutFor(v.length) }, text: 'υπογραφές ' + SIG_LABEL(form) + ': ' + sigsText(v) }, false)) { setEdit({ ...edit, [form]: undefined }); toast({ text: 'Αποθηκεύτηκαν οι υπογραφές: ' + SIG_LABEL(form) }); }
  };
  const reset = async () => {
    const all = { ...(state.settings.sigs || {}) }; delete all[form];
    if (await run({ t: 'setSettings', settings: { sigs: all, ...layoutFor(sigDefaults(state.settings, form).length) }, text: 'υπογραφές ' + SIG_LABEL(form) + ': όπως το έντυπο' }, false)) { setEdit({ ...edit, [form]: undefined }); toast({ text: 'Οι υπογραφές ' + SIG_LABEL(form) + ' είναι πάλι όπως το έντυπο' }); }
  };
  const made = MADE_FORMS.includes(form);
  return html`<${Card} title="Υπογραφές" actions=${html`<${Select} className="ui-select" aria-label="Έντυπο" value=${form} onChange=${(e: any) => setForm(e.target.value)}>${SIG_FORMS.map(f => html`<option key=${f} value=${f}>${SIG_LABEL(f) + (edit[f] && !sameSigs(edit[f]!, sigsSaved(state.settings, f)) ? ' •' : '')}</option>`)}<//>`}>
    <p className="note" style=${{ marginTop: 0 }}>Με τη σειρά που φαίνονται στο χαρτί, από αριστερά προς τα δεξιά. Οι λέξεις της μονάδας αλλάζουν μόνες τους όταν αλλάζει ο τύπος της (π.χ. ΔΚΤΗΣ ΙΛΗΣ → ΔΚΤΗΣ ΛΟΧΟΥ). Το όνομα γράφεται λίγο πιο κάτω, για να χωρά η υπογραφή.
      ${form === 'reports' ? ' Στα Έντυπα μπαίνουν όπου έχει {ΥΠΟΓΡΑΦΕΣ} ή υπογραφές του προτύπου (αλλιώς κάτω από τον πίνακα), εκτός αν το έντυπο έχει δικές του.' : made ? ' Αρχικά καμία. Μπαίνουν μία γραμμή κάτω από κάθε φύλλο, μοιρασμένες στο πλάτος του. Για μία φορά μόνο: «Υπογραφές…» δίπλα στο «Βγάλε το Excel».' : ' Για μία φορά μόνο: «Υπογραφές…» δίπλα στο «Βγάλε το Excel».'}</p>
    <${SigEditor} value=${list} onChange=${setList} id=${'sg-' + form}/>
    ${form === 'outs' && isOutsAll(state.settings) && html`<${OutsSig2}/><${OutsAdik}/>`}
    <label className="ui-checkrow" style=${{ marginTop: '10px' }} data-tip="Σε όλα τα έντυπα και τα Excel, εκτός από την ΗΚΑΙ που έχει πάντα την κεφαλίδα αριστερά: ημερομηνία (τόπος) πάνω αριστερά και κεφαλίδα (μονάδα) πάνω δεξιά. Ξετσέκαρε για την παλιά διάταξη."><input type="checkbox" className="ui-check" aria-label="Κεφαλίδα πάνω δεξιά, ημερομηνία πάνω αριστερά" checked=${!state.settings.hdLeft}
      onChange=${(e: any) => run({ t: 'setSettings', settings: { hdLeft: e.target.checked ? undefined : true }, text: 'κεφαλίδα και ημερομηνία: ' + (e.target.checked ? 'ημερομηνία αριστερά, κεφαλίδα δεξιά' : 'παλιά διάταξη') }, false)}/> Κεφαλίδα πάνω δεξιά, ημερομηνία πάνω αριστερά</label>
    <div className="toolbar" style=${{ marginTop: '12px' }}><${Button} disabled=${!changed} why="Δεν άλλαξε κάτι" onClick=${save}>Αποθήκευση<//>
      ${changed && html`<${Button} variant="ghost" onClick=${() => setEdit({ ...edit, [form]: undefined })}>Άκυρο<//>`}
      ${(sigsCustom(state.settings, form) || changed) && html`<${Button} variant="ghost" onClick=${reset} data-tip=${'Όπως το έντυπο: ' + sigsText(sigDefaults(state.settings, form))}>Όπως το έντυπο<//>`}
      ${lf ? html`<${Button} variant="outline" style=${{ marginLeft: 'auto' }} onClick=${() => setLay(true)} data-tip="Σύρε κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις πάνω στο χαρτί">Θέσεις στο χαρτί…${movedAny ? ' •' : ''}<//>` : html`<span className="muted" style=${{ marginLeft: 'auto', fontSize: '13px' }}>Θέσεις στο χαρτί: σε κάθε έντυπο, από το «Υπογραφές…»</span>`}</div>
    ${lay && lf && html`<${LayoutDialog} title=${SIG_LABEL(form)} form=${lf} sigs=${sigsClean(list)} initial=${state.settings.layout?.[lf]} onClose=${() => setLay(false)} onSave=${saveLayout}
      req=${(l: Layout) => ({ form: lf, date: today, sigs: changed ? sigsClean(list) : undefined, layout: l })}/>`}
  <//>`;
}

// Υπηρεσίες ανά έντυπο (ΣΒΕΝ, ΣΠΕΝ, δικά σου, από λίστα: Michael 22/10): ενεργές ή όχι (Michael, 20/10), ένοπλες ή άοπλες (Κ-Υ1), νέες υπηρεσίες
function BlocksCard() {
  const { state, run } = useStore(); const toast = useToast();
  const [pick, setPick] = useState<Phase>(state.settings.phase || 'sven'); const [add, setAdd] = useState(false); const [ed, setEd] = useState<string | null>(null); const [ver, setVer] = useState<string | null>(null); const [ren, setRen] = useState(false); const [newPh, setNewPh] = useState(false); const [dl, setDl] = useState<{ id: string; k?: 'ly' | 'dy'; name: string } | null>(null);
  const phases = phaseList(state.settings); const cur = phases.find(x => x.id === pick) || phases[0]; const phase = cur.id;
  const list = blocksOf(state.settings, phase) || [];
  const bad = useMemo(() => codeErrors(state.settings), [state.settings]);
  const delWhy = cur.custom ? phaseDelWhy(state, phase) : '';
  const del = async () => { if (await run({ t: 'delPhase', id: phase }, false)) { setPick(state.settings.phase || 'sven'); toast({ text: 'Διαγράφηκε η ΦΡΟΥΡΑ ' + cur.name }); } };
  // ΣΒΕΝ/ΣΠΕΝ δεν διαγράφονται: «Κρύψε» (μένουν ως βάση των δικών σου εντύπων)· τα κρυμμένα ξαναφαίνονται από τη γραμμή κάτω
  const hide = async (id: 'sven' | 'spen', on: boolean) => { if (await run({ t: 'hidePhase', id, hide: on }, false)) { if (on) setPick(state.settings.phase || 'sven'); toast({ text: 'ΦΡΟΥΡΑ ' + PHASE_NAME[id] + (on ? ': κρύφτηκε από τις λίστες' : ': φαίνεται ξανά') }); } };
  const hiddenPh = (state.settings.phasesOff || []) as ('sven' | 'spen')[];
  // διαγραμμένες υπηρεσίες του εντύπου (και ο Λ/Υ-Δ/Υ μόνος του): επαναφορά
  type Gone = { id: string; k?: 'ly' | 'dy'; name: string; day: string };
  const goneList = list.flatMap((b): Gone[] => (b.kind === 'ly' ? b.posts.filter(x => x.gone).map(x => ({ id: b.id, k: x.k as 'ly' | 'dy', name: x.label, day: x.gone! })) : b.gone ? [{ id: b.id, k: undefined, name: b.name, day: b.gone }] : []));
  const restore = async (g: { id: string; k?: 'ly' | 'dy'; name: string }) => { if (await run({ t: 'restoreBlock', phase, id: g.id, k: g.k }, false)) toast({ text: 'Ξαναμπήκε: ' + g.name }); };
  // ετικέτες και μία μικρή γραμμή ανά υπηρεσία (Michael, 3/12): τα στοιχεία που έδειχνε η παλιά γραμμή, χωρίς τα κουμπιά «Ένοπλη» και «Όπλο» (αλλάζουν στο παράθυρο)
  const hrsOf = (b: BlockDef) => (b.shift || b.posts.some(x => x.rot != null) ? 'βάρδιες' : [...new Set(b.posts.filter(x => !x.hidden && x.hrs && x.hrs !== 'ημέρα').map(x => x.hrs))].join(' · '));
  const rowTags = (b: BlockDef) => {
    const unarmedSeats = b.posts.filter(x => !x.hidden && x.unarmed).length;
    return html`${b.hidden && html`<${Badge} tone="warn">ανενεργή<//>`}
      ${b.armed ? html`<${Badge} tone="info">Ένοπλη<//>` : b.only === 'unarmed' && b.who !== 'cadre' ? html`<${Badge} tone="ok">Αυστηρά άοπλη<//>` : html`<${Badge} tone="outline">Άοπλη<//>`}
      ${b.armed && b.armWeapon === 'post' && html`<${Badge} tone="outline">όπλο της θέσης<//>`}${b.armed && unarmedSeats > 0 && html`<${Badge} tone="outline">${unarmedSeats} ${unarmedSeats === 1 ? 'άοπλη θέση' : 'άοπλες θέσεις'}<//>`}
      ${b.stay && html`<${Badge} tone="outline">${'ίδια άτομα ' + b.stay.days + ' μέρες' + (b.stay.at ? ' · αλλαγή ' + b.stay.at : '')}<//>`}
      ${b.custom && html`<${Badge} tone="outline">δική σου<//>`}${b.who === 'cadre' && html`<${Badge} tone="outline">μόνο στελέχη<//>`}`;
  };
  const rowLine = (b: BlockDef) => { const ps = b.posts.filter(x => !x.hidden); const h = hrsOf(b);
    return ps.length + ' ' + (ps.length === 1 ? 'θέση' : 'θέσεις') + (blockShape(b).per > 1 ? ' (' + blockShape(b).nums + ' νούμερα × ' + blockShape(b).per + ')' : '') + (h ? ' · ' + (h === 'βάρδιες' ? h : 'ώρες ' + h) : '')
      + (b.from || b.to ? ' · ισχύει ' + (b.from ? 'από ' + dmy(b.from) : '') + (b.from && b.to ? ' ' : '') + (b.to ? 'έως ' + dmy(b.to) : '') : '') + ' · κωδικοί ' + ps.map(x => x.code || '?').join(', '); };
  // «Πιο πάνω/κάτω» = η εντολή editBlock με move προς την προηγούμενη/επόμενη ορατή υπηρεσία (ο Λ/Υ-Δ/Υ και οι διαγραμμένες μένουν στη θέση τους)
  const all = blocksOf(state.settings, phase) || [];
  const moveOf = (id: string, dir: -1 | 1) => { const i = all.findIndex(x => x.id === id); for (let j = i + dir; j >= 0 && j < all.length; j += dir) { if (all[j].kind === 'ly') return 0; if (!all[j].gone) return j - i; } return 0; };
  const move = (b: BlockDef, dir: -1 | 1) => run({ t: 'editBlock', phase, id: b.id, name: b.name, n: 0, hrs: {}, move: moveOf(b.id, dir) });
  const rows = list.filter(b => !b.gone && b.kind !== 'ly');
  return html`<${Card} title="Υπηρεσίες">
    <div className="bkph" role="group" aria-label="Έντυπο υπηρεσιών">${phases.map(x => html`<button key=${x.id} type="button" className="ui-chip" aria-pressed=${x.id === phase} data-tip=${x.custom ? 'Δικό σου έντυπο υπηρεσιών, βγαίνει στο Excel με το έντυπο της ' + PHASE_NAME[x.base] : x.id === 'sven' ? '2 πίνακες θαλαμοφυλάκων και μαγειρεία' : 'Θαλαμοφύλακες, οπλοφύλακες, σκοποί, ΤΑΕ, μαγειρεία'} onClick=${() => setPick(x.id)}>ΦΡΟΥΡΑ ${x.name}${x.id === (state.settings.phase || 'sven') ? html` <small className="bkph__now">ισχύει τώρα</small>` : ''}</button>`)}
      <${Button} variant="outline" size="sm" onClick=${() => setNewPh(true)}>+ Νέο έντυπο…<//></div>
    ${newPh && html`<${PhaseDialog} from=${phase} onClose=${(nid?: Phase) => { setNewPh(false); if (nid) setPick(nid); }}/>`}
    ${bad.length > 0 && html`<${Alert} tone="warn"><span><b>Κωδικοί που θέλουν διόρθωση</b> (Επεξεργασία στην υπηρεσία τους): ${bad.join(' · ')}</span><//>`}
    <p className="note" style=${{ marginTop: 0 }}>Διάλεξε πάνω ποιου εντύπου τις υπηρεσίες βλέπεις (η ΦΡΟΥΡΑ που ισχύει αλλάζει από τις Θέσεις). Σε ένοπλη θέση δεν μπαίνει όποιος έχει ΕΑ, ΕΥ, ΕΟ, ΝΟΣ ή ΣΤΕΠ.</p>
    ${cur.custom && html`<div className="toolbar" style=${{ marginBottom: '8px' }}><span className="muted" style=${{ fontSize: '13px' }}>Δικό σου έντυπο · βγαίνει στο Excel με το έντυπο της ${PHASE_NAME[cur.base]}</span>
      <${Button} size="sm" variant="ghost" style=${{ marginLeft: 'auto' }} onClick=${() => setRen(true)}>Μετονομασία…<//><${Button} size="sm" variant="ghost" disabled=${!!delWhy} why=${delWhy} onClick=${del}>Διαγραφή<//></div>`}
    ${!cur.custom && html`<div className="toolbar" style=${{ marginBottom: '8px' }}><span className="muted" style=${{ fontSize: '13px' }}>Η ΦΡΟΥΡΑ ${cur.name} δεν διαγράφεται· κρύβεται από τις λίστες και μένει ως βάση των δικών σου εντύπων</span>
      <${Button} size="sm" variant="ghost" style=${{ marginLeft: 'auto' }} disabled=${phase === (state.settings.phase || 'sven') || phases.length < 2} why=${phase === (state.settings.phase || 'sven') ? 'Ισχύει τώρα: διάλεξε πρώτα άλλο έντυπο στις Θέσεις' : 'Πρέπει να μείνει τουλάχιστον ένα έντυπο'} onClick=${() => hide(cur.id as 'sven' | 'spen', true)}>Κρύψε<//></div>`}
    ${list.filter(b => b.kind === 'ly').flatMap(b => b.posts.filter(x => !x.gone).map(x => html`<div key=${'ly:' + x.k} className="bkrow"><span className="bkrow__n"></span><span className="bkrow__main" style=${x.hidden ? { opacity: 0.6 } : undefined}><b>${x.label}</b><small className="bkrow__line">${x.hidden ? 'ανενεργός' : 'ενεργός'} · κωδικός ${x.code || '?'}</small></span>
      <span className="bkrow__ctl"><label className="ui-checkrow bkrow__on" data-tip=${x.hidden ? 'Ανενεργός: δεν γράφεται στην ΗΚΑΙ (πίσω όψη), στη ΦΡΟΥΡΑ και δεν μπαίνει μόνιμο άτομο. Οι υπηρεσίες που έγιναν μένουν στον έλεγχο. Τσέκαρε για να ξαναμπεί.' : 'Ξετσέκαρε για να μη γράφεται στην ΗΚΑΙ και στη ΦΡΟΥΡΑ, χωρίς να σβηστεί.'}><input type="checkbox" className="ui-check" aria-label=${'Ενεργός: ' + x.label} checked=${!x.hidden} onChange=${(e: any) => run({ t: 'setLyPost', phase, k: x.k as 'ly' | 'dy', hidden: !e.target.checked })}/> Ενεργός</label>
      <${Button} size="sm" variant="outline" onClick=${() => setEd(b.id)}>Επεξεργασία<//><${MenuBtn} variant="ghost" size="sm" glyph="⋯" caretOnly=${true} label=${'Περισσότερα: ' + x.label} tip="Διαγραφή" items=${[{ label: 'Διαγραφή…', fn: () => setDl({ id: b.id, k: x.k as 'ly' | 'dy', name: x.label }) }]}/></span></div>`))}
    ${rows.map((b, n) => html`<div key=${b.id} className="bkrow">
      <span className="bkrow__n">${n + 1}</span>
      <span className="bkrow__main" style=${b.hidden ? { opacity: 0.75 } : undefined}><span className="bkrow__top"><b className="bkrow__name">${b.name}</b>${rowTags(b)}</span>
        <small className="bkrow__line" data-tip=${rowLine(b)}>${rowLine(b)}</small>
        ${b.hidden && html`<label className="ui-checkrow bkrow__keep" data-tip="Η ανενεργή υπηρεσία δεν μπαίνει στο πρόγραμμα, αλλά το μπλοκ της μένει στο έντυπο (άγραφο, χωρίς ονόματα). Ξετσέκαρε για να φεύγει από το έντυπο."><input type="checkbox" className="ui-check" aria-label=${'Να μένει στο έντυπο: ' + b.name} checked=${!!b.keep} onChange=${(e: any) => run({ t: 'setBlock', phase, id: b.id, patch: { keep: e.target.checked } })}/> Να μένει στο έντυπο</label>`}</span>
      <span className="bkrow__ctl"><label className="ui-checkrow bkrow__on" data-tip=${b.hidden ? 'Ανενεργή: δεν μπαίνει στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο. Οι υπηρεσίες που έγιναν μένουν στον έλεγχο υπηρεσιών. Τσέκαρε για να ξαναμπεί.' : 'Ξετσέκαρε για να μη μπαίνει πια στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο, χωρίς να σβηστεί. Οι υπηρεσίες που έγιναν μένουν στον έλεγχο υπηρεσιών.'}><input type="checkbox" className="ui-check" aria-label=${'Ενεργή: ' + b.name} checked=${!b.hidden} onChange=${(e: any) => run({ t: 'setBlock', phase, id: b.id, patch: { hidden: !e.target.checked } })}/> Ενεργή</label>
        <${Button} size="sm" variant="outline" aria-label=${'Επεξεργασία: ' + b.name} onClick=${() => setEd(b.id)}>Επεξεργασία<//>
        <${MenuBtn} variant="ghost" size="sm" glyph="⋯" caretOnly=${true} label=${'Περισσότερα: ' + b.name} tip="Πιο πάνω, πιο κάτω, νέα έκδοση, διαγραφή" items=${[
          { label: 'Πιο πάνω', disabled: !moveOf(b.id, -1), tip: 'Μπαίνει νωρίτερα στην αυτόματη συμπλήρωση', fn: () => move(b, -1) },
          { label: 'Πιο κάτω', disabled: !moveOf(b.id, 1), tip: 'Μπαίνει αργότερα στην αυτόματη συμπλήρωση', fn: () => move(b, 1) },
          { label: 'Νέα έκδοση από…', disabled: !!b.hidden, tip: 'Αντίγραφο της υπηρεσίας με άλλες ρυθμίσεις από μια μέρα και μετά· η παλιά τελειώνει την προηγούμενη μέρα', fn: () => setVer(b.id) },
          { sep: true }, { label: 'Διαγραφή…', fn: () => setDl({ id: b.id, name: b.name }) }]}/></span></div>`)}
    ${(goneList.length > 0 || hiddenPh.length > 0) && html`<p className="note" style=${{ marginBottom: 0 }}>${goneList.length > 0 && html`<span>Διαγραμμένες: ${goneList.map((g, i) => html`<span key=${g.id + (g.k || '')}>${i ? ', ' : ''}${g.name} (${dmy(g.day)}) · <a href="#" onClick=${(e: any) => { e.preventDefault(); restore(g); }}>Επαναφορά</a></span>`)}. Οι περασμένες υπηρεσίες τους μένουν στον Έλεγχο.</span>`}
      ${hiddenPh.length > 0 && html`<span> Κρυμμένα έντυπα: ${hiddenPh.map((id, i) => html`<span key=${id}>${i ? ', ' : ''}ΦΡΟΥΡΑ ${PHASE_NAME[id]} · <a href="#" onClick=${(e: any) => { e.preventDefault(); hide(id, false); }}>Επαναφορά</a></span>`)}</span>`}</p>`}
    <div style=${{ marginTop: '8px' }}><${Button} variant="outline" size="sm" onClick=${() => setAdd(true)}>+ Νέα υπηρεσία στη ΦΡΟΥΡΑ ${cur.name}<//></div>
    ${add && html`<${AddBlockDialog} phase=${phase} onClose=${() => setAdd(false)}/>`}
    ${dl && html`<${Dialog} title=${'Διαγραφή: ' + dl.name} description="Φεύγει από τις λίστες, τις θέσεις, την αυτόματη συμπλήρωση, το έντυπο και τις επιλογές. Οι υπηρεσίες που έγιναν μένουν στον Έλεγχο με τον κωδικό τους. Όσες έχουν μπει για αύριο και μετά βγαίνουν. Μπορείς να την επαναφέρεις από τη γραμμή «Διαγραμμένες»." onClose=${() => setDl(null)}
      footer=${html`<${Button} variant="outline" onClick=${() => setDl(null)}>Άκυρο<//><${Button} onClick=${async () => { const d = dl; setDl(null); if (await run({ t: 'delBlock', phase, id: d.id, k: d.k }, false)) toast({ text: 'Διαγράφηκε: ' + d.name }); }}>Διαγραφή<//>`}><span/><//>`}
    ${ren && html`<${PhaseDialog} edit=${phase} onClose=${() => setRen(false)}/>`}
    ${ed && html`<${EditBlockDialog} phase=${phase} b=${list.find(x => x.id === ed)} onClose=${() => setEd(null)}/>`}
    ${ver && html`<${VersionDialog} phase=${phase} b=${list.find(x => x.id === ver)} onClose=${() => setVer(null)}/>`}
  <//>`;
}
// «Νέα έκδοση από…» (Michael, 1/12): αντίγραφο της υπηρεσίας από μια μέρα και μετά· η παλιά τελειώνει την προηγούμενη. Μετά αλλάζεις τις ρυθμίσεις του αντιγράφου με «Επεξεργασία»
function VersionDialog({ phase, b, onClose }: P) {
  const { run, today } = useStore(); const toast = useToast(); const min = addDays(today, 1);
  const [d, setD] = useState<string>(b.from && b.from >= min ? addDays(b.from, 1) : min);
  const why = !d ? 'Λείπει: Μέρα' : d < min ? 'Από αύριο και μετά' : b.from && d <= b.from ? 'Μετά την πρώτη μέρα της υπηρεσίας (' + dmy(b.from) + ')' : b.to && d > b.to ? 'Μέχρι την τελευταία μέρα της υπηρεσίας (' + dmy(b.to) + ')' : '';
  const save = async () => { if (await run({ t: 'blockVersion', phase, id: b.id, from: d }, false)) { onClose(); toast({ text: b.name + ': νέα έκδοση από ' + dmy(d) }); } };
  return html`<${Dialog} title=${'Νέα έκδοση: ' + b.name} description="Φτιάχνει αντίγραφο της υπηρεσίας που ισχύει από αυτή τη μέρα και μετά. Η παλιά τελειώνει την προηγούμενη μέρα. Μετρούν μαζί στη δικαιοσύνη και έχουν την ίδια στήλη στον Έλεγχο υπηρεσιών." onClose=${onClose}
    footer=${html`<${Why} text=${why}/><${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!!why} why=${why} onClick=${save}>Δημιουργία<//>`}>
    <div className="field"><label className="field__label" htmlFor="vb-d">Από τη μέρα</label><${DateField} id="vb-d" className="ui-input" min=${min} value=${d} onChange=${(e: any) => setD(e.target.value || '')}/></div>
  <//>`;
}
function EditBlockDialog({ phase, b, onClose }: P) {
  const { run } = useStore(); const toast = useToast();
  const form = useBlockForm(b, phase); const { f } = form; const dirty = useDirty([f]);
  const save = async () => { if (await run(form.cmd(), false)) { onClose(); toast({ text: 'Αποθηκεύτηκε: ' + (b.kind === 'ly' ? b.name : f.name.trim() || b.name) }); } };
  return html`<${Dialog} title=${'Επεξεργασία: ' + b.name} description=${b.kind === 'ly' ? 'Ο Λ/Υ και ο Δ/Υ αλλάζουν μόνο κωδικό.' : 'Όλα αλλάζουν όπως στη «Νέα υπηρεσία». Όσες θέσεις φύγουν κρατούν το ιστορικό τους.'} onClose=${onClose}
    dirty=${dirty && 'Οι αλλαγές δεν αποθηκεύτηκαν. Αν κλείσεις, χάνονται.'}
    footer=${html`<${Why} text=${form.why}/><${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!!form.why} why=${form.why} onClick=${save}>Αποθήκευση<//>`}>
    <${BlockForm} form=${form} id="eb"/>
  <//>`;
}
// Αργίες (10 §4β): ΣΚ μετρούν πάντα· οι επίσημες βγαίνουν μόνες τους κάθε χρονιά (και από το Πάσχα)· εδώ αφαιρείς όποια
// δεν ισχύει για τη μονάδα και προσθέτεις δικές σου
function HolidaysCard() {
  const { state, run, today } = useStore();
  const [d, setD] = useState(''); const [n, setN] = useState(''); const [old, setOld] = useState(false);
  const st = state.settings; const off = st.holidaysOff || []; const y = +today.slice(0, 4);
  const gen = [y, y + 1].flatMap(yy => Object.entries(greekHolidays(yy)));
  const all = [...gen.filter(([k]) => !off.includes(k) && !st.holidays[k]).map(([k, v]) => ({ k, v, gen: true })), ...Object.entries(st.holidays).map(([k, v]) => ({ k, v, gen: false }))].sort((a, b) => a.k.localeCompare(b.k));
  // οι περασμένες κρυμμένες (UX Μ4): μένουν μόνο από σήμερα και μετά, με «Δείξε και τις παλιές»
  const past = all.filter(x => x.k < today).length; const list = old ? all : all.filter(x => x.k >= today);
  const removed = gen.filter(([k]) => off.includes(k));
  const save = (settings: Partial<Settings>, text: string) => run({ t: 'setSettings', settings, text });
  const drop = (x: { k: string; v: string; gen: boolean }) => {
    if (x.gen) return save({ holidaysOff: [...off, x.k] }, 'αφαιρέθηκε η αργία ' + x.v + ' ' + dmy(x.k));
    const h = { ...st.holidays }; delete h[x.k]; return save({ holidays: h }, 'αφαιρέθηκε η αργία ' + x.v + ' ' + dmy(x.k));
  };
  return html`<${Card} title="Αργίες">
    <p className="note" style=${{ marginTop: 0 }}>Σάββατο και Κυριακή μετρούν πάντα ως αργία. Οι επίσημες αργίες (και οι κινητές από το Πάσχα) μπαίνουν μόνες τους κάθε χρονιά· αφαίρεσε όποια δεν ισχύει για τη μονάδα και πρόσθεσε δικές σου. Μετρούν στον έλεγχο υπηρεσιών και στον κανόνα «όχι αργία δύο φορές στη σειρά».</p>
    <ul className="hist">${list.map(x => html`<li key=${x.k} className=${x.k < today ? 'muted' : ''}><span className="nw">${dow(x.k)} ${dmy(x.k)}</span> <b>${x.v}</b> ${x.gen ? html`<${Badge}>επίσημη<//>` : html`<${Badge} tone="info">δική σου<//>`} ${x.gen ? html`<${Button} size="sm" variant="ghost" onClick=${() => drop(x)} data-tip="Δεν μετρά ως αργία για τη μονάδα (επαναφέρεται από κάτω)">Δεν ισχύει για εμάς<//>` : html`<${Button} size="sm" variant="ghost" aria-label=${'Διαγραφή ' + x.v} data-tip="Διαγραφή (με αναίρεση)" onClick=${() => drop(x)}>✕<//>`}</li>`)}</ul>
    ${past > 0 && html`<${Button} variant="link" onClick=${() => setOld(!old)}>${old ? 'Κρύψε τις παλιές' : 'Δείξε και τις παλιές (' + past + ')'}<//>`}
    ${removed.length > 0 && html`<details className="note"><summary>Επίσημες που δεν ισχύουν για εμάς (${removed.length})</summary><ul className="hist">${removed.map(([k, v]) => html`<li key=${k}><span className="nw">${dow(k)} ${dmy(k)}</span> ${v} <${Button} size="sm" variant="ghost" onClick=${() => save({ holidaysOff: off.filter(x => x !== k) }, 'ξανά αργία ' + v + ' ' + dmy(k))}>Επαναφορά<//></li>`)}</ul></details>`}
    <div className="field-row" style=${{ alignItems: 'flex-end' }}><div className="field"><label className="field__label" htmlFor="hol-d">Ημερομηνία</label><${DateField} id="hol-d" className="ui-input" value=${d} onChange=${(e: any) => setD(e.target.value)}/></div>
      <div className="field"><label className="field__label" htmlFor="hol-n">Όνομα</label><input id="hol-n" className="ui-input" placeholder="π.χ. Τοπική εορτή" value=${n} onChange=${(e: any) => setN(e.target.value)}/></div>
      <div className="field" style=${{ flex: 0 }}><${Button} disabled=${!d || !n.trim()} why=${missingOf([['Ημερομηνία', d], ['Όνομα', n.trim()]])} onClick=${async () => { if (await save({ holidays: { ...st.holidays, [d]: n.trim() }, holidaysOff: off.filter(x => x !== d) }, 'νέα αργία ' + n.trim() + ' ' + dmy(d))) { setD(''); setN(''); } }}>Πρόσθεσε<//></div></div>
  <//>`;
}
// Επαναφορά από αντίγραφο (έρευνα §4.2): πριν την επαναφορά κρατιέται αντίγραφο της τωρινής βάσης
function BackupsCard() {
  const toast = useToast(); const usb = useUsbCopy(); const { boot, today } = useStore();
  const [list, setList] = useState<BackupInfo[] | null>(null); const [pick, setPick] = useState<BackupInfo | null>(null);
  const load = () => window.api.listBackups().then(setList);
  useEffect(() => { load(); }, []);
  const imp = async () => { const r = await window.api.importBackup(); if (!r) return; if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } await load(); toast({ text: 'Το αντίγραφο μπήκε στη λίστα. Πάτα «Επαναφορά» δίπλα του.' }); };
  return html`<${Card} title="Αντίγραφα ασφαλείας">
    <p style=${{ marginTop: 0 }}>Αυτόματα: ένα κάθε μέρα και πριν από κάθε εισαγωγή, στον φάκελο data\\backups. Επειδή είναι στον ίδιο δίσκο, πάρε και <b>αντίγραφο σε USB</b> κάθε ${USB_DAYS} μέρες.
      Τελευταίο σε USB: <b className=${usbDue(boot.lastUsb, today) ? 'txt-bad' : ''}>${boot.lastUsb ? dow(boot.lastUsb) + ' ' + dmy(boot.lastUsb) : 'ποτέ'}</b>.</p>
    <div className="toolbar"><${Button} onClick=${async () => { if (await usb()) load(); }}>Αντίγραφο σε USB…<//><${Button} variant="outline" onClick=${imp} data-tip="Για καινούργιο PC ή αν χάλασε η βάση: διάλεξε ένα ilh_….db από το USB και μετά «Επαναφορά»">Φέρε αντίγραφο από USB…<//><${Button} variant="ghost" onClick=${() => window.api.openFolder('backups')}>Άνοιξε τον φάκελο<//></div>
    ${!list ? 'Φόρτωση…' : !list.length ? html`<p className="note">Δεν υπάρχει ακόμα αντίγραφο. Το πρώτο κρατιέται αυτόματα σήμερα.</p>` : html`<ul className="hist">${list.slice(0, 15).map(b => html`<li key=${b.name}><span className="nw">${dow(b.day)} ${dmy(b.day)}</span> ${b.label} <span className="muted">${Math.round(b.size / 1024)} KB</span> <${Button} size="sm" variant="outline" onClick=${() => setPick(b)}>Επαναφορά<//></li>`)}</ul>`}
    ${pick && html`<${Dialog} role="alertdialog" title="Επαναφορά από αντίγραφο" description=${dmy(pick.day) + ' · ' + pick.label} onClose=${() => setPick(null)}
      footer=${html`<${Button} variant="outline" data-autofocus="" onClick=${() => setPick(null)}>Άκυρο<//><${Button} variant="destructive" onClick=${async () => { const r = await window.api.restoreBackup(pick.name); setPick(null); if (!r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); }}>Επαναφορά και επανεκκίνηση<//>`}>
      <p style=${{ margin: 0 }}>Τα δεδομένα θα γυρίσουν όπως ήταν στο αντίγραφο. Ό,τι έγινε μετά χάνεται, αλλά η τωρινή βάση κρατιέται πρώτα ως αντίγραφο «πριν-επαναφορά», οπότε μπορείς να γυρίσεις πίσω.</p><//>`}
  <//>`;
}

// Υπηρεσίες και αργίες σε τέσσερα κομμάτια (UX Μ4: πριν μία σελίδα 3.000 px): οι δύο πίνακες «μπαίνει ή όχι» δίπλα δίπλα
const DUTY_SUBS: [string, string][] = [['blocks', 'Υπηρεσίες'], ['si', 'Σ.Ι.'], ['stat', 'Καταστάσεις'], ['hol', 'Αργίες']];
function DutySection() {
  const nav = useNav();
  const sub: string = DUTY_SUBS.some(([k]) => k === nav.params.dsub) ? nav.params.dsub : 'blocks';
  return html`<div className="stack"><${Segmented} value=${sub} onChange=${(v: string) => requestLeave(() => nav.set({ dsub: v === 'blocks' ? undefined : v }))} items=${DUTY_SUBS.map(([value, label]) => ({ value, label }))}/>
    ${sub === 'si' ? html`<${SiCard}/>` : sub === 'stat' ? html`<${StatCard}/>` : sub === 'hol' ? html`<${HolidaysCard}/>` : html`<${BlocksCard}/>`}</div>`;
}

// Ρυθμίσεις: υπο-μενού αριστερά, ένα κομμάτι τη φορά (Michael, 13/10: «Ρυθμίσεις σαν οθόνη»). Τα παλιά tab (settings) ανοίγουν το «Μονάδα».
const SET_SECTIONS: [string, string][] = [['unit', 'Μονάδα και έντυπα'], ['heads', 'Επικεφαλίδες εγγράφων'], ['rooms', 'Θάλαμοι και ουλαμοί'], ['duty', 'Υπηρεσίες και αργίες'], ['cadreDuty', 'Υπηρεσίες στελεχών'], ['assets', 'Μητρώο οπλισμού'], ['lists', 'Λίστες'], ['import', 'Εισαγωγή Δυναμολογίου'], ['files', 'Αρχεία Excel'], ['names', 'Ονόματα αρχείων'], ['templates', 'Πρότυπα εφαρμογής'], ['excel', 'Γράμματα Excel'], ['look', 'Εμφάνιση'], ['screens', 'Οθόνες και καρτέλες'], ['clock', 'Ώρα και ζώνη ώρας'], ['esso', 'ΕΣΣΟ'], ['backup', 'Αντίγραφα ασφαλείας'], ['update', 'Ενημερώσεις']];
// Οθόνες και καρτέλες που φαίνονται (shown.ts): μόνο εμφάνιση, τα δεδομένα και τα αρχεία Excel/Word δεν αλλάζουν
function ScreensCard() {
  const { state, run } = useStore(); const st = state.settings;
  const nm = (v: string) => (v === 'hkai' ? HK() : SCREEN_TABLE.find(x => x[0] === v)![1]);
  const save = (id: string, hidden: boolean, what: string) => { const t = (hidden ? 'απόκρυψη ' : 'εμφάνιση ') + what; run({ t: 'setSettings', settings: { hide: hideNext(st, id, hidden) }, text: t }, t); };
  const row = ([v, , locked, tabs]: (typeof SCREEN_TABLE)[number]) => {
    const on = isShown(st, v);
    return html`<div key=${v} className=${'scr__row' + (on ? '' : ' is-off')}>
      <label className="scr__head"><input type="checkbox" className="ui-switch" role="switch" checked=${on} disabled=${locked} aria-label=${'Η οθόνη ' + nm(v)} onChange=${(e: any) => save(v, !e.target.checked, 'οθόνης «' + nm(v) + '»')}/>
        <span>${nm(v)}</span>${locked && html`<small>🔒 πάντα</small>`}${!on && html`<${Badge}>κρυφή<//>`}</label>
      ${tabs.length > 0 && html`<div className="scr__tabs">${tabs.map(([t, l, tl]) => html`<label key=${t} className="ui-checkrow">
        <input type="checkbox" className="ui-check" checked=${on && isShown(st, v, t)} disabled=${!on || !!tl || lastTab(st, v, t)} onChange=${(e: any) => save(v + '.' + t, !e.target.checked, 'καρτέλας «' + l + '»')}/>
        <span className=${on && isShown(st, v, t) ? undefined : 'is-off'}>${v === 'hkai' && t === 'hkai' ? HK() : l}${tl ? ' 🔒' : ''}</span></label>`)}</div>`}
    </div>`;
  };
  const main = SCREEN_TABLE.filter(x => !['templates', 'guide', 'history', 'diag'].includes(x[0]));   // οι τέσσερις πάντα ανοιχτές χωρίς καρτέλες γράφονται σε μία γραμμή
  const left = main.slice(0, 7), right = main.slice(7);
  const hid = hiddenNow(st, nm);
  const side = [...(!settingShown(st, 'assets') ? ['Μητρώο οπλισμού'] : []), ...(!settingShown(st, 'cadreDuty') ? ['Υπηρεσίες στελεχών'] : [])];
  return html`<${Card} title="Οθόνες και καρτέλες" actions=${html`<${Button} variant="outline" disabled=${!hid.length} data-tip=${hid.length ? 'Δείξε ξανά όλες τις οθόνες και τις καρτέλες' : 'Όλες οι οθόνες και οι καρτέλες φαίνονται ήδη'} onClick=${() => { const t = 'εμφάνιση όλων των οθονών και καρτελών'; run({ t: 'setSettings', settings: { hide: [] }, text: t }, t); }}>Άνοιξε όλες<//>`}>
    <p className="note" style=${{ margin: '0 0 10px' }}>Κλείσε ό,τι δεν χρησιμοποιείς. Φεύγει από το μενού, τις καρτέλες, το «Σήμερα» και την αναζήτηση. <b>Τα στοιχεία μένουν αποθηκευμένα</b> και τα αρχεία Excel/Word βγαίνουν όπως πριν. Άνοιξέ τη ξανά και τα βρίσκεις όλα. Ισχύει αμέσως, με Αναίρεση (Ctrl+Z), και είναι ίδιο σε κάθε PC που ανοίγει αυτά τα δεδομένα.</p>
    <div className="scr"><div>${left.map(row)}</div><div>${right.map(row)}
      <div className="scr__row"><div className="scr__head"><span>Ρυθμίσεις</span><small>🔒 πάντα</small><small>και Οδηγός, Ιστορικό</small></div></div></div></div>
    ${hid.length > 0 && html`<div style=${{ marginTop: '12px' }}><${Alert} tone="info"><span>Κρυφά τώρα: <b>${hid.join(', ')}</b>.${side.length ? ' Μαζί κρύβονται και οι Ρυθμίσεις «' + side.join('» και «') + '».' : ''}</span><//></div>`}
  <//>`;
}
export function TemplatesScreen() {
  const { boot, state } = useStore(); const nav = useNav();
  const want = nav.params.tab === 'settings' ? 'unit' : nav.params.tab;
  const sections = SET_SECTIONS.filter(([k]) => settingShown(state.settings, k));   // ενότητες που εξυπηρετούν μόνο κρυφό κομμάτι κρύβονται μαζί του
  const tab = sections.some(([k]) => k === want) ? want : 'unit';
  const templates = html`<div>
      <div className="ui-card"><ul className="tpl">${boot.templates.map(t => html`<li key=${t.file}><div><b>${t.name}</b> <${Badge} tone="ok">Excel<//>${t.custom && html` <${Badge} tone="info">δικό σου<//>`}<small>${t.file}</small></div>
        ${t.ok ? html`<${Badge} tone="ok">✓ Έτοιμο<//>` : html`<${Badge} tone="bad">Λείπει<//>`}</li>`)}</ul></div>
      <p className="note" style=${{ marginTop: '10px' }}>Για να αλλάξεις ένα έντυπο (π.χ. νέα κεφαλίδα), άνοιξε τον φάκελο templates, βάλε εκεί το δικό σου αρχείο με το ίδιο όνομα. Τα κομμάτια βρίσκονται από τις λέξεις τους (τίτλοι, «Λ/Υ:», ονόματα βαθμών, επικεφαλίδες), όχι από τη θέση τους: κράτα τις λέξεις, τα κελιά μπορούν να μετακινηθούν. Η εφαρμογή γράφει μόνο τιμές και δεν αλλάζει τύπους, στυλ ή διάταξη σελίδας.</p>
      <${Button} variant="outline" onClick=${() => window.api.openFolder('templates')}>Άνοιξε τον φάκελο templates<//>
    </div>`;
  const body = tab === 'unit' ? html`<div className="stack"><${SettingsCard}/><${SigsCard}/><${HkRowsCard}/><${HkColsCard}/><${TypeColsCard}/><${CadreLeaveCard}/></div>` : tab === 'heads' ? html`<${HeadsSection}/>` : tab === 'rooms' ? html`<${RoomsCard}/>` : tab === 'duty' ? html`<${DutySection}/>` : tab === 'cadreDuty' ? html`<${CadreDutyCard}/>` : tab === 'assets' ? html`<${AssetsCard}/>`
    : tab === 'lists' ? html`<${ListsCard}/>` : tab === 'import' ? html`<${ImportCard}/>` : tab === 'files' ? html`<div className="stack"><${SourcesView}/><${FoldersCard}/></div>`
    : tab === 'names' ? html`<${FileNamesCard}/>` : tab === 'excel' ? html`<${XlLookCard}/>` : tab === 'look' ? html`<div className="stack"><${BrandCard}/><${AppearanceCard}/></div>` : tab === 'screens' ? html`<${ScreensCard}/>` : tab === 'backup' ? html`<${BackupsCard}/>` : tab === 'update' ? html`<${UpdatesCard}/>` : tab === 'esso' ? html`<${EssoCards}/>` : tab === 'clock' ? html`<${ClockCard}/>` : templates;
  return html`<div>
    <${PageHeader} title="Ρυθμίσεις" sub="Η μονάδα, οι υπηρεσίες, οι λίστες, τα αρχεία Excel και τα έντυπα που συμπληρώνει η εφαρμογή."/>
    <div className="setgrid">
      <nav className="setnav" aria-label="Ρυθμίσεις">${sections.map(([k, l]) => html`<button key=${k} type="button" aria-current=${tab === k ? 'page' : undefined} onClick=${() => tab !== k && requestLeave(() => nav.set({ tab: k }))}>${k === 'esso' && isUnit(state.settings) ? 'ΕΣΣΟ και κινήσεις' : l}</button>`)}</nav>
      <div className="setbody">${body}</div>
    </div>
  </div>`;
}

// Ώρα και ζώνη ώρας: ισχύει αμέσως (σαν την Εμφάνιση), αποθηκεύεται στις ρυθμίσεις (settings.tz, settings.clockFix)
const ZONES_FALLBACK = ['Europe/Athens', 'Europe/Nicosia', 'Europe/Berlin', 'Europe/London', 'Europe/Istanbul', 'Europe/Sofia', 'Europe/Rome', 'Europe/Paris', 'Africa/Cairo', 'Asia/Dubai', 'America/New_York', 'UTC'];
const zoneList = (): string[] => { try { const f = (Intl as any).supportedValuesOf?.('timeZone') as string[] | undefined; if (f && f.length) return f.includes('UTC') ? f : [...f, 'UTC']; } catch { /* παλιό Chromium */ } return ZONES_FALLBACK; };
const fixTxt = (n: number) => (n === 0 ? '0′' : (n > 0 ? '+' : '−') + Math.abs(n) + '′');
function ClockCard() {
  const { state, run } = useStore(); useNowMin(); const [pickOther, setPickOther] = useState(false);
  const tz = state.settings.tz || '', fix = state.settings.clockFix || 0;
  const mode = tz === 'system' ? 'win' : pickOther || (tz && tz !== DEFAULT_TZ) ? 'other' : 'athens';
  const zones = useMemo(zoneList, []);
  const save = (patch: { tz?: string; clockFix?: number }, text: string) => run({ t: 'setSettings', settings: patch, text }, text);
  const now = nowParts(), os = osParts(), vs = appVsOs();
  const hm = (p: Parts) => String(p.h).padStart(2, '0') + ':' + String(p.mi).padStart(2, '0');
  const iso = now.y + '-' + String(now.mo).padStart(2, '0') + '-' + String(now.d).padStart(2, '0');
  const zname = zoneLabel(tz || DEFAULT_TZ);
  const ms = Date.now() + fix * 6e4; const winOff = -new Date().getTimezoneOffset() * 6e4;
  const off = tz === 'system' ? winOff : zoneOffset(tz || DEFAULT_TZ, ms);
  const dst = !tz || tz === DEFAULT_TZ ? (off > zoneOffset(DEFAULT_TZ, Date.UTC(now.y, 0, 1)) ? ' θερινή' : ' χειμερινή') : '';
  const row = (label: string, help: string, ctl: unknown) => html`<div className="pref"><div><b>${label}</b><small>${help}</small></div>${ctl}</div>`;
  const pickMode = (v: string) => {
    if (v === 'athens') { setPickOther(false); if (tz) save({ tz: '' }, 'Ώρα: Ελλάδα (Αθήνα)'); }
    else if (v === 'win') { setPickOther(false); save({ tz: 'system' }, 'Ώρα: όπως τα Windows'); }
    else setPickOther(true);
  };
  return html`<div className="stack"><${Card} title="Η ώρα της εφαρμογής">
    <div className="clockbig">${DOW_FULL[weekday(iso)]} ${dmy(iso)} · ${hm(now)}<small>Με αυτήν μετρούν όλα: ΗΚΑΙ 08:00, έξοδοι, επιστροφές, ΚΑ ως 06:00, ποιος είναι παρών τώρα, αλλαγή μέρας στα μεσάνυχτα.</small></div>
    <dl className="clockcmp"><dt>Ώρα Windows</dt><dd>${hm(os)} (ζώνη Windows: ${utcLabel(winOff)})</dd><dt>Ζώνη εφαρμογής</dt><dd>${zname}, ${utcLabel(off)}${dst}${fix ? ' · διόρθωση ' + fixTxt(fix) : ''}</dd></dl>
    ${Math.abs(vs) >= 1 && html`<${Alert} tone="warn"><span>Η ώρα των Windows διαφέρει ${durLabel(vs)} από την ώρα της εφαρμογής. Η εφαρμογή μετρά με ${zname}${fix ? ' και διόρθωση ' + fixTxt(fix) : ''}. Αν η ώρα πάνω είναι λάθος, διάλεξε «Όπως τα Windows» ή βάλε διόρθωση.</span><//>`}
  <//>
  <${Card} title="Ρύθμιση">
    ${row('Ζώνη ώρας', 'Προεπιλογή: Ελλάδα. Μετρά σωστά τη θερινή ώρα ακόμα κι αν τα Windows 7 έχουν λάθος ζώνη.', html`<${Segmented} small=${true} value=${mode} onChange=${pickMode} items=${[{ value: 'athens', label: 'Ελλάδα (Αθήνα)' }, { value: 'win', label: 'Όπως τα Windows' }, { value: 'other', label: 'Άλλη…' }]}/>`)}
    ${mode === 'other' && row('Άλλη ζώνη', 'Όλες οι ζώνες του κόσμου· γράψε για να ψάξεις.', html`<${Select} search=${true} value=${tz && tz !== 'system' ? tz : ''} onChange=${(v: string) => { if (v) save({ tz: v === DEFAULT_TZ ? '' : v }, 'Ώρα: ' + v); }}><option value="">Διάλεξε ζώνη…</option>${zones.map(v => html`<option key=${v} value=${v}>${v}</option>`)}<//>`)}
    ${row('Διόρθωση ώρας', 'Αν το ρολόι του PC πάει μπροστά ή πίσω και δεν μπορείς να το αλλάξεις (χωρίς δικαιώματα διαχειριστή). 0 = χωρίς διόρθωση.', html`<div style=${{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
      <${Button} size="sm" variant="outline" disabled=${fix <= -FIX_MAX} why="Όριο ±12 ώρες" onClick=${() => save({ clockFix: Math.max(-FIX_MAX, fix - 60) }, 'Διόρθωση ώρας ' + fixTxt(Math.max(-FIX_MAX, fix - 60)))}>−60′<//>
      <${Button} size="sm" variant="outline" disabled=${fix <= -FIX_MAX} why="Όριο ±12 ώρες" onClick=${() => save({ clockFix: fix - 1 }, 'Διόρθωση ώρας ' + fixTxt(fix - 1))}>−1′<//>
      <b className="mono-lg" style=${{ minWidth: '70px', textAlign: 'center' }}>${fixTxt(fix)}</b>
      <${Button} size="sm" variant="outline" disabled=${fix >= FIX_MAX} why="Όριο ±12 ώρες" onClick=${() => save({ clockFix: fix + 1 }, 'Διόρθωση ώρας ' + fixTxt(fix + 1))}>+1′<//>
      <${Button} size="sm" variant="outline" disabled=${fix >= FIX_MAX} why="Όριο ±12 ώρες" onClick=${() => save({ clockFix: Math.min(FIX_MAX, fix + 60) }, 'Διόρθωση ώρας ' + fixTxt(Math.min(FIX_MAX, fix + 60)))}>+60′<//>
      ${fix !== 0 && html`<${Button} size="sm" variant="ghost" onClick=${() => save({ clockFix: 0 }, 'Διόρθωση ώρας: καμία')}>Μηδένισε<//>`}</div>`)}
  <//></div>`;
}
