// Αρχεία Excel: για κάθε είδος από ποιο αρχείο, φύλλο και στήλες διαβάζει η εφαρμογή και πού γράφει τις αλλαγές της.
// Αναγνώριση μόνη της· ό,τι δεν βρεθεί ο χρήστης το δείχνει με κλικ στο κελί, με την πρόταση σημειωμένη.
import { rkFull } from '../rankName';
import { HK, hkRowLabel } from '../../shared/unit';
import { useEffect, useMemo, useState } from 'react';
import { html, cx, Alert, Badge, Button, Card, Dialog, Segmented, useToast } from '../ui';
import { Select } from '../select';
import { useStore } from '../store';
import { GoLink, MonthField, PersonPicker, usePrintFile } from '../common';
import { TYPES, KIND_NAME, codeKey, shortName, type DutyKind, type Settings, type TypeKey } from '../../shared/domain';
import { postBy, postsOf, seatMap } from '../../shared/rules';
import { readDuty } from '../../shared/codes';
import { addDays, dm, dow, today } from '../../shared/dates';
import { newStem, safeName } from '../../shared/fileNames';
import {
  KINDS, KIND, NEW_KINDS, DEFAULT_TYPE, canCreate, sheetHost, HK_COLS, HK_RANKS, bestFor, bindingText, cellText, colLetter, defaultBinding, diffStatuses, fieldsOf, isStatusKind, missingFields,
  parseStatuses, suggestCols, tableRows, rowName, valueKey, CAP_COLS, capAcc, capExtraCols, capExtras, capNo, dutyDays, dutiesCmd, planCaps, planDuties, planOutside, planPosts, sheetMonth,
  type DutiesPlan, type SheetPerson, type FormBinding, type FormKind, type HkaiMap, type ListKind, type SourceBinding, type StatusKind
} from '../../shared/sources';
import { planCadres, planCadreAbs } from '../../shared/cadreSource';
import type { DirTarget, FormInfo, FormOut, ImportPreview, SourceBook, SourceStatus, WritePreview } from '../../shared/api';
import type { Command } from '../../shared/commands';
import { base, useSourceStatus } from './srcStatus';
import { TplMapDialog } from './tplMap';
import { ListMapDialog } from './listMap';
import { CellMapDialog } from './cellMap';
import { HkMapDialog } from './cellMapHk';
import { DutyMapDialog } from './dutyMap';
import { RosterMapDialog } from './rosterMap';
import { pickDuties } from '../../shared/dutyGrid';
export { SourcesAlert } from './srcStatus';
type P = any;

// Διαβάζονται και μαζί με το προσωπικό (από το ίδιο Δυναμολόγιο), αλλά και μόνα τους με δική τους προεπισκόπηση
const WITH_PEOPLE: ListKind[] = ['posts', 'outside'];
const SHEET_KINDS: ListKind[] = ['posts', 'outside', 'caps', 'duties', 'cadres', 'cadreAbs'];

export function SourcesView() {
  const { state, refresh } = useStore(); const toast = useToast();
  const st = useSourceStatus();
  const [layer, setLayer] = useState<any>(null);
  const [busy, setBusy] = useState('');
  const sources = state.settings.sources || {};
  const close = () => setLayer(null);
  const pick = async (kind: ListKind | null) => {
    setBusy(kind || 'new');
    try {
      const r = await window.api.srcPick(kind); if (!r) return;
      if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
      if (kind) {
        const best = kind === 'duties' ? pickDuties(r.sheets) : bestFor(kind, r.sheets);
        // αρχείο άλλης μονάδας (δικό της πλέγμα): ανοίγει κατευθείαν η «Αντιστοίχιση…», όπου μπαίνουν οι δικοί της κωδικοί
        if (best && 'unit' in best && best.unit) { setLayer({ kind: 'dutymap', book: r, b: { file: r.file, sheet: best.sheet, header: best.header, cols: best.cols, write: true, scope: 'active', unit: true } }); return; }
        setLayer({ kind: 'map', list: kind, book: r, b: best ? { file: r.file, sheet: best.sheet, header: best.header, cols: best.cols, write: true, scope: 'active' } : defaultBinding(kind, r.file, r.sheets[0]?.name) });
      } else setLayer({ kind: 'match', book: r });
    } finally { setBusy(''); }
  };
  const edit = async (kind: ListKind) => {
    const r = await window.api.srcRead(kind); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    setLayer({ kind: 'map', list: kind, book: r, b: r.binding || sources[kind] });
  };
  const mapRoster = async () => {
    const r = await window.api.srcRead('people'); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    setLayer({ kind: 'rostermap', book: r, b: r.binding || sources.people });
  };
  const mapDuties = async () => {
    const r = await window.api.srcRead('duties'); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    setLayer({ kind: 'dutymap', book: r, b: r.binding || sources.duties });
  };
  // fresh: η αντιστοίχιση που μόλις αποθηκεύτηκε (το «sources» αυτής της απόδοσης έχει ακόμα την παλιά)
  const read = async (kind: ListKind, fresh?: SourceBinding, book?: SourceBook) => {
    const b0 = fresh || sources[kind]; if (!b0) return;
    if (kind === 'people') { const r = await window.api.srcPeople(b0); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } setLayer({ kind: 'people', pv: r }); return; }
    const r = book || await window.api.srcRead(kind); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    // ο πίνακας ή οι στήλες του μπορεί να μετακινήθηκαν: ο main επιστρέφει πού είναι τώρα
    const b = !fresh && r.binding ? r.binding : b0;
    if (b.header !== sources[kind]?.header || JSON.stringify(b.cols) !== JSON.stringify(sources[kind]?.cols)) await refresh();
    setLayer({ kind: SHEET_KINDS.includes(kind) ? 'sheet' : 'import', list: kind, book: r, b });
  };
  // χωριστό αρχείο: πρώτα ρωτά το όνομα (προαιρετικό)· ως φύλλο στο Δυναμολόγιο φτιάχνεται κατευθείαν
  const newFile = (kind: ListKind) => { if (sheetHost(kind) && sources[sheetHost(kind)!]) return makeFile(kind); setLayer({ kind: 'name', list: kind }); };
  const makeFile = async (kind: ListKind, name?: string) => {
    const r = await window.api.srcNewFile(kind, name); if (!r) return;
    if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    await refresh();
    const text = r.found ? 'Το ' + base(r.file) + ' έχει ήδη φύλλο «' + r.sheet + '» με ' + KIND[kind].label.toLowerCase() + ': ορίστηκε αυτό. Πάτα «Ανανέωση από Excel» για να διαβαστεί.'
      : r.inRoster ? 'Μπήκε φύλλο «' + r.sheet + '» στο ' + base(r.file) + '. Από εδώ και πέρα κάθε αλλαγή γράφεται εκεί.'
      : kind === 'people' ? 'Φτιάχτηκε το ' + base(r.file) + ' (' + ['ΣΥΝΟΛΙΚΟ', 'ΘΑΛΑΜΟΙ', ...(r.sheets || [])].join(', ') + '). Από εδώ και πέρα κάθε αλλαγή γράφεται εκεί.'
      : 'Φτιάχτηκε το ' + base(r.file) + '. Από εδώ και πέρα κάθε αλλαγή γράφεται εκεί.';
    toast({ text, actions: [{ label: 'Άνοιξε', fn: () => window.api.openPath(r.file) }] });
  };
  const remove = async (kind: ListKind) => { await window.api.srcSave(kind, null); await refresh(); toast({ text: KIND[kind].label + ': η εφαρμογή δεν διαβάζει ούτε γράφει πια σε Excel. Το αρχείο δεν άλλαξε.' }); };
  // ένα κουτάκι τη φορά: το δεύτερο κλικ πριν φρεσκάρει η κατάσταση θα έγραφε την παλιά τιμή του πρώτου
  const [saving, setSaving] = useState<ListKind | null>(null);
  const toggle = async (kind: ListKind, patch: Partial<SourceBinding>) => {
    if (saving) return; setSaving(kind);
    try { await window.api.srcSave(kind, { ...sources[kind]!, ...patch }); await refresh(); } finally { setSaving(null); }
  };
  return html`<div className="stack">
    <${Card} title="Αρχεία Excel ανά είδος" actions=${html`<${Button} disabled=${!!busy} onClick=${() => pick(null)}>${busy === 'new' ? 'Ανάγνωση…' : 'Εισαγωγή νέου Excel…'}<//>`}>
      <p className="note" style=${{ marginTop: 0 }}>Για κάθε είδος: από ποιο Excel, φύλλο και πίνακα διαβάζει η εφαρμογή, και πού γράφει τις αλλαγές σου. Αλλάζεις κάτι εδώ (π.χ. το Σ.Ι. κάποιου, μια ποινή) και γράφεται στο κελί του στο Excel. Η προηγούμενη έκδοση του αρχείου μένει στο <b>_προηγούμενα</b> δίπλα του.</p>
      <ul className="srclist">${KINDS.map(k => html`<${SourceRow} key=${k.id} kind=${k.id} b=${sources[k.id]} st=${st.sources.find(x => x.kind === k.id)} busy=${busy === k.id} saving=${!!saving}
        onPick=${() => pick(k.id)} onEdit=${() => edit(k.id)} onRead=${() => read(k.id)} onDutyMap=${mapDuties} onRosterMap=${mapRoster} onWrite=${() => setLayer({ kind: 'write', list: k.id })} onNew=${() => newFile(k.id)} host=${!!(sheetHost(k.id) && sources[sheetHost(k.id)!])}
        onRemove=${() => remove(k.id)} onToggle=${(on: boolean) => toggle(k.id, { write: on })} onAuto=${(on: boolean) => toggle(k.id, { autoRead: on })}/>`)}</ul>
    <//>
    <${FormsCard} outs=${st.forms}/>
    ${layer?.kind === 'match' && html`<${MatchDialog} book=${layer.book} onClose=${close} onMap=${(list: ListKind, b: SourceBinding) => setLayer({ kind: 'map', list, book: layer.book, b, back: layer })}/>`}
    ${layer?.kind === 'map' && html`<${MapDialog} list=${layer.list} book=${layer.book} initial=${layer.b} onClose=${() => setLayer(layer.back || null)}
      onSaved=${(b: SourceBinding, andRead: boolean) => { if (andRead) read(layer.list, b, layer.list === 'people' ? undefined : layer.book); else if (layer.list === 'people' && !layer.back) setLayer({ kind: 'write', list: 'people' }); else setLayer(layer.back || null); }}/>`}
    ${layer?.kind === 'dutymap' && html`<${DutyMapDialog} book=${layer.book} b=${layer.b} onClose=${close} onSaved=${(b: SourceBinding) => { read('duties', b, layer.book); }}/>`}
    ${layer?.kind === 'rostermap' && html`<${RosterMapDialog} book=${layer.book} b=${layer.b} onClose=${close} onSaved=${(b: SourceBinding) => { read('people', b); }}/>`}
    ${layer?.kind === 'import' && html`<${ImportDialog} list=${layer.list} book=${layer.book} b=${layer.b} onClose=${close}/>`}
    ${layer?.kind === 'sheet' && html`<${SheetImportDialog} list=${layer.list} book=${layer.book} b=${layer.b} onClose=${close}/>`}
    ${layer?.kind === 'people' && html`<${Dialog} size="lg" title="Ανάγνωση προσωπικού από το Excel" onClose=${close}><${RosterPreview} pv=${layer.pv} onDone=${close} onCancel=${close}/><//>`}
    ${layer?.kind === 'name' && html`<${NewNameDialog} kind=${layer.list} st=${state.settings} onClose=${close} onGo=${(n: string) => { close(); makeFile(layer.list, n); }}/>`}
    ${layer?.kind === 'write' && html`<${WriteDialog} list=${layer.list} onClose=${close}/>`}
  </div>`;
}

// «Νέο αρχείο…»: όνομα αρχείου (προαιρετικό)· κενό = το προκαθορισμένο, που φαίνεται στο πεδίο
function NewNameDialog({ kind, st, onClose, onGo }: P) {
  const [name, setName] = useState(''); const stem = newStem(st, kind, today());
  const go = () => onGo(name.trim());
  return html`<${Dialog} title=${kind === 'people' ? 'Νέο Δυναμολόγιο' : 'Νέο αρχείο: ' + KIND[kind as ListKind].label} description="Η εφαρμογή φτιάχνει καινούργιο Excel με ό,τι έχει και το κρατά ενημερωμένο." onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} onClick=${go}>Φτιάξε το αρχείο<//>`}>
    <div className="field"><label className="field__label" htmlFor="nf-name">Όνομα αρχείου (προαιρετικό)</label>
      <input id="nf-name" className="ui-input" data-autofocus="" maxLength=${120} placeholder=${stem} value=${name} onChange=${(e: any) => setName(e.target.value)} onKeyDown=${(e: any) => { if (e.key === 'Enter') go(); }}/>
      <span className="field__help">Κενό = «${stem}». Μπαίνει στον φάκελο των αρχείων αυτού του είδους. Αν υπάρχει ήδη αρχείο με αυτό το όνομα, δεν γράφεται πάνω του: παίρνει (2).</span></div>
    <p className="note">Θα λέγεται: <b className="num">${safeName(name) || stem}.xlsx</b></p>
  <//>`;
}
function SourceRow({ kind, b, st, busy, saving, host, onPick, onEdit, onDutyMap, onRosterMap, onRead, onWrite, onNew, onRemove, onToggle, onAuto }: P) {
  const { today } = useStore();
  const k = KIND[kind as ListKind]; const canWrite = true; const withPeople = WITH_PEOPLE.includes(kind); const printFile = usePrintFile();
  const s: SourceStatus | undefined = st;
  const badge = !b ? null : !s ? html`<${Badge}>…<//>` : !s.exists ? (isStatusKind(kind) ? html`<${Badge} tone="warn" data-tip="Θα φτιαχτεί με την πρώτη ενημέρωση">Δεν υπάρχει ακόμα<//>` : html`<${Badge} tone="bad">Δεν βρέθηκε<//>`)
    : s.remap ? html`<${Badge} tone="warn" data-tip=${'Δεν διαβάζει ούτε γράφει μόνη της μέχρι να δείξεις τις στήλες («Στήλες…»): ' + s.remap}>Περιμένει αντιστοίχιση<//>`
    : s.hold ? html`<${Badge} tone="warn" data-tip=${s.hold}>Περιμένει ανανέωση<//>`
    : s.changed ? html`<${Badge} tone="warn" data-tip="Κάποιος το άλλαξε στο Excel. Πάτα «Ανανέωση από Excel» για να περάσουν οι αλλαγές.">Άλλαξε στο Excel<//>`
    : s.locked ? html`<${Badge} tone="warn" data-tip=${s.error}>Ανοιχτό στο Excel · περιμένει<//>`
    : s.error ? html`<${Badge} tone="bad" data-tip=${s.error}>Δεν γράφτηκε<//>`
    : s.synced ? html`<${Badge} tone="ok" data-tip=${'Τελευταία ανάγνωση/εγγραφή ' + s.at}>✓ ${s.at.slice(11)}<//>`
    : html`<${Badge} tone="info" data-tip=${canWrite ? 'Δεν γράφει ακόμα μόνη της: πάτα μία φορά «Ενημέρωση Excel» για να δεις τι θα γραφτεί, ή «Ανανέωση από Excel»' : 'Δεν έχει διαβαστεί ακόμα'}>Νέο<//>`;
  return html`<li className="srcrow">
    <div className="srcrow__main"><b>${k.label}</b> ${badge}
      <small>${b ? html`<span className="plan__fn" title=${b.file}>${bindingText(b)}</span>${b.write === false ? ' · δεν γράφει μόνη της' : ''}` : k.help + ' · δεν έχει οριστεί αρχείο'}</small>
      ${s?.error && !s.locked && html`<small className="txt-bad">${s.error}</small>`}</div>
    <div className="srcrow__act">
      ${!b ? html`<${Button} size="sm" variant="outline" disabled=${busy} onClick=${onPick}>${busy ? 'Ανάγνωση…' : 'Διάλεξε Excel…'}<//>${canCreate(kind) && html`<${Button} size="sm" variant="ghost" data-tip=${host ? 'Η εφαρμογή προσθέτει φύλλο «' + k.title + '» στο ' + (kind === 'cadreAbs' ? 'αρχείο των στελεχών' : 'Δυναμολόγιο') + ' με ό,τι έχει και το κρατά ενημερωμένο' : 'Η εφαρμογή φτιάχνει καινούργιο Excel με ό,τι έχει και το κρατά ενημερωμένο'} onClick=${onNew}>${host ? 'Νέο φύλλο…' : 'Νέο αρχείο…'}<//>`}`
      : html`<${Button} size="sm" variant=${s?.changed ? 'default' : 'outline'} onClick=${onRead} data-tip=${'Διάβασε το Excel και δες τι αλλάζει πριν περάσει στην εφαρμογή' + (withPeople ? ' (διαβάζεται και μαζί με το προσωπικό)' : '')}>Ανανέωση από Excel<//>
        ${canWrite && html`<${Button} size="sm" variant=${s?.error ? 'default' : 'outline'} onClick=${onWrite} data-tip="Γράψε στο Excel ό,τι έχει η εφαρμογή (με προεπισκόπηση)">Ενημέρωση Excel<//>`}
        ${kind === 'duties' && s?.month && s.month < today.slice(0, 7) && html`<${Button} size="sm" data-tip="Νέο φύλλο για τον τρέχοντα μήνα στο ίδιο αρχείο, με όλους τους ενεργούς, τους μετρητές και τις ΣΚ/αργίες· οι προηγούμενοι μήνες μένουν όπως είναι" onClick=${onNew}>Νέος μήνας<//>`}
        ${kind === 'duties' ? html`<${Button} size="sm" variant=${s?.dutyNeeds ? 'default' : 'outline'} data-tip="Το αρχείο σου έχει δικούς του κωδικούς ή άλλες στήλες; Δείξε τι σημαίνει ο κάθε κωδικός και ποιες είναι οι στήλες" onClick=${onDutyMap}>Αντιστοίχιση…${s?.dutyNeeds ? ' (' + s.dutyNeeds + ')' : ''}<//>` : null}
        ${kind === 'people' && html`<${Button} size="sm" variant=${s?.rosterNeeds || b.own ? 'default' : 'outline'} data-tip="Το Δυναμολόγιό σου έχει στελέχη μέσα στη λίστα, δικούς του βαθμούς, ΙΛΗ ή ΚΑΤΑΣΤΑΣΗ; Δείξε τι είναι το κάθε φύλλο, στήλη και λέξη" onClick=${onRosterMap}>Αντιστοίχιση…<//>`}
        <${Button} size="sm" variant="ghost" onClick=${onEdit}>Στήλες…<//>
        <${Button} size="sm" variant="ghost" onClick=${onPick}>Άλλο αρχείο…<//>
        ${s?.exists && html`<${Button} size="sm" variant="ghost" onClick=${() => window.api.openPath(b.file)}>Άνοιξε<//><${Button} size="sm" variant="ghost" data-tip=${'Προεπισκόπηση και εκτύπωση του φύλλου «' + b.sheet + '» χωρίς Excel (τσεκάρεις κι άλλα φύλλα αν θέλεις)'} onClick=${() => printFile(b.file, b.sheet)}>Εκτύπωση<//>`}
        <${Button} size="sm" variant="ghost" aria-label=${'Αφαίρεση: ' + k.label} data-tip="Να μη διαβάζει ούτε να γράφει πια σε αυτό το αρχείο (το αρχείο μένει όπως είναι)" onClick=${onRemove}>✕<//>`}
    </div>
    ${b && canWrite && html`<label className="srcrow__opt"><input type="checkbox" className="ui-check" checked=${b.write !== false} disabled=${saving} onChange=${(e: any) => onToggle(e.target.checked)}/><span>Γράφει μόνη της κάθε αλλαγή εδώ</span></label>`}
    ${b && isStatusKind(kind) && html`<label className="srcrow__opt" data-tip="Νέες εγγραφές και αλλαγές ημερομηνιών με γνωστά άτομα περνούν χωρίς κλικ και γράφονται στο Ιστορικό. Ό,τι άλλο (σβησμένα, άγνωστα άτομα, αλλαγές και στις δύο πλευρές) περιμένει την «Ανανέωση από Excel»."><input type="checkbox" className="ui-check" checked=${b.autoRead !== false} disabled=${saving} onChange=${(e: any) => onAuto(e.target.checked)}/><span>Διαβάζει μόνη της τις απλές αλλαγές του Excel</span></label>`}
  </li>`;
}

// Νέο Excel: ποιοι πίνακες βρέθηκαν και σε ποιο είδος πάει ο καθένας (με την πρόταση της αναγνώρισης)
function MatchDialog({ book, onClose, onMap }: { book: SourceBook; onClose: () => void; onMap: (k: ListKind, b: SourceBinding) => void }) {
  const { state, refresh } = useStore(); const toast = useToast();
  const [pick, setPick] = useState<Record<number, ListKind | ''>>(() => Object.fromEntries(book.hits.map((h, i) => [i, h.best || ''])));
  const chosen = Object.entries(pick).filter(([, k]) => k) as [string, ListKind][];
  const dupe = chosen.map(([, k]) => k).find((k, i, a) => a.indexOf(k) !== i);
  const bindingFor = (i: number, k: ListKind): SourceBinding => {
    const h = book.hits[i]; const sh = book.sheets.find(s => s.name === h.sheet);
    return { file: book.file, sheet: h.sheet, header: h.header, cols: suggestCols(k, sh, h.header), write: true, scope: 'active' };
  };
  const save = async () => {
    for (const [i, k] of chosen) await window.api.srcSave(k, bindingFor(+i, k));
    await refresh(); onClose();
    toast({ text: 'Ορίστηκαν ' + chosen.length + ' είδη από το ' + book.name + '. Πάτα «Ανανέωση από Excel» σε όποιο θέλεις να διαβαστεί τώρα.' });
  };
  return html`<${Dialog} size="lg" title=${'Τι έχει το ' + book.name} description="Η εφαρμογή βρήκε αυτούς τους πίνακες. Διάλεξε σε ποιο είδος πάει ο καθένας· η πρόταση της αναγνώρισης είναι ήδη επιλεγμένη." onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!chosen.length || !!dupe} why=${dupe ? 'Το «' + KIND[dupe].label + '» διαλέχτηκε σε δύο πίνακες' : 'Διάλεξε είδος σε τουλάχιστον έναν πίνακα'} onClick=${save}>Αποθήκευση (${chosen.length})<//>`}>
    ${!book.hits.length && html`<${Alert} tone="warn"><span>Δεν βρέθηκε πίνακας με επικεφαλίδες ατόμων (Επώνυμο, Όνομα, ΑΣΜ). Διάλεξε είδος και δείξε τις στήλες με το χέρι:</span><//>
      <div className="toolbar" style=${{ flexWrap: 'wrap' }}>${KINDS.map(k => html`<${Button} key=${k.id} size="sm" variant="outline" onClick=${() => onMap(k.id, defaultBinding(k.id, book.file, book.sheets[0]?.name || k.title))}>${k.label}<//>`)}</div>`}
    <ul className="srclist">${book.hits.map((h, i) => {
      const k = pick[i]; const cur = k ? state.settings.sources?.[k] : undefined;
      const sh = book.sheets.find(s => s.name === h.sheet)!;
      const n = k ? tableRows(sh, h.header, suggestCols(k, sh, h.header)).records.length : h.rows;
      return html`<li key=${i} className="srcrow">
        <div className="srcrow__main"><b>${h.sheet}${h.title && h.title !== h.sheet ? ' › ' + h.title : ''}</b><small>γραμμή ${h.header + 1} · ${n} ${n === 1 ? 'εγγραφή' : 'εγγραφές'}${cur && k ? ' · αντικαθιστά: ' + bindingText(cur) : ''}</small></div>
        <div className="srcrow__act">
          <${Select} className="ui-select" aria-label=${'Είδος για ' + h.sheet} value=${k} onChange=${(e: any) => setPick({ ...pick, [i]: e.target.value })}>
            <option value="">Δεν χρειάζεται</option>
            ${[...KINDS].sort((a, b) => (h.score[b.id] || 0) - (h.score[a.id] || 0)).map(x => html`<option key=${x.id} value=${x.id}>${x.label}${x.id === h.best ? ' (προτείνεται)' : ''}</option>`)}
          <//>
          ${k && html`<${Button} size="sm" variant="ghost" onClick=${() => onMap(k, bindingFor(i, k))}>Στήλες…<//>`}
        </div></li>`;
    })}</ul>
    ${dupe && html`<${Alert} tone="bad"><span>Το «${KIND[dupe].label}» διαλέχτηκε σε δύο πίνακες. Κράτα έναν.</span><//>`}
  <//>`;
}

// Αντιστοίχιση: φύλλο, γραμμή επικεφαλίδων και στήλη ανά πεδίο. Κλικ σε πεδίο και μετά κλικ σε κελί του πίνακα.
const NEW_SHEET = '\u0000new';
function MapDialog({ list, book, initial, onClose, onSaved }: { list: ListKind; book: SourceBook; initial: SourceBinding; onClose: () => void; onSaved: (b: SourceBinding, andRead: boolean) => void }) {
  const { state, refresh, today } = useStore(); const toast = useToast();
  const [b, setB] = useState<SourceBinding>(() => ({ ...initial, cols: { ...initial.cols } }));
  const [active, setActive] = useState<string | null>(null);
  const [extra, setExtra] = useState(0);
  const fields = fieldsOf(list);
  const isNew = !book.sheets.some(s => s.name === b.sheet);
  const sheet = book.sheets.find(s => s.name === b.sheet) || { name: b.sheet, rows: [] };
  const sugg = useMemo(() => suggestCols(list, sheet, b.header), [list, sheet, b.header]);
  const miss = missingFields(list, b.cols);
  const maxCol = Math.max(8, ...Object.values(b.cols), ...sheet.rows.slice(b.header, b.header + 30).map(r => (r || []).length - 1));
  const from = Math.max(0, b.header - 2), to = Math.min(Math.max(sheet.rows.length, b.header + 1), b.header + 16 + extra);
  const setCol = (k: string, c: number | null) => setB(x => { const cols = { ...x.cols }; for (const kk in cols) if (cols[kk] === c && kk !== k) delete cols[kk]; if (c == null) delete cols[k]; else cols[k] = c; return { ...x, cols }; });
  const setSheet = (name: string) => {
    if (name === NEW_SHEET) { setB({ ...defaultBinding(list, book.file), write: b.write, scope: b.scope }); return; }
    const sh = book.sheets.find(s => s.name === name)!; const best = list === 'duties' ? pickDuties([sh]) : bestFor(list, [sh]);
    const unit = !!(best && 'unit' in best && best.unit);
    setB({ ...b, sheet: name, header: best ? best.header : 0, cols: best ? best.cols : {}, unit: unit || undefined });
  };
  const setHeader = (r: number) => setB({ ...b, header: r, cols: suggestCols(list, sheet, r) });
  const clickCell = (r: number, c: number) => {
    if (active) { setCol(active, c); const next = fields.find(f => f.k !== active && b.cols[f.k] == null && (f.req || ['last', 'first'].includes(f.k))); setActive(next ? next.k : null); return; }
    if (r === b.header) return;
  };
  const sample = useMemo(() => {
    if (isNew || miss.length) return [];
    if (isStatusKind(list)) return parseStatuses(list, sheet, b, state.people, today, state.settings.lists).cands.slice(0, 5).map(c => c.who + ' · ' + TYPES[c.type || DEFAULT_TYPE[list]].label + (c.kind && c.kind !== TYPES[c.type || DEFAULT_TYPE[list]].label ? ' (' + c.kind + ')' : '') + ' · ' + dm(c.from) + '–' + dm(c.to) + (c.pid == null ? ' · ⚠ δεν βρέθηκε στην εφαρμογή' : ''));
    if (list === 'duties') { const cols = dutyDays(sheet, b); return [(sheetMonth(sheet, b.header, today) ? 'Μήνας ' + sheetMonth(sheet, b.header, today) + ' · ' : '') + cols.length + ' στήλες ημερών', ...tableRows(sheet, b.header, b.cols).records.slice(0, 4).map(r => rowName(r.v) + ' · ' + cols.map(c => cellText((sheet.rows[r.r] || [])[c])).filter(x => typeof readDuty(x, state.settings) === 'object' && readDuty(x, state.settings) !== null).join(' ') || '—')]; }
    if (list === 'caps') { const bx = capExtraCols('caps', sheet, b, state, false).b; const ks = [...CAP_COLS, ...capExtras(state.settings).map(x => x.key)].filter(k => bx.cols[k] != null);
      return tableRows(sheet, bx.header, bx.cols).records.slice(0, 5).map(r => rowName(r.v) + ' · ' + (ks.filter(k => capNo(cellText(r.v[k]))).map(k => 'όχι ' + capAcc(k, state.settings)).join(', ') || 'κάνει όλες')); }
    return tableRows(sheet, b.header, b.cols).records.slice(0, 5).map(r => rowName(r.v) + (list === 'posts' ? ' · ' + cellText(r.v.post) : list === 'outside' && cellText(r.v.remarks) ? ' · ' + cellText(r.v.remarks) : ''));
  }, [b, sheet, list, isNew, miss.length]);
  const count = useMemo(() => (isNew ? 0 : tableRows(sheet, b.header, b.cols).records.length), [b, sheet, isNew]);
  const save = async (andRead: boolean) => {
    const r = await window.api.srcSave(list, b); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
    await refresh(); toast({ text: KIND[list].label + ': ' + bindingText(b) }); onSaved(b, andRead);
  };
  const colName = (c: number) => colLetter(c) + (cellText((sheet.rows[b.header] || [])[c]) ? ' · ' + cellText((sheet.rows[b.header] || [])[c]).slice(0, 24) : '');
  const fieldAt = (c: number) => fields.find(f => b.cols[f.k] === c);
  return html`<${Dialog} size="xl" title=${KIND[list].label + ': πού βρίσκεται στο Excel'} description=${book.name} onClose=${onClose}
    footer=${html`<span className="note" style=${{ marginRight: 'auto' }}>${isNew ? 'Το φύλλο θα φτιαχτεί με την πρώτη ενημέρωση.' : count + ' ' + (count === 1 ? 'εγγραφή' : 'εγγραφές') + ' στον πίνακα'}</span>
      <${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} variant="outline" disabled=${miss.length > 0} why=${'Λείπει: ' + miss.join(', ')} onClick=${() => save(false)}>Αποθήκευση<//>
      ${!isNew && html`<${Button} disabled=${miss.length > 0} why=${'Λείπει: ' + miss.join(', ')} onClick=${() => save(true)}>Αποθήκευση και ανάγνωση<//>`}`}>
    <div className="field-row" style=${{ alignItems: 'flex-end' }}>
      <div className="field"><label className="field__label" htmlFor="mp-sh">Φύλλο</label>
        <${Select} id="mp-sh" className="ui-input" value=${isNew ? NEW_SHEET : b.sheet} onChange=${(e: any) => setSheet(e.target.value)}>
          ${book.sheets.map(s => html`<option key=${s.name} value=${s.name}>${s.name}</option>`)}
          ${isStatusKind(list) && html`<option value=${NEW_SHEET}>+ Νέο φύλλο «${KIND[list].title.slice(0, 31)}»</option>`}
        <//></div>
      ${!isNew && html`<div className="field" style=${{ maxWidth: '170px' }}><label className="field__label" htmlFor="mp-hd">Γραμμή επικεφαλίδων</label>
        <input id="mp-hd" type="number" min="1" className="ui-input" value=${b.header + 1} onChange=${(e: any) => setHeader(Math.max(0, (+e.target.value || 1) - 1))}/></div>`}
      ${isStatusKind(list) && html`<div className="field"><span className="field__label">Τι γράφει η εφαρμογή</span>
        <${Select} className="ui-input" aria-label="Ποιες εγγραφές γράφονται" value=${b.scope || 'all'} onChange=${(e: any) => setB({ ...b, scope: e.target.value })}>
          <option value="active">Μόνο όσες ισχύουν από σήμερα και μετά (τα ληγμένα σβήνονται)</option><option value="all">Όλες τις εγγραφές (και τα ληγμένα)</option><//></div>`}
    </div>
    ${miss.length > 0 && html`<${Alert} tone="bad"><span>Λείπει: <b>${miss.join(', ')}</b>. Πάτα το πεδίο αριστερά και μετά ένα κελί της στήλης του στον πίνακα.</span><//>`}
    <div className="mapper">
      <ul className="mapper__fields" aria-label="Πεδία">${fields.map(f => {
        const c = b.cols[f.k]; const rec = sugg[f.k];
        const tag = c == null ? (f.req ? html`<${Badge} tone="bad">λείπει<//>` : null) : c === rec ? html`<${Badge} tone="ok" data-tip="Βρέθηκε από την επικεφαλίδα">αναγνωρίστηκε<//>` : html`<${Badge} tone="info">δική σου επιλογή<//>`;
        return html`<li key=${f.k} className=${cx('mapper__f', active === f.k && 'is-active')}>
          <button type="button" className="mapper__fb" aria-pressed=${active === f.k} onClick=${() => setActive(active === f.k ? null : f.k)}><b>${f.label}</b>${tag}</button>
          <${Select} className="ui-select" aria-label=${'Στήλη για ' + f.label} value=${c == null ? '' : String(c)} onChange=${(e: any) => setCol(f.k, e.target.value === '' ? null : +e.target.value)}>
            <option value="">—</option>
            ${Array.from({ length: maxCol + 1 }, (_, i) => html`<option key=${i} value=${String(i)}>${colName(i)}${i === rec ? ' (προτείνεται)' : ''}</option>`)}
          <//></li>`;
      })}</ul>
      <div className="mapper__grid">
        ${active && html`<div className="mapper__hint">Κάνε κλικ σε ένα κελί της στήλης για «${fields.find(f => f.k === active)?.label}»</div>`}
        ${isNew ? html`<p className="note">Νέο φύλλο: η εφαρμογή γράφει τίτλο στη γραμμή 1, επικεφαλίδες στη γραμμή 2 και από κάτω τις εγγραφές, με τις στήλες που βλέπεις αριστερά.</p>` : html`<div className="xl__scroll mapper__scroll"><table className="mapgrid">
          <thead><tr><th></th>${Array.from({ length: maxCol + 1 }, (_, c) => html`<th key=${c} className=${cx(fieldAt(c) && 'is-mapped')}>${colLetter(c)}${fieldAt(c) && html`<span className="mapgrid__tag">${fieldAt(c)!.label.replace(/ \(.*\)$/, '')}</span>`}</th>`)}</tr></thead>
          <tbody>${Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i).map(r => html`<tr key=${r} className=${cx(r === b.header && 'is-head')}>
            <th><button type="button" className="mapgrid__rn" data-tip="Αυτή είναι η γραμμή των επικεφαλίδων" onClick=${() => setHeader(r)}>${r + 1}</button></th>
            ${Array.from({ length: maxCol + 1 }, (_, c) => { const v = cellText((sheet.rows[r] || [])[c]); return html`<td key=${c} className=${cx(fieldAt(c) && 'is-mapped', active && 'is-pick', active && b.cols[active] === c && 'is-col')} title=${v} onClick=${() => clickCell(r, c)}>${v.length > 18 ? v.slice(0, 17) + '…' : v}</td>`; })}
          </tr>`)}</tbody></table></div>
          ${to < sheet.rows.length && html`<${Button} size="sm" variant="ghost" onClick=${() => setExtra(x => x + 30)}>Δείξε κι άλλες γραμμές<//>`}`}
        ${sample.length > 0 && html`<div className="mapper__sample"><b>Έτσι διαβάζει η εφαρμογή τις πρώτες γραμμές:</b><ul>${sample.map((t, i) => html`<li key=${i}>${t}</li>`)}</ul></div>`}
      </div>
    </div>
  <//>`;
}

// Ανανέωση από Excel: τι είναι νέο, τι αλλάζει, ποιοι δεν βρέθηκαν και άγνωστα είδη, πριν περάσει οτιδήποτε
function ImportDialog({ list, book, b: initial, onClose }: { list: StatusKind; book: SourceBook; b: SourceBinding; onClose: () => void }) {
  const { state, today, refresh } = useStore(); const toast = useToast();
  const [b, setB] = useState<SourceBinding>(initial);
  const [choices, setChoices] = useState<Record<number, number | null>>({});
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(true);
  // ποιες εγγραφές είχε το Excel την προηγούμενη φορά (για όσες σβήστηκαν ή άλλαξαν «από» εκεί)
  // και πώς ήταν οι εγγραφές τότε (base), για όσες άλλαξαν και στις δύο πλευρές
  const [prev, setPrev] = useState<{ keys: string[]; base: Record<string, string> }>({ keys: [], base: {} });
  const [keepApp, setKeepApp] = useState<Set<string>>(new Set());
  const cur = state.settings.sources?.[list];
  const same = !!cur && cur.file === b.file && cur.sheet === b.sheet && cur.header === b.header;
  useEffect(() => { if (same) window.api.srcKeys(list).then(setPrev); else setPrev({ keys: [], base: {} }); }, [list, same]);
  const sheet = book.sheets.find(s => s.name === b.sheet);
  const parsed = useMemo(() => (sheet ? parseStatuses(list, sheet, b, state.people, today, state.settings.lists) : null), [sheet, b, state.people, today, list, state.settings.lists]);
  const d = useMemo(() => (parsed ? diffStatuses(list, state, parsed, b, choices, prev.keys, prev.base, today) : null), [parsed, state, b, choices, list, prev, today]);
  const all = useMemo(() => (parsed ? parsed.cands.filter(c => c.pid == null) : []), [parsed]);
  if (!sheet || !parsed || !d) return html`<${Dialog} title="Ανανέωση από Excel" onClose=${onClose}><${Alert} tone="bad"><span>Δεν υπάρχει φύλλο «${b.sheet}» στο ${book.name}. Πάτα «Στήλες…» και διάλεξε άλλο.</span><//><//>`;
  const types = KIND[list].types!;
  const go = async () => {
    setBusy(true);
    try {
      const r = await window.api.srcImport(list, b, choices, !del, [...keepApp]);
      if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
      await refresh(); onClose(); toast({ text: r.text });
    } finally { setBusy(false); }
  };
  const pm = new Map(state.people.map(p => [p.id, p]));
  const both = d.update.filter(u => u.conflict); const plain = d.update.filter(u => !u.conflict);
  // ΔΝ σε όποιον δεν έχει δικαίωμα (μόνο αφού έχει σημειωθεί δικαίωμα σε έστω έναν): περνά, αλλά το λέει
  const noDn = (pid: number) => list === 'dn' && state.people.some(p => p.dn) && !pm.get(pid)?.dn;
  const noDnN = d.add.filter(a => noDn(a.pid)).length;
  const n = d.add.length + d.update.filter(u => !keepApp.has(u.id)).length + (del ? d.removed.length : 0);
  const toggleKeep = (id: string, on: boolean) => { const x = new Set(keepApp); if (on) x.add(id); else x.delete(id); setKeepApp(x); };
  return html`<${Dialog} size="lg" title=${KIND[list].label + ': ανανέωση από Excel'} description=${bindingText(b)} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} data-autofocus="" disabled=${busy} onClick=${go}>${n ? 'Πέρασε ' + n + (n === 1 ? ' αλλαγή' : ' αλλαγές') : 'Εντάξει'}<//>`}>
    <div className="tiles"><div className="tile tile--main"><span className="tile__n">${d.add.length}</span><span className="tile__l">Νέες</span></div><div className="tile"><span className="tile__n">${d.update.length}</span><span className="tile__l">Αλλάζουν</span></div>
      <div className="tile"><span className="tile__n">${d.same}</span><span className="tile__l">Ίδιες</span></div><div className="tile"><span className="tile__n">${d.unmatched.length}</span><span className="tile__l">Χωρίς άτομο</span></div></div>
    ${parsed.unknown.length > 0 && html`<div className="field"><span className="field__label">Είδη που δεν αναγνωρίστηκαν: τι είναι το καθένα;</span>
      ${parsed.unknown.map(u => html`<div key=${u} className="field-row" style=${{ alignItems: 'center' }}><span className="plan__fn" style=${{ minWidth: '160px' }}>${u}</span>
        <${Select} className="ui-select" aria-label=${'Είδος για ' + u} value=${b.values?.[valueKey(u)] || DEFAULT_TYPE[list]} onChange=${(e: any) => setB({ ...b, values: { ...(b.values || {}), [valueKey(u)]: e.target.value as TypeKey } })}>
          ${types.map(t => html`<option key=${t} value=${t}>${TYPES[t].label}: ${TYPES[t].long}${t === DEFAULT_TYPE[list] ? ' (προτείνεται)' : ''}</option>`)}<//></div>`)}
      <span className="field__help">Το κείμενο του Excel κρατιέται ως «είδος» (π.χ. ΕΛ ΑΡΒ). Η επιλογή αποθηκεύεται για την επόμενη φορά.</span></div>`}
    ${all.length > 0 && html`<div className="field"><span className="field__label">Δεν βρέθηκαν στην εφαρμογή: ποιος είναι;</span>
      ${all.map(c => html`<div key=${c.r} className="unm"><span><b>${c.who}</b><small>γραμμή ${c.r + 1} · ${dm(c.from)}–${dm(c.to)}</small></span>
        ${choices[c.r] != null ? html`<span>${pm.get(choices[c.r]!) ? rkFull(pm.get(choices[c.r]!)!) : ''} <${Button} size="sm" variant="ghost" onClick=${() => { const x = { ...choices }; delete x[c.r]; setChoices(x); }}>Αλλαγή<//></span>`
        : html`<div className="unm__pick">${c.cands.map(p => html`<${Button} key=${p.id} size="sm" variant="outline" onClick=${() => setChoices({ ...choices, [c.r]: p.id })}>${p.last} ${p.first}${p.father ? ' του ' + p.father : ''}<//>`)}
          <div style=${{ minWidth: '200px' }}><${PersonPicker} placeholder="Άλλος…" onChange=${(pid: number) => setChoices({ ...choices, [c.r]: pid })}/></div>
          ${c.r in choices ? html`<${Badge}>παραλείπεται<//>` : html`<${Button} size="sm" variant="ghost" onClick=${() => setChoices({ ...choices, [c.r]: null })}>Παράλειψη<//>`}</div>`}</div>`)}</div>`}
    ${d.add.length > 0 && html`<details className="note" open=${d.add.length <= 8}><summary>Νέες (${d.add.length})</summary><ul>${d.add.slice(0, 60).map((a, i) => html`<li key=${i}>${pm.get(a.pid) ? rkFull(pm.get(a.pid)!) : ''} · ${TYPES[a.type].label}${a.kind && a.kind !== TYPES[a.type].label ? ' (' + a.kind + ')' : ''} · ${dm(a.from)}–${a.open ? 'χωρίς λήξη' : dm(a.to)}${noDn(a.pid) ? ' · ⚠ χωρίς δικαίωμα ΔΝ' : ''}</li>`)}</ul></details>`}
    ${noDnN > 0 && html`<${Alert} tone="warn"><span>${noDnN === 1 ? '1 ΔΝ είναι' : noDnN + ' ΔΝ είναι'} σε άτομα χωρίς δικαίωμα ΔΝ. Θα βγει ✕ στον προέλεγχο των Εξοδούχων μέχρι να δώσεις το δικαίωμα στην καρτέλα τους ή να γίνουν έξοδος.</span><//>`}
    ${both.length > 0 && html`<div className="field"><span className="field__label">Άλλαξαν και στο Excel και στην εφαρμογή (${both.length}): ποιο κρατάς;</span>
      ${both.map(u => html`<div key=${u.id} className="unm"><span><b>${u.who}</b><small>Excel: ${u.what} · Εφαρμογή: ${u.conflict}</small></span>
        <${Segmented} small=${true} value=${keepApp.has(u.id) ? 'app' : 'excel'} onChange=${(v: string) => toggleKeep(u.id, v === 'app')} items=${[{ value: 'excel', label: 'Του Excel' }, { value: 'app', label: 'Της εφαρμογής' }]}/></div>`)}
      <span className="field__help">Ό,τι κρατήσεις από την εφαρμογή γράφεται μετά στο Excel.</span></div>`}
    ${plain.length > 0 && html`<details className="note" open=${plain.length <= 8}><summary>Αλλάζουν (${plain.length})</summary><ul>${plain.slice(0, 60).map(u => html`<li key=${u.id}>${u.who}: ${u.what}</li>`)}</ul></details>`}
    ${d.removed.length > 0 && html`<div className="field"><span className="field__label">Σβήστηκαν από το Excel (${d.removed.length})</span><ul className="note" style=${{ margin: 0 }}>${d.removed.slice(0, 40).map(x => html`<li key=${x.id}>${pm.get(x.pid) ? rkFull(pm.get(x.pid)!) : ''} · ${TYPES[x.type].label}${x.kind && x.kind !== TYPES[x.type].label ? ' (' + x.kind + ')' : ''} · ${dm(x.from)}–${dm(x.to)}</li>`)}</ul>
      <label className="rule"><input type="checkbox" className="ui-check" checked=${del} onChange=${(e: any) => setDel(e.target.checked)}/><span><b>Σβήσε τες και από την εφαρμογή</b><small>Αλλιώς μένουν στην εφαρμογή και ξαναγράφονται στο Excel.</small></span></label></div>`}
    ${parsed.skipped.length > 0 && html`<details className="note"><summary>Παραλείπονται ${parsed.skipped.length} γραμμές</summary><ul>${parsed.skipped.map(x => html`<li key=${x.r}>Γραμμή ${x.r + 1} · ${x.who}: ${x.why}</li>`)}</ul></details>`}
    ${parsed.cands.some(c => c.noEnd) && html`<p className="note">Όσοι δεν έχουν «έως» μπαίνουν χωρίς λήξη: ισχύουν κάθε μέρα μέχρι να γράψεις «έως» στο Excel, και η εφαρμογή δεν γράφει ημερομηνία εκεί.</p>`}
    ${d.appOnly.length > 0 && html`<p className="note">${d.appOnly.length} ${d.appOnly.length === 1 ? 'εγγραφή της εφαρμογής δεν είναι' : 'εγγραφές της εφαρμογής δεν είναι'} στο Excel. Δεν σβήνονται· ${b.write !== false ? 'γράφονται στο Excel μόνες τους μόλις περάσει η ανανέωση' : 'γράφονται στο Excel με την «Ενημέρωση Excel»'}.</p>`}
    ${d.kept.length > 0 && html`<p className="note">${d.kept.length === 1 ? '1 εγγραφή άλλαξε' : d.kept.length + ' εγγραφές άλλαξαν'} μόνο στην εφαρμογή (το Excel έχει ό,τι είχε): μένουν όπως είναι και γράφονται στο Excel.</p>`}
    ${d.dup.length > 0 && html`<p className="note">${d.dup.length === 1 ? '1 γραμμή είναι διπλή' : d.dup.length + ' γραμμές είναι διπλές'} (ίδιο άτομο, ίδια έναρξη) και κρατήθηκε η πρώτη.</p>`}
  <//>`;
}

// Γραμμές που δεν ταίριαξαν με άτομο: ποιος είναι (ή παράλειψη)
function Unmatched({ rows, choices, setChoices, detail }: { rows: SheetPerson[]; choices: Record<number, number | null>; setChoices: (c: Record<number, number | null>) => void; detail?: (r: SheetPerson) => string }) {
  const { state } = useStore(); const pm = new Map(state.people.map(p => [p.id, p]));
  if (!rows.length) return null;
  return html`<div className="field"><span className="field__label">Δεν βρέθηκαν στην εφαρμογή: ποιος είναι;</span>
    ${rows.map(c => html`<div key=${c.r} className="unm"><span><b>${c.who}</b><small>γραμμή ${c.r + 1}${detail ? ' · ' + detail(c) : ''}</small></span>
      ${choices[c.r] != null ? html`<span>${pm.get(choices[c.r]!) ? rkFull(pm.get(choices[c.r]!)!) : ''} <${Button} size="sm" variant="ghost" onClick=${() => { const x = { ...choices }; delete x[c.r]; setChoices(x); }}>Αλλαγή<//></span>`
      : html`<div className="unm__pick">${c.cands.map(p => html`<${Button} key=${p.id} size="sm" variant="outline" onClick=${() => setChoices({ ...choices, [c.r]: p.id })}>${p.last} ${p.first}${p.father ? ' του ' + p.father : ''}<//>`)}
        <div style=${{ minWidth: '200px' }}><${PersonPicker} placeholder="Άλλος…" onChange=${(pid: number) => setChoices({ ...choices, [c.r]: pid })}/></div>
        <${Button} size="sm" variant="ghost" onClick=${() => setChoices({ ...choices, [c.r]: null })}>Παράλειψη<//></div>`}</div>`)}</div>`;
}
const Tiles = ({ items }: { items: [number, string][] }) => html`<div className="tiles">${items.map(([n, l], i) => html`<div key=${l} className=${cx('tile', i === 0 && 'tile--main')}><span className="tile__n">${n}</span><span className="tile__l">${l}</span></div>`)}</div>`;
const List = ({ title, items, open }: { title: string; items: string[]; open?: boolean }) => (items.length ? html`<details className="note" open=${open ?? items.length <= 10}><summary>${title} (${items.length})</summary><ul>${items.slice(0, 150).map((t, i) => html`<li key=${i}>${t}</li>`)}</ul>${items.length > 150 && html`<p>… και ${items.length - 150} ακόμα</p>`}</details>` : null);
const prevMonth = (today: string) => addDays(today.slice(0, 8) + '01', -1).slice(0, 7);

// Πόστα, εκτός δύναμης, δυνατότητες, έλεγχος υπηρεσιών: τι διαβάζεται από αυτό το φύλλο, με τα δικά του νούμερα
function SheetImportDialog({ list, book, b, onClose }: { list: ListKind; book: SourceBook; b: SourceBinding; onClose: () => void }) {
  const { state, today, refresh } = useStore(); const toast = useToast();
  const [choices, setChoices] = useState<Record<number, number | null>>({});
  const [busy, setBusy] = useState(false);
  const sheet = book.sheets.find(x => x.name === b.sheet);
  const [month, setMonth] = useState(() => (sheet && list === 'duties' && sheetMonth(sheet, b.header, today)) || b.month || prevMonth(today));
  // έλεγχος υπηρεσιών: ποια κελιά είχε ήδη δει η εφαρμογή (ό,τι έσβησες μετά στην εφαρμογή δεν ξαναμπαίνει)
  const cur = state.settings.sources?.[list];
  const sameTable = !!cur && cur.file === b.file && cur.sheet === b.sheet && cur.header === b.header;
  const [synced, setSynced] = useState<string[]>([]); const [meta, setMeta] = useState<{ keys: string[]; base: Record<string, string> }>({ keys: [], base: {} });
  const [del, setDel] = useState(true);   // στελέχη: καταστάσεις που σβήστηκαν από το Excel σβήνονται και από την εφαρμογή
  useEffect(() => { if ((list === 'duties' || list === 'cadres' || list === 'cadreAbs') && sameTable) window.api.srcKeys(list).then(x => { setSynced(x.keys); setMeta(x); }); }, [list, sameTable]);
  const res = useMemo(() => {
    if (!sheet) return null;
    if (list === 'posts' || list === 'outside') {
      const p = (list === 'posts' ? planPosts : planOutside)(sheet, b, state, choices);
      const cmd: Command = { t: 'setPeopleFields', changes: p.changes.map(c => ({ pid: c.pid, patch: c.patch })), source: book.name, what: KIND[list].label.toLowerCase() };
      return { sp: p.sp, n: p.changes.length, cmd, tiles: [[p.changes.length, 'Αλλάζουν'], [p.same, 'Ίδιοι'], [p.listed, 'Στο φύλλο'], [p.sp.unmatched.length, 'Χωρίς άτομο']] as [number, string][],
        lists: [{ title: 'Τι αλλάζει', items: p.changes.map(c => c.who + ': ' + c.what) }], notes: [] as string[] };
    }
    if (list === 'caps') {
      const p = planCaps(sheet, b, state, choices);
      const cmd: Command = { t: 'importCaps', changes: p.changes.map(c => ({ pid: c.pid, kind: c.kind, reason: c.reason })), source: book.name };
      const by = new Map<string, string[]>(); for (const c of p.changes) by.set(c.who, [...(by.get(c.who) || []), (c.reason ? 'δεν κάνει ' : 'κάνει ') + capAcc(c.kind, state.settings) + (c.reason && c.reason !== 'Από Excel' ? ' (' + c.reason.replace(/^Από Excel:\s*/, '') + ')' : '')]);
      return { sp: p.sp, n: p.changes.length, cmd, tiles: [[p.changes.length, 'Αλλαγές'], [p.listed, 'Στο φύλλο'], [p.same, 'Ίδιοι'], [p.sp.unmatched.length, 'Χωρίς άτομο']] as [number, string][],
        lists: [{ title: 'Τι αλλάζει', items: [...by].map(([w, l]) => w + ': ' + l.join(', ')) }], notes: ['Όσοι δεν είναι στο φύλλο δεν αλλάζουν. Τα αυτόματα (πόστο, Σ.Ι. Ι4 ή άοπλος) ισχύουν πάντα.'] };
    }
    if (list === 'cadres') {
      const p = planCadres(sheet, b, state, meta);
      const cmd: Command = { t: 'importCadres', adds: p.adds.map(a => a.cadre), updates: p.updates.map(u => ({ id: u.id, patch: u.patch })), source: book.name };
      const n = p.adds.length + p.updates.length;
      return { sp: { rows: [], unmatched: [], dup: 0 }, n, cmd, tiles: [[n, 'Αλλαγές'], [p.adds.length, 'Νέα στελέχη'], [p.same, 'Ίδια'], [p.listed, 'Στο φύλλο']] as [number, string][],
        lists: [{ title: 'Νέα στελέχη', items: p.adds.map(a => a.who + ' · γραμμή ΗΚΑΙ: ' + hkRowLabel(a.cadre.hk, state.settings)) }, { title: 'Αλλάζουν', items: p.updates.map(u => u.who + ': ' + u.what.join(', ') + (u.conflict ? ' (άλλαξε και στην εφαρμογή· περνά του Excel)' : '')) },
          { title: 'Παραλείπονται', items: [...p.skipped.map(x => 'Γραμμή ' + (x.r + 1) + ' ' + x.who + ': ' + x.why), ...p.amb.map(x => 'Γραμμή ' + (x.r + 1) + ' ' + x.who + ': ίδιο ονοματεπώνυμο με άλλο στέλεχος, βάλε ΑΜ')] }],
        notes: [...p.warn, p.appOnly.length ? p.appOnly.length + (p.appOnly.length === 1 ? ' στέλεχος της εφαρμογής δεν είναι' : ' στελέχη της εφαρμογής δεν είναι') + ' στο Excel (' + p.appOnly.slice(0, 4).join(', ') + (p.appOnly.length > 4 ? '…' : '') + '). Δεν σβήνονται· γράφονται στο Excel. Για να φύγει κάποιος από τη δύναμη βάλε ΟΧΙ στη στήλη «Σε δύναμη».' : ''].filter(Boolean) };
    }
    if (list === 'cadreAbs') {
      const p = planCadreAbs(sheet, b, state, meta);
      const rm = del ? p.removed : [];
      const cmd: Command = { t: 'importCadreAbs', adds: p.adds.map(a => a.abs), updates: p.updates.map(u => ({ id: u.id, note: u.note })), deletes: rm.map(x => x.id), source: book.name };
      const n = p.adds.length + p.updates.length + rm.length;
      return { sp: { rows: [], unmatched: [], dup: 0 }, n, cmd, tiles: [[n, 'Αλλαγές'], [p.adds.length, 'Νέες καταστάσεις'], [p.same, 'Ίδιες'], [p.listed, 'Στο φύλλο']] as [number, string][],
        lists: [{ title: 'Νέες καταστάσεις', items: p.adds.map(a => a.who + ': ' + a.text + (a.abs.note ? ' · ' + a.abs.note : '')) }, { title: 'Αλλάζουν', items: p.updates.map(u => u.who + ': ' + u.text) },
          { title: 'Παραλείπονται', items: p.skipped.map(x => 'Γραμμή ' + (x.r + 1) + ' ' + x.who + ': ' + x.why) }],
        removed: p.removed.map(x => x.who + ': ' + x.text),
        notes: [p.appOnly ? p.appOnly + (p.appOnly === 1 ? ' κατάσταση της εφαρμογής δεν είναι' : ' καταστάσεις της εφαρμογής δεν είναι') + ' στο Excel· δεν σβήνονται, γράφονται στο Excel.' : '', 'Κατάσταση που πέφτει πάνω σε άλλη του ίδιου στελέχους παίρνει τη θέση της (μία κατάσταση τη μέρα).'].filter(Boolean) };
    }
    const p = planDuties(sheet, b, state, month, today, choices, synced);
    const cmd: Command = { t: 'importDuties', ...dutiesCmd(p), source: book.name };
    const pm = seatMap(state);
    const notes = [
      p.noRow.length ? 'Δεν έχουν γραμμή σε αυτό το φύλλο, οπότε οι υπηρεσίες τους δεν γράφονται εκεί: ' + p.noRow.map(id => (pm.get(id) ? shortName(pm.get(id)!) : '?')).join(', ') + '.' : '',
      p.days.some(d => d.adds.some(a => !a.k)) ? 'Το σκέτο γράμμα (Θ, Μ, Σ…), ή θέση που έχει ήδη άλλος στην εφαρμογή, περνά ως υπηρεσία χωρίς θέση: μετρά στα σύνολα, στην ανάπαυση και στις αργίες, όχι στον κανόνα του ίδιου νούμερου.' : ''
    ].filter(Boolean);
    const write = p.days.filter(d => d.extra.length || d.differ.length || d.gone.length).length;
    return { sp: p.sp, n: p.changes, cmd, duties: p, keys: p.keys, tiles: [[p.changes, 'Υπηρεσίες που περνούν'], [write, 'Μέρες που γράφονται στο Excel'], [p.same, 'Ίδιες μέρες'], [p.sp.rows.length, 'Άτομα'], [p.sp.unmatched.length, 'Χωρίς άτομο']] as [number, string][], lists: [] as { title: string; items: string[] }[], notes };
  }, [sheet, list, b, state, choices, month, today, book.name, synced, meta, del]);
  if (!sheet || !res) return html`<${Dialog} title="Ανανέωση από Excel" onClose=${onClose}><${Alert} tone="bad"><span>Δεν υπάρχει φύλλο «${b.sheet}» στο ${book.name}. Πάτα «Στήλες…» και διάλεξε άλλο.</span><//><//>`;
  const go = async () => {
    setBusy(true);
    try { const r = await window.api.srcApply(list, list === 'duties' && month !== sheetMonth(sheet!, b.header, today) ? { ...b, month } : b, res.cmd, res.keys); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } await refresh(); onClose(); toast({ text: r.text }); }
    finally { setBusy(false); }
  };
  return html`<${Dialog} size="lg" title=${KIND[list].label + ': ανανέωση από Excel'} description=${bindingText(b)} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} data-autofocus="" disabled=${busy} onClick=${go}>${res.n ? 'Πέρασε ' + res.n + (res.n === 1 ? ' αλλαγή' : ' αλλαγές') : 'Εντάξει'}<//>`}>
    ${list === 'duties' && html`<div className="field" style=${{ maxWidth: '220px' }}><label className="field__label" htmlFor="sd-m">Μήνας του φύλλου</label><${MonthField} id="sd-m" value=${month} onChange=${(e: any) => e.target.value && setMonth(e.target.value)}/></div>`}
    <${Tiles} items=${res.tiles}/>
    ${!res.n && !res.sp.unmatched.length && !res.duties?.errors.length && !res.duties?.days.length && html`<${Alert} tone="ok"><span>✓ Η εφαρμογή έχει ήδη ό,τι γράφει αυτό το φύλλο.</span><//>`}
    <${Unmatched} rows=${res.sp.unmatched} choices=${choices} setChoices=${setChoices}/>
    ${res.duties && html`${b.unit ? (res.duties.unknown.length > 0 && html`<${Alert} tone="warn"><span>Το αρχείο έχει ${res.duties.unknown.length} κωδικούς που η εφαρμογή δεν ξέρει και δεν τους διαβάζει. Πάτα «Αντιστοίχιση…» στη γραμμή του αρχείου για να δείξεις τι σημαίνουν.</span><//>`) : html`<${DutyAliases} codes=${res.duties.unknown}/>`}<${DutyDays} p=${res.duties}/>`}
    ${res.lists.map(l => html`<${List} key=${l.title} title=${l.title} items=${l.items}/>`)}
    ${(res as any).removed?.length > 0 && html`<div className="field"><span className="field__label">Σβήστηκαν από το Excel (${(res as any).removed.length})</span><ul className="note" style=${{ margin: 0 }}>${(res as any).removed.slice(0, 40).map((t: string) => html`<li key=${t}>${t}</li>`)}</ul>
      <label className="rule"><input type="checkbox" className="ui-check" checked=${del} onChange=${(e: any) => setDel(e.target.checked)}/><span><b>Σβήσε τες και από την εφαρμογή</b><small>Αλλιώς μένουν στην εφαρμογή και ξαναγράφονται στο Excel.</small></span></label></div>`}
    ${res.notes.map(t => html`<p key=${t} className="note">${t}</p>`)}
    ${res.sp.dup > 0 && html`<p className="note">${res.sp.dup === 1 ? '1 άτομο είναι' : res.sp.dup + ' άτομα είναι'} δύο φορές στο φύλλο· κρατήθηκε η πρώτη γραμμή.</p>`}
    <p className="note">Από εκεί και πέρα ό,τι αλλάζεις στην εφαρμογή γράφεται και σε αυτό το φύλλο${b.write === false ? ' με την «Ενημέρωση Excel»' : ''}.</p>
  <//>`;
}

// Έλεγχος υπηρεσιών ανά μέρα: τι περνά από το Excel, τι διαφέρει (κρατιέται της εφαρμογής), τι έχει μόνο η εφαρμογή
// (γράφεται στο Excel) και τι έσβησες στην εφαρμογή (σβήνεται και από το Excel)· οι μέρες με λάθος στο Excel (δεν
// περνούν), οι μελλοντικές (δεν περνούν ποτέ) και πόσες είναι ίδιες
function DutyDays({ p }: { p: DutiesPlan }) {
  const { state } = useStore(); const pm = seatMap(state);
  const nm = (pid: number | null | undefined) => (pid == null ? '—' : pm.get(pid) ? shortName(pm.get(pid)!) : '?');
  return html`<div className="field">
    ${(p.warn || []).map(t => html`<${Alert} key=${t} tone="warn"><span>${t}</span><//>`)}
    ${p.errors.length > 0 && html`<${Alert} tone="bad"><span><b>Δεν περνούν ${p.errors.length === 1 ? '1 μέρα' : p.errors.length + ' μέρες'}: ο ίδιος κωδικός θέσης σε δύο άτομα.</b> Διόρθωσέ το στο Excel και ξαναδιάβασε· ως τότε η εφαρμογή δεν γράφει εκεί.
      <ul className="srcalert__list">${p.errors.map(e => html`<li key=${e.date}>${dow(e.date)} ${dm(e.date)}: ${e.text}</li>`)}</ul></span><//>`}
    ${p.days.length > 0 && html`<span className="field__label">Ανά μέρα (κρατιέται της εφαρμογής)</span>
      ${p.days.map(d => { const n = d.adds.length + d.differ.length + d.extra.length + d.gone.length;
        return html`<details key=${d.date} className="note" open=${p.days.length <= 3}><summary>${dow(d.date)} ${dm(d.date)} · ${d.adds.length ? d.adds.length + ' από Excel' : 'τίποτα από Excel'}${d.extra.length + d.differ.length + d.gone.length ? ' · ' + (d.extra.length + d.differ.length + d.gone.length) + ' γράφονται στο Excel' : ''}${d.locked && d.adds.length ? ' · αλλάζει κλειδωμένη μέρα' : ''}${d.twice.length ? ' · ⚠ δύο υπηρεσίες την ίδια μέρα: ' + d.twice.map(nm).join(', ') : ''}</summary>
        <ul key=${n}>${d.adds.map((a, i) => html`<li key=${'a' + i}>${a.label}: ${nm(a.pid)}${a.by != null ? ' (η θέση είναι ήδη του ' + nm(a.by) + ' στην εφαρμογή)' : ''}</li>`)}
          ${d.differ.map((x, i) => html`<li key=${'d' + i}>Διαφέρει, κρατιέται της εφαρμογής: ${nm(x.pid)} ${x.app} (Excel: ${x.excel})</li>`)}
          ${d.extra.map((x, i) => html`<li key=${'e' + i}>Η εφαρμογή έχει επιπλέον: ${nm(x.pid)} ${x.label}· θα γραφτεί στο Excel</li>`)}
          ${d.gone.map((x, i) => html`<li key=${'g' + i}>Το έσβησες στην εφαρμογή: ${nm(x.pid)} (Excel: ${x.excel})· θα σβηστεί και από το Excel</li>`)}</ul></details>`; })}`}
    ${p.future.length > 0 && html`<p className="note">Μετά από σήμερα, δεν περνούν: ${p.future.map(dm).join(', ')}.</p>`}
    ${p.same > 0 && html`<p className="note">${p.same} ${p.same === 1 ? 'μέρα ίδια' : 'μέρες ίδιες'} με την εφαρμογή.</p>`}
  </div>`;
}

// Άγνωστοι κωδικοί στον έλεγχο υπηρεσιών: τι σημαίνει ο καθένας (θέση, είδος χωρίς θέση ή «δεν είναι υπηρεσία»).
// Η επιλογή κρατιέται στις ρυθμίσεις και ισχύει και στις επόμενες αναγνώσεις.
function DutyAliases({ codes }: { codes: string[] }) {
  const { state, run } = useStore();
  if (!codes.length) return null;
  const posts = postsOf(state.settings);
  const save = (raw: string, v: string) => { if (!v) return; run({ t: 'setSettings', settings: { dutyCodeAliases: { ...(state.settings.dutyCodeAliases || {}), [codeKey(raw)]: v } }, text: 'ο κωδικός «' + raw + '» στον έλεγχο υπηρεσιών σημαίνει ' + (v === 'ignore' ? '«δεν είναι υπηρεσία»' : v.startsWith('kind:') ? KIND_NAME[v.slice(5) as DutyKind].toLowerCase() + ' χωρίς θέση' : postBy(state, v)?.label || v) }, false); };
  return html`<div className="field"><span className="field__label">Κωδικοί που δεν αναγνωρίστηκαν: τι σημαίνει ο καθένας;</span>
    ${codes.map(u => html`<div key=${u} className="field-row" style=${{ alignItems: 'center' }}><span className="plan__fn" style=${{ minWidth: '120px' }}>${u}</span>
      <${Select} className="ui-select" aria-label=${'Τι σημαίνει ο κωδικός ' + u} value="" onChange=${(e: any) => save(u, e.target.value)}>
        <option value="">Παραλείπεται (διάλεξε…)</option><option value="ignore">Δεν είναι υπηρεσία</option>
        <optgroup label="Υπηρεσία χωρίς θέση">${(Object.keys(KIND_NAME) as DutyKind[]).map(k => html`<option key=${k} value=${'kind:' + k}>${KIND_NAME[k]}</option>`)}</optgroup>
        <optgroup label="Θέση">${posts.map(x => html`<option key=${x.k} value=${x.k}>${x.label}${x.code ? ' (' + x.code + ')' : ''}</option>`)}</optgroup>
      <//></div>`)}
    <span className="field__help">Η επιλογή κρατιέται για τις επόμενες αναγνώσεις. Οι κωδικοί των θέσεων αλλάζουν στις <${GoLink} view="templates" params=${{ tab: 'duty', dsub: 'blocks' }}>Ρυθμίσεις › Υπηρεσίες<//>.</span></div>`;
}

// Ενημέρωση Excel: τι θα γραφτεί, γραμμή-γραμμή, πριν γραφτεί
function WriteDialog({ list, onClose }: { list: ListKind; onClose: () => void }) {
  const toast = useToast();
  const [pv, setPv] = useState<WritePreview | { ok: false; error: string } | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { window.api.srcPlan(list).then(setPv); }, [list]);
  const go = async () => {
    setBusy(true);
    try {
      const r = await window.api.srcWrite(list);
      if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; }
      onClose(); toast({ text: r.text, actions: [{ label: 'Άνοιξε', fn: () => window.api.openPath(r.file) }] });
    } finally { setBusy(false); }
  };
  return html`<${Dialog} size="lg" title=${KIND[list].label + ': ενημέρωση Excel'} description=${pv && pv.ok ? base(pv.file) : ''} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${busy || !pv || !pv.ok || (!pv.total && !pv.create && !pv.tidy?.length)} why=${pv && pv.ok ? 'Το Excel έχει ήδη όσα ξέρει η εφαρμογή· δεν χρειάζεται αλλαγή' : 'Το Excel δεν διαβάστηκε'} onClick=${go}>${busy ? 'Γράφεται…' : 'Γράψε στο Excel'}<//>`}>
    ${!pv ? html`<p>Ανάγνωση…</p>` : !pv.ok ? html`<${Alert} tone="bad"><span>${pv.error}</span><//>` : html`<div>
      ${pv.create && html`<${Alert} tone="info"><span>Δεν υπάρχει ακόμα· θα φτιαχτεί με τίτλο και επικεφαλίδες στο ${base(pv.file)}.</span><//>`}
      ${!pv.total && !pv.create ? html`<${Alert} tone="ok"><span>✓ Το Excel έχει ήδη ό,τι έχει η εφαρμογή.</span><//>` : html`<p style=${{ marginTop: 0 }}><b>${pv.total}</b> ${pv.total === 1 ? 'αλλαγή θα γραφτεί' : 'αλλαγές θα γραφτούν'}. Η προηγούμενη έκδοση μένει στο _προηγούμενα.</p>
        <ul className="hist">${pv.lines.slice(0, 80).map((l, i) => html`<li key=${i}><span className="nw">Γρ. ${l.r + 1}</span> <b>${l.who}</b> ${l.text}</li>`)}</ul>${pv.lines.length > 80 && html`<p className="note">… και ${pv.lines.length - 80} ακόμα</p>`}`}
      ${!!pv.tidy?.length && html`<details className="note" open><summary>Μορφή που λείπει από το φύλλο (μπαίνει μαζί)</summary><ul>${pv.tidy.map(t => html`<li key=${t}>${t}</li>`)}</ul></details>`}
      ${pv.foreign > 0 && html`<p className="note">${pv.foreign === 1 ? '1 γραμμή του Excel δεν είναι' : pv.foreign + ' γραμμές του Excel δεν είναι'} στην εφαρμογή (γράφτηκαν με το χέρι): δεν αγγίζονται. Πάτα «Ανανέωση από Excel» για να περάσουν.</p>`}
      ${!!pv.ambiguous?.length && html`<${Alert} tone="warn"><span>${pv.ambiguous.slice(0, 10).map(l => 'Γρ. ' + (l.r + 1) + ' ' + l.who).join(', ')}${pv.ambiguous.length > 10 ? ' …' : ''}: αμφίσημη γραμμή (συνονόματοι χωρίς ΑΣΜ), δεν αγγίζεται. Βάλε ΑΣΜ ή πατρώνυμο για να ξεχωρίζουν.</span><//>`}
      ${(pv.warn || []).map(t => html`<${Alert} key=${t} tone="warn"><span>${t}</span><//>`)}
      ${pv.notFound.length > 0 && html`<${Alert} tone="warn"><span>Δεν βρέθηκαν στο φύλλο: ${pv.notFound.slice(0, 10).join(', ')}${pv.notFound.length > 10 ? ' …' : ''}</span><//>`}
    </div>`}
  <//>`;
}

// Εισαγωγή προσωπικού: η ίδια προεπισκόπηση για το κουμπί του Δυναμολογίου και για τα Αρχεία Excel
export function RosterPreview({ pv, onDone, onCancel }: { pv: ImportPreview; onDone: () => void; onCancel: () => void }) {
  const { refresh, state } = useStore(); const toast = useToast();
  const [deact, setDeact] = useState(true); const [okd, setOkd] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const doubt = (pv.declared != null && pv.declared !== pv.found) || pv.suspicious.length > 0;
  const go = async () => {
    setBusy(true);
    try { const r = await window.api.applyRoster(pv.token, deact); if (!r.ok) { setErr(r.error); return; } await refresh(); toast({ text: r.text }); onDone(); }
    finally { setBusy(false); }
  };
  return html`<div style=${{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
    <div><span className="plan__fn">${pv.file}</span>${pv.essos && html` <${Badge} tone="info">ΕΣΣΟ ${pv.essos}<//>`}</div>
    <div className="tiles"><div className="tile tile--main"><span className="tile__n">${pv.active}</span><span className="tile__l">Σε δύναμη</span></div><div className="tile"><span className="tile__n">${pv.added}</span><span className="tile__l">Νέοι</span></div><div className="tile"><span className="tile__n">${pv.changes.length}</span><span className="tile__l">Αλλάζουν</span></div><div className="tile"><span className="tile__n">${pv.same}</span><span className="tile__l">Ίδιοι</span></div><div className="tile"><span className="tile__n">${pv.total - pv.active}</span><span className="tile__l">Εκτός δύναμης</span></div></div>
    ${pv.declared != null && pv.declared === pv.found && html`<${Alert} tone="ok"><span>✓ Το Δυναμολόγιο γράφει <b>ΣΥΝΟΛΟ ${pv.declared}</b> και βρέθηκαν <b>${pv.found}</b> άτομα. Ταιριάζουν.</span><//>`}
    ${pv.changes.length > 0 && html`<details className="note" open=${pv.changes.length <= 12}><summary>Τι αλλάζει (${pv.changes.length})</summary><ul>${pv.changes.slice(0, 120).map((c, i) => html`<li key=${i}><b>${c.who}</b>: ${c.what}</li>`)}</ul>${pv.changes.length > 120 && html`<p>… και ${pv.changes.length - 120} ακόμα</p>`}</details>`}
    ${!pv.changes.length && !pv.added && html`<${Alert} tone="ok"><span>✓ Η εφαρμογή έχει ήδη ό,τι γράφει το Excel για όσους υπάρχουν.</span><//>`}
    ${pv.warnings.map(w => html`<${Alert} key=${w} tone="warn"><span>${w}</span><//>`)}
    ${pv.skipped.length > 0 && html`<details className="note"><summary>Αγνοήθηκαν ${pv.skipped.length} γραμμές που δεν είναι άτομα (σύνολα, επικεφαλίδες)</summary><p>${[...new Set(pv.skipped)].join(' · ')}</p></details>`}
    ${pv.suspicious.length > 0 && html`<${Alert} tone="warn"><span>${pv.suspicious.length} γραμμές δεν έχουν ούτε ΑΣΜ, ούτε τηλέφωνο, ούτε θάλαμο. Είναι σίγουρα άτομα; ${pv.suspicious.slice(0, 12).join(' · ')}${pv.suspicious.length > 12 ? ' …' : ''}</span><//>`}
    ${doubt && html`<label className="rule"><input type="checkbox" className="ui-check" checked=${okd} onChange=${(e: any) => setOkd(e.target.checked)}/><span><b>Το έλεγξα, συνέχισε</b><small>Χρειάζεται επειδή κάτι δεν ταιριάζει παραπάνω.</small></span></label>`}
    ${state.people.length > 0 && html`<label className="rule"><input type="checkbox" className="ui-check" checked=${deact} onChange=${(e: any) => setDeact(e.target.checked)}/><span><b>Όσοι δεν είναι στο αρχείο → εκτός δύναμης</b><small>${pv.missing ? pv.missing + ' άτομα της εφαρμογής δεν βρέθηκαν στο αρχείο.' : 'Όλοι της εφαρμογής βρέθηκαν στο αρχείο.'} Όσοι έχουν ιστορικό κρατιούνται· όσοι δεν έχουν καμία καταχώρηση (π.χ. λάθος γραμμές παλιάς εισαγωγής) σβήνονται.</small></span></label>`}
    <div style=${{ display: 'flex', gap: '8px' }}><${Button} variant="outline" onClick=${onCancel}>Άκυρο<//><${Button} disabled=${busy || (doubt && !okd)} why="Τσέκαρε πρώτα «Το έλεγξα, συνέχισε»" onClick=${go}>Εισαγωγή ${pv.total} ατόμων<//></div>
    <span className="note">Πριν την εισαγωγή κρατιέται αντίγραφο της βάσης. Αναιρείται από το Ιστορικό. Από εκεί και πέρα οι διορθώσεις σου στα άτομα γράφονται και στο ίδιο αρχείο (ρυθμίζεται στα «Αρχεία Excel»).</span>
    ${err && html`<${Alert} tone="bad"><span>${err}</span><//>`}
  </div>`;
}

// ------------------------------------------------------------------ φάκελοι αρχείων (Ρυθμίσεις)
// Πού φτιάχνει η εφαρμογή τα αρχεία της: ένας γενικός φάκελος, και αν θες δικός του για κάθε έντυπο και για τα νέα Excel κάθε είδους
export function FoldersCard() {
  const { state, boot, refresh } = useStore(); const toast = useToast();
  const st = state.settings; const general = st.outputDir || boot.outputDir; const forms = st.forms || {};
  const done = async (r: { ok: true } | { ok: false; error: string } | null, text: string) => { if (!r) return; if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } await refresh(); toast({ text }); };
  const choose = async (t: DirTarget, label: string) => { const r = await window.api.dirChoose(t); await done(r, label + ': στον φάκελο που διάλεξες'); };
  const reset = async (t: DirTarget, label: string) => done(await window.api.dirReset(t), label + (t === 'output' ? ': ξανά ο φάκελος της εφαρμογής' : ': ξανά στον γενικό φάκελο'));
  const monthly = async (f: FormKind, on: boolean) => { const r = await window.api.formSave(f, { ...(forms[f] || {}), monthly: on }); await done(r, on ? 'Υποφάκελος ανά μήνα' : 'Χωρίς υποφάκελο ανά μήνα'); };
  const row = (key: string, t: DirTarget, label: string, own: string | undefined, extra?: unknown, sub = '') => html`<li key=${key} className="srcrow">
    <div className="srcrow__main"><b>${label}</b>${own && t !== 'output' && html` <${Badge} tone="info">δικός του<//>`}
      <small><span className="plan__fn" title=${own || general}>${(own || general) + sub}</span>${!own && t !== 'output' ? ' (ο γενικός)' : ''}</small></div>
    <div className="srcrow__act">
      <${Button} size="sm" variant="outline" onClick=${() => choose(t, label)}>Άλλαξε…<//>
      <${Button} size="sm" variant="ghost" onClick=${() => window.api.dirOpen(t)}>Άνοιξε<//>
      ${own && html`<${Button} size="sm" variant="ghost" data-tip=${t === 'output' ? 'Ο φάκελος Έγγραφα\\Γραφείο Ίλης' : 'Να πηγαίνει στον γενικό φάκελο'} onClick=${() => reset(t, label)}>${t === 'output' ? 'Προεπιλογή' : 'Στον γενικό'}<//>`}
    </div>${extra}</li>`;
  return html`<${Card} title="Φάκελοι αρχείων">
    <p className="note" style=${{ marginTop: 0 }}>Πού φτιάχνει η εφαρμογή τα αρχεία της. Ό,τι δεν έχει δικό του φάκελο πάει στον <b>γενικό</b>. Τα αρχεία που έχουν ήδη φτιαχτεί μένουν εκεί που είναι· στον νέο φάκελο πηγαίνουν τα επόμενα.</p>
    <ul className="srclist">${row('output', 'output', 'Γενικός φάκελος', st.outputDir || undefined)}</ul>
    <h4 className="folders__h">Έντυπα</h4>
    <ul className="srclist">${FORMS(state.settings).map(([f, label]) => { const b = forms[f] || {};
      return row(f, { form: f }, label, b.dir, html`<label className="srcrow__opt"><input type="checkbox" className="ui-check" checked=${b.monthly !== false} onChange=${(e: any) => monthly(f, e.target.checked)}/><span>Υποφάκελος ανά μήνα (ΕΕΕΕ-ΜΜ)</span></label>`, b.monthly === false ? '' : '\\ΕΕΕΕ-ΜΜ'); })}</ul>
    <h4 className="folders__h">Νέα Excel ανά είδος</h4>
    <p className="note" style=${{ marginTop: 0 }}>Όταν πατάς «Νέο αρχείο…» σε ένα είδος στα Αρχεία Excel, το Excel φτιάχνεται κατευθείαν σε αυτόν τον φάκελο. Όταν έχει οριστεί Δυναμολόγιο, οι καταστάσεις, τα πόστα, τα εκτός δύναμης και οι δυνατότητες μπαίνουν ως νέο φύλλο εκεί («Νέο φύλλο…»).</p>
    <ul className="srclist">${NEW_KINDS.map(k => { const file = st.sources?.[k]?.file;
      return row(k, { kind: k }, KIND[k].label, st.newDirs?.[k], file && html`<small className="srcrow__opt" style=${{ cursor: 'default' }}>Τωρινό αρχείο: <span className="plan__fn" title=${file}>${file}</span></small>`); })}</ul>
  <//>`;
}

// ------------------------------------------------------------------ έντυπα: template, φύλλο, φάκελος
// τα δικά σου έντυπα υπηρεσιών βγαίνουν με το έντυπο της ΣΒΕΝ ή της ΣΠΕΝ: φαίνονται δίπλα του
const withOwn = (st: Settings, base: string, label: string) => { const o = (st.phases || []).filter(x => !x.gone && x.base === base).map(x => x.name); return o.length ? label + ' (και ' + o.join(', ') + ')' : label; };
const FORMS = (st: Settings): [FormKind, string][] => [...(st.mode === 'unit' ? (st.phases || []).some(x => !x.gone && x.base === 'sven') ? [['froura', withOwn(st, 'sven', 'ΦΡΟΥΡΑ (απλό έντυπο)')] as [FormKind, string]] : [] : [['froura', withOwn(st, 'sven', 'ΦΡΟΥΡΑ ΣΒΕΝ')] as [FormKind, string]]), ['frouraSpen', withOwn(st, 'spen', st.mode === 'unit' ? 'ΦΡΟΥΡΑ' : 'ΦΡΟΥΡΑ ΣΠΕΝ')], ['hkai', HK()], ['outs', 'Εξοδούχοι / Παραμένοντες'], ['check', 'Έλεγχος υπηρεσιών (μηνιαίο)']];
function FormsCard({ outs }: { outs: FormOut[] }) {
  const { state, boot, refresh } = useStore(); const toast = useToast(); const printFile = usePrintFile();
  const [dlg, setDlg] = useState<{ form: FormKind; info: FormInfo } | null>(null);
  const [mapDlg, setMapDlg] = useState<{ form: FormKind; file?: string; sheet?: string } | null>(null);
  const [listDlg, setListDlg] = useState<{ form: FormKind; file?: string; sheet?: string } | null>(null);
  const [cellDlg, setCellDlg] = useState<{ form: FormKind; file?: string } | null>(null);
  const forms = state.settings.forms || {};
  const save = async (f: FormKind, b: FormBinding | null, text: string) => { const r = await window.api.formSave(f, b); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return false; } await refresh(); toast({ text }); return true; };
  const pickTpl = async (f: FormKind) => { const r = await window.api.formPick(f); if (!r) return; if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } setDlg({ form: f, info: r }); };
  const editTpl = async (f: FormKind) => { const r = await window.api.formInfo(f); if (!r.ok) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } setDlg({ form: f, info: r }); };
  const pickDir = async (f: FormKind) => { const d = await window.api.formDir(f); if (d) await save(f, { ...(forms[f] || {}), dir: d }, 'Το έντυπο θα βγαίνει στο ' + d); };
  return html`<${Card} title="Έντυπα: template και φάκελος">
    <p className="note" style=${{ marginTop: 0 }}>Κάθε έντυπο μπορεί να βγαίνει από δικό σου template (αρχείο και φύλλο) σε δικό του φάκελο. Ό,τι έχει ήδη βγει για σήμερα ή επόμενη μέρα <b>ενημερώνεται μόνο του</b> όταν αλλάξεις κάτι στην εφαρμογή.</p>
    <ul className="srclist">${FORMS(state.settings).map(([f, label]) => {
      const b = forms[f] || {}; const out = outs.filter(o => o.form === f);
      return html`<li key=${f} className="srcrow">
        <div className="srcrow__main"><b>${label}</b>${b.file && html` <${Badge} tone="info">δικό σου<//>`}
          <small>${f === 'check' ? 'Φτιάχνεται από την εφαρμογή' : b.file ? html`<span className="plan__fn" title=${b.file}>${base(b.file)}${b.sheet ? ' › ' + b.sheet : ''}</span>` : 'Template της εφαρμογής'} · φάκελος: ${(b.dir || state.settings.outputDir || boot.outputDir) + (b.monthly === false ? '' : '\\ΕΕΕΕ-ΜΜ')}</small>
          ${out.map(o => html`<small key=${o.file} className=${o.error ? 'txt-bad' : ''}>${base(o.file)}: ${o.error ? o.error : o.pending ? 'περιμένει (ανοιχτό στο Excel)' : 'ενημερωμένο ' + o.at} · <${Button} size="sm" variant="link" onClick=${() => printFile(o.file)}>Εκτύπωση<//></small>`)}</div>
        <div className="srcrow__act">
          ${f !== 'check' && html`<${Button} size="sm" variant="outline" onClick=${() => pickTpl(f)}>Template…<//>`}
          ${f !== 'check' && (b.file || f === 'hkai' || f === 'outs') && html`<${Button} size="sm" variant="ghost" onClick=${() => editTpl(f)}>${f === 'hkai' ? 'Κελιά…' : 'Φύλλα…'}<//>`}
          ${f === 'hkai' && b.file && html`<${Button} size="sm" variant="ghost" data-tip="Πες στην εφαρμογή τι σημαίνει κάθε στήλη και γραμμή του εντύπου της μονάδας" onClick=${() => setMapDlg({ form: f, file: b.file, sheet: b.sheet })}>Αντιστοίχιση…<//>`}
          ${(f === 'froura' || f === 'frouraSpen' || f === 'outs') && b.file && html`<${Button} size="sm" variant="ghost" data-tip=${f === 'outs' ? 'Πες στην εφαρμογή ποιες είναι οι λίστες εξοδούχων και αδειούχων του αρχείου της μονάδας' : 'Πες στην εφαρμογή ποια θέση της εφαρμογής είναι κάθε θέση της λίστας του αρχείου της μονάδας'} onClick=${() => setListDlg({ form: f, file: b.file, sheet: b.sheet })}>Αντιστοίχιση…<//>`}
          ${(f === 'froura' || f === 'frouraSpen') && b.file && html`<${Button} size="sm" variant="ghost" data-tip="Δείξε πάνω στην εικόνα του φύλλου τι γράφει η εφαρμογή σε κάθε κελί. Για έντυπο άλλης μονάδας με όποια διάταξη." onClick=${() => setCellDlg({ form: f, file: b.file })}>Χάρτης…<//>`}
          ${f === 'outs' && b.file && html`<${Button} size="sm" variant="ghost" data-tip="Δείξε πάνω στην εικόνα του φύλλου πού είναι η λίστα εξοδούχων και παραμενόντων και τι γράφει κάθε στήλη. Για έντυπο άλλης μονάδας με όποια διάταξη." onClick=${() => setCellDlg({ form: f, file: b.file })}>Χάρτης…<//>`}
          ${f === 'hkai' && b.file && html`<${Button} size="sm" variant="ghost" data-tip="Δείξε πάνω στην εικόνα του φύλλου τι σημαίνει κάθε επικεφαλίδα του πίνακα. Για έντυπο άλλης μονάδας με όποια διάταξη." onClick=${() => setCellDlg({ form: f, file: b.file })}>Χάρτης…<//>`}
          <${Button} size="sm" variant="ghost" onClick=${() => pickDir(f)}>Φάκελος…<//>
          ${(b.file || b.dir) && html`<${Button} size="sm" variant="ghost" data-tip="Template και φάκελος της εφαρμογής" onClick=${() => save(f, null, label + ': ξανά με το template και τον φάκελο της εφαρμογής')}>Προεπιλογή<//>`}
        </div>
        ${html`<label className="srcrow__opt"><input type="checkbox" className="ui-check" checked=${b.monthly !== false} onChange=${(e: any) => save(f, { ...b, monthly: e.target.checked }, e.target.checked ? 'Υποφάκελος ανά μήνα' : 'Χωρίς υποφάκελο ανά μήνα')}/><span>Υποφάκελος ανά μήνα (ΕΕΕΕ-ΜΜ)</span></label>`}
      </li>`;
    })}</ul>
    ${dlg && html`<${FormDialog} form=${dlg.form} info=${dlg.info} current=${forms[dlg.form] || {}} onClose=${() => setDlg(null)} onSave=${async (b: FormBinding) => { if (await save(dlg.form, b, FORMS(state.settings).find(x => x[0] === dlg.form)![1] + ': ' + (b.file ? base(b.file) : 'template της εφαρμογής') + (b.sheet ? ' › ' + b.sheet : ''))) { const a = dlg.info.adapt; const f = dlg.form; setDlg(null); if (f === 'hkai' && b.file && a && a.needs && !a.saved) setMapDlg({ form: f, file: b.file, sheet: b.sheet }); } }} onMap=${(b: FormBinding) => { const f = dlg.form; setDlg(null); setMapDlg({ form: f, file: b.file, sheet: b.sheet }); }}/>`}
    ${listDlg && html`<${ListMapDialog} form=${listDlg.form} file=${listDlg.file} sheet=${listDlg.sheet} onClose=${() => setListDlg(null)} onSaved=${() => setListDlg(null)}/>`}
    ${cellDlg && (cellDlg.form === 'hkai' ? html`<${HkMapDialog} file=${cellDlg.file} onClose=${() => setCellDlg(null)}/>` : html`<${CellMapDialog} form=${cellDlg.form} file=${cellDlg.file} onClose=${() => setCellDlg(null)}/>`)}
    ${mapDlg && html`<${TplMapDialog} form=${mapDlg.form} file=${mapDlg.file} sheet=${mapDlg.sheet} onClose=${() => setMapDlg(null)} onSaved=${() => setMapDlg(null)}/>`}
  <//>`;
}
function FormDialog({ form, info, current, onClose, onSave, onMap }: P) {
  const i: FormInfo = info;
  const [sheet, setSheet] = useState(i.sheet); const [sheet2, setSheet2] = useState(i.sheet2 || '');
  const [map, setMap] = useState<HkaiMap | null>(i.hkai ? i.hkai.map : null);
  const hk = i.hkai;
  const two = form === 'hkai' || form === 'outs';
  const badCell = (v: string) => !!v && !/^[A-Z]+[1-9]\d*$/.test(v);   // κελί σαν Β2: μόνο «2» ή «Β» δεν φτάνει
  const badMap = !!map && (badCell(map.title) || badCell(map.date) || Object.values(map.cols).some(v => !!v && !/^[A-Z]{1,3}$/.test(v)));
  const save = () => {
    const b: FormBinding = { ...current, file: i.custom ? i.file : undefined, sheet, sheet2: two ? sheet2 : undefined };
    if (form === 'hkai' && map && hk) {
      // κρατιούνται μόνο όσα άλλαξε ο χρήστης σε σχέση με την αναγνώριση
      const cells: Partial<HkaiMap> = {}; const rows: Record<string, number> = {}; const cols: Record<string, string> = {};
      for (const r of HK_RANKS) if (map.rows[r] !== hk.map.rows[r]) rows[r] = map.rows[r];
      for (const [k] of HK_COLS) if (map.cols[k] !== hk.map.cols[k]) cols[k] = map.cols[k];
      if (map.title !== hk.map.title) cells.title = map.title; if (map.date !== hk.map.date) cells.date = map.date;
      if (Object.keys(rows).length) cells.rows = rows; if (Object.keys(cols).length) cells.cols = cols;
      b.cells = Object.keys(cells).length ? cells : undefined;
    }
    onSave(b);
  };
  return html`<${Dialog} size=${form === 'hkai' ? 'xl' : 'lg'} title=${'Template: ' + base(i.file)} description=${i.file} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${badMap} why=${badMap ? 'Γράψε κελί σαν Β2 στον Τίτλο και στον Τόπο/ημερομηνία, και γράμμα στήλης σαν Β' : undefined} onClick=${save}>Αποθήκευση<//>`}>
    <div className="field-row">
      <div className="field"><label className="field__label" htmlFor="fd-s1">${form === 'hkai' ? 'Μπροστινή σελίδα' : form === 'outs' ? 'Φύλλο εξοδούχων' : 'Φύλλο του εντύπου'}</label>
        <${Select} id="fd-s1" className="ui-input" value=${sheet} onChange=${(e: any) => setSheet(e.target.value)}>${i.sheets.map(s => html`<option key=${s} value=${s}>${s}</option>`)}<//></div>
      ${two && html`<div className="field"><label className="field__label" htmlFor="fd-s2">${form === 'hkai' ? 'Πίσω σελίδα' : 'Φύλλο παραμενόντων'}</label>
        <${Select} id="fd-s2" className="ui-input" value=${sheet2} onChange=${(e: any) => setSheet2(e.target.value)}>${i.sheets.map(s => html`<option key=${s} value=${s}>${s}</option>`)}<//></div>`}
    </div>
    ${form === 'froura' || form === 'frouraSpen' ? html`<p className="note">Η εφαρμογή γράφει στα ίδια κελιά με το έντυπο της μονάδας (θέσεις, Λ/Υ, Δ/Υ, τιμωρημένοι, απόντες). Κράτα τη διάταξη ίδια· άλλαξε ελεύθερα κεφαλίδες, γραμματοσειρές και περιθώρια.</p>` : null}
    ${form === 'outs' ? html`<p className="note">Η λίστα ξεκινά στη γραμμή 7 με στήλες Βαθμός, Ο-Σ, Επίθετο, Όνομα, Θάλαμος, Τηλέφωνο, Παρατηρήσεις (B έως H), όπως στο έντυπο της μονάδας.</p>` : null}
    ${form === 'hkai' && i.custom && i.adapt && html`<${Alert} tone=${i.adapt.needs && !i.adapt.saved ? 'warn' : 'info'}><span>${i.adapt.saved ? 'Το έντυπο της μονάδας έχει αντιστοίχιση.' : i.adapt.needs ? 'Το έντυπο της μονάδας έχει στήλες ή γραμμές που η εφαρμογή δεν κατάλαβε.' : 'Η εφαρμογή κατάλαβε όλο το έντυπο.'} Σίγουρες: ${i.adapt.sure}, προτάσεις: ${i.adapt.suggest}, δεν τις ξέρω: ${i.adapt.unknown}.</span><${Button} size="sm" variant="outline" onClick=${() => onMap({ ...current, file: i.file, sheet, sheet2 })}>Αντιστοίχιση…<//><//>`}
    ${form === 'hkai' && hk && map && html`<div>
      ${hk.missing.length ? html`<${Alert} tone="warn"><span>Βρέθηκαν ${hk.found} από ${hk.total}. Δεν βρέθηκαν: <b>${hk.missing.join(', ')}</b>. Γράψε τη γραμμή ή τη στήλη τους παρακάτω.</span><//>` : html`<${Alert} tone="ok"><span>✓ Βρέθηκαν όλες οι γραμμές και οι στήλες (${hk.found} από ${hk.total}) από τα κείμενα του εντύπου.</span><//>`}
      <div className="hkmap">
        <div><h3>Γραμμή ανά βαθμό</h3>${HK_RANKS.map(r => html`<label key=${r} className="hkmap__row"><span>${r}</span><input className="ui-input" type="number" min="1" value=${map.rows[r] || ''} onChange=${(e: any) => setMap({ ...map, rows: { ...map.rows, [r]: +e.target.value || 0 } })}/></label>`)}
          <h3>Κελιά</h3>
          <label className="hkmap__row"><span>Τίτλος (ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ…)</span><input className="ui-input" value=${map.title} aria-invalid=${badCell(map.title) || undefined} placeholder="π.χ. Β2" onChange=${(e: any) => setMap({ ...map, title: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}/></label>
          <label className="hkmap__row"><span>Τόπος και ημερομηνία</span><input className="ui-input" value=${map.date} aria-invalid=${badCell(map.date) || undefined} placeholder="π.χ. Β9" onChange=${(e: any) => setMap({ ...map, date: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}/></label></div>
        <div><h3>Στήλη ανά είδος</h3>${HK_COLS.map(([k, label]) => html`<label key=${k} className="hkmap__row"><span>${label}</span><input className="ui-input" value=${map.cols[k] || ''} onChange=${(e: any) => setMap({ ...map, cols: { ...map.cols, [k]: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') } })}/></label>`)}</div>
      </div></div>`}
  <//>`;
}
