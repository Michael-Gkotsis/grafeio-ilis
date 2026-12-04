// Ρυθμίσεις › ΕΣΣΟ: η τωρινή ΕΣΣΟ, «Νέα ΕΣΣΟ» σε βήματα και «Επαναφορά ΕΣΣΟ» από τον φάκελο του αρχείου της (Michael, 17/10)
import { useEffect, useMemo, useState } from 'react';
import { html, Alert, Badge, Button, Why, Card, Dialog, Segmented, useToast } from '../ui';
import { useNav, useStore } from '../store';
import { ESSO_SERIES, currentEsso, essoName, nextEsso, parseEsso, type Esso, type EssoSeries } from '../../shared/esso';
import { MONTHS, dmy } from '../../shared/dates';
import { Select } from '../select';
import { newStem } from '../../shared/fileNames';
import { dischargeLabel, daysToDischarge, ESSO_MONTH, essoDischarge, essoMonthsOf, essoRows, isUnit } from '../../shared/mode';
import type { EssoArchiveInfo, EssoInfo, EssoResult, ImportPreview } from '../../shared/api';
import { UNIT_KINDS, reportOf, unitKindOf, unitSettingsFor, type UnitKind, HK } from '../../shared/unit';
import { UnitKindField } from './hkrows';
import { GoLink } from '../common';
import { DischargeDialog, ScheduledMoves } from './moves';
type P = any;

const join = (dir: string, name: string) => dir.replace(/[\\/]+$/, '') + (dir.includes('\\') ? '\\' : '/') + name;
const seriesItems = ESSO_SERIES.map(s => ({ value: s, label: s + '΄' }));
// «2026-08-10 09:12» → «10/08/2026 09:12»
const atTxt = (at: string) => (/^\d{4}-\d{2}-\d{2}/.test(at) ? dmy(at.slice(0, 10)) + at.slice(10) : at);

function EssoFields({ v, onChange, id }: P) {
  return html`<div className="field-row" style=${{ alignItems: 'flex-end' }}>
    <div className="field" style=${{ flex: 'none' }}><span className="field__label">Σειρά</span><${Segmented} value=${v.s} onChange=${(s: EssoSeries) => onChange({ ...v, s })} items=${seriesItems}/></div>
    <div className="field" style=${{ flex: 'none', width: '120px' }}><label className="field__label" htmlFor=${id}>Έτος</label><input id=${id} className="ui-input" type="number" min="2000" max="2100" value=${v.y} onChange=${(e: any) => onChange({ ...v, y: Math.floor(+e.target.value) || v.y })}/></div>
  </div>`;
}

// Λειτουργία μονάδας: οι ΕΣΣΟ που υπάρχουν στη δύναμη, με πόσοι είναι μέσα/έξω και πότε απολύονται περίπου
function UnitEssoTable() {
  const { state, run, today } = useStore(); const nav = useNav();
  const rows = useMemo(() => essoRows(state.people), [state.people]);
  const em = essoMonthsOf(state.settings);
  // Λ4: μήνας κατάταξης ανά σειρά (αλλάζει αμέσως, με αναίρεση)· στις Ρυθμίσεις μένουν μόνο όσες άλλαξες
  const setMonth = (s: EssoSeries, m: number) => {
    const cur = { ...(state.settings.essoMonth || {}) }; if (m === ESSO_MONTH[s]) delete cur[s]; else cur[s] = m;
    return run({ t: 'setSettings', settings: { essoMonth: Object.keys(cur).length ? cur : undefined }, text: 'μήνας κατάταξης ' + s + '΄ ΕΣΣΟ: ' + MONTHS[m - 1] }, false);
  };
  const [dis, setDis] = useState<string | null>(null);
  const noEsso = state.people.filter(p => p.active && !parseEsso(p.essos)).length;
  return html`<${Card} title="ΕΣΣΟ στη μονάδα">
    ${rows.length ? html`<table className="legend"><thead><tr><th>ΕΣΣΟ</th><th>Σε δύναμη</th><th>Εκτός δύναμης</th><th>Απόλυση περίπου</th><th></th></tr></thead><tbody>
      ${rows.map(r => { const d = essoDischarge(r.esso, 12, em), n = daysToDischarge(d, today);
        return html`<tr key=${r.txt}><td className="nw"><b>${r.txt}</b></td><td>${r.active}</td><td>${r.inactive}</td>
          <td>${dischargeLabel(d)}${n >= 0 && n <= 30 && html` <${Badge} tone="warn">σε ${n} ${n === 1 ? 'μέρα' : 'μέρες'}<//>`}${n < 0 && r.active > 0 && html` <${Badge} tone="bad">πέρασε<//>`}</td>
          <td><${Button} size="sm" variant="outline" disabled=${!r.active} why=${r.active ? '' : 'Κανείς δεν είναι σε δύναμη'} onClick=${() => nav.go('people', { filter: 'esso:' + r.txt })} data-tip="Στρατιώτες, μόνο αυτή η ΕΣΣΟ">Ποιοι<//><${Button} size="sm" variant="outline" disabled=${!r.active} why=${r.active ? '' : 'Κανείς δεν είναι σε δύναμη'} onClick=${() => setDis(r.txt)}>Απόλυση ΕΣΣΟ…<//></td></tr>`; })}</tbody></table>`
      : html`<p className="note" style=${{ margin: 0 }}>Κανείς από τους στρατιώτες δεν έχει ΕΣΣΟ στην καρτέλα του.</p>`}
    ${noEsso > 0 && html`<p className="note">${noEsso} ${noEsso === 1 ? 'στρατιώτης σε δύναμη δεν έχει' : 'στρατιώτες σε δύναμη δεν έχουν'} ΕΣΣΟ στην καρτέλα τους.</p>`}
    <div className="field-row" style=${{ alignItems: 'flex-end' }}>${ESSO_SERIES.map(s => html`<div className="field" key=${s} style=${{ flex: 'none' }}><label className="field__label" htmlFor=${'em-' + s}>Μήνας κατάταξης ${s}΄</label>
      <${Select} id=${'em-' + s} className="ui-select" value=${String(em[s])} onChange=${(e: any) => setMonth(s, +e.target.value)}>${MONTHS.map((n, i) => html`<option key=${i} value=${String(i + 1)}>${n}${i + 1 === ESSO_MONTH[s] ? ' (προεπιλογή)' : ''}</option>`)}<//></div>`)}</div>
    <p className="note">Η απόλυση βγαίνει από τον μήνα κατάταξης κάθε σειράς (προεπιλογή: Α΄ Φεβρουάριος, Β΄ Μάιος, Γ΄ Αύγουστος, Δ΄ Νοέμβριος· τον αλλάζεις παραπάνω) και 12 μήνες μετά. Είναι ενδεικτική: για όσους κάνουν μικρότερη θητεία ισχύει η ημερομηνία που θα ορίσεις εσύ.</p>
    ${dis && html`<${DischargeDialog} esso=${dis} onClose=${() => setDis(null)}/>`}
  <//>`;
}

export function EssoCards() {
  const { state, run, today } = useStore(); const toast = useToast();
  const unit = isUnit(state.settings);
  const [info, setInfo] = useState<EssoInfo | null>(null);
  const [edit, setEdit] = useState<Esso | null>(null);
  const [wiz, setWiz] = useState(false); const [done, setDone] = useState<Extract<EssoResult, { ok: true }> | null>(null);
  const [restore, setRestore] = useState<EssoArchiveInfo | null>(null);
  const load = () => window.api.essoInfo().then(setInfo, () => setInfo(null));
  useEffect(() => { load(); }, []);
  const cur = currentEsso(state); const own = state.settings.essos;
  const saveEdit = async () => { if (!edit) return; if (await run({ t: 'setSettings', settings: { essos: { ...(own || {}), s: edit.s, y: edit.y } }, text: 'ΕΣΣΟ ' + essoName(edit) })) setEdit(null); };
  const pick = async () => { const r = await window.api.essoPick(); if (!r) return; if ('ok' in r) { toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); return; } setRestore(r); };
  return html`<div className="stack">
    ${unit ? html`<${UnitEssoTable}/><${ScheduledMoves}/>` : html`<${Card} title="ΕΣΣΟ">
      <dl className="kv"><dt>Τωρινή</dt><dd>${cur ? html`<b>${essoName(cur)}</b>` : html`<span className="muted">δεν έχει οριστεί</span>`}
          ${!own && cur && html` <span className="muted">(από το Δυναμολόγιο)</span>`}${own?.from && html` <span className="muted">· από ${dmy(own.from)}</span>`}
          ${!edit && html` <${Button} variant="link" onClick=${() => setEdit(cur || nextEsso(null, today))}>Διόρθωση<//>`}</dd>
        <dt>Σε δύναμη</dt><dd>${state.people.filter(p => p.active).length} στρατιώτες</dd></dl>
      ${edit && html`<div className="field"><${EssoFields} v=${edit} onChange=${setEdit} id="es-y"/>
        <span className="field__help">Αλλάζει μόνο το όνομα που δείχνει η εφαρμογή (πάνω δεξιά, νέος στρατιώτης, νέα Excel). Για νέα σειρά νεοσυλλέκτων πάτα «Νέα ΕΣΣΟ».</span>
        <div className="toolbar"><${Button} size="sm" onClick=${saveEdit}>Αποθήκευση<//><${Button} size="sm" variant="ghost" onClick=${() => setEdit(null)}>Άκυρο<//></div></div>`}
      <p className="note">Η <b>Νέα ΕΣΣΟ</b> κρατά όλη την τωρινή (βάση, Excel, ιστορικό) σε φάκελο αρχείου, ξεκινά την εφαρμογή χωρίς στρατιώτες και φτιάχνει σε νέο φάκελο τα Excel της νέας ΕΣΣΟ, συνδεδεμένα. Οι ρυθμίσεις, οι υπηρεσίες, οι λίστες, οι αργίες, τα στελέχη και τα templates μένουν.</p>
      <div><${Button} variant="destructive" onClick=${() => setWiz(true)}>Νέα ΕΣΣΟ…<//></div>
    <//>`}
    <${Card} title="Επαναφορά ΕΣΣΟ" actions=${html`<${Button} size="sm" variant="outline" onClick=${pick}>Διάλεξε φάκελο…<//>`}>
      <p className="note" style=${{ marginTop: 0 }}>Ξαναφορτώνει μια παλιά ΕΣΣΟ από τον φάκελο του αρχείου της (π.χ. «Β΄ ΕΣΣΟ 2026 (έως …)», και από USB). Πριν από αυτό η τωρινή μπαίνει κι αυτή στο αρχείο, για να γυρίσεις πίσω.</p>
      ${!info ? 'Φόρτωση…' : !info.archives.length ? html`<p className="note">Δεν υπάρχει ακόμα αρχείο ΕΣΣΟ. Φτιάχνεται με τη «Νέα ΕΣΣΟ».</p>`
        : html`<ul className="hist">${info.archives.slice(0, 20).map(a => html`<li key=${a.dir}><b>${a.name}</b> <span className="muted">${atTxt(a.at)} · ${a.people} σε δύναμη · ${a.files} Excel</span>
          <${Button} size="sm" variant="ghost" onClick=${() => window.api.essoOpen(a.dir)}>Άνοιξε<//><${Button} size="sm" variant="outline" onClick=${() => setRestore(a)}>Επαναφορά<//></li>`)}</ul>`}
    <//>
    ${wiz && info && html`<${NewEssoWizard} info=${info} onClose=${() => setWiz(false)} onDone=${(r: Extract<EssoResult, { ok: true }>) => { setWiz(false); setDone(r); load(); }}/>`}
    ${done && html`<${EssoDone} r=${done} onClose=${() => setDone(null)}/>`}
    ${restore && html`<${RestoreDialog} a=${restore} onClose=${() => setRestore(null)}/>`}
  </div>`;
}

const STEPS = ['ΕΣΣΟ', 'Αρχείο τωρινής', 'Excel νέας', 'Επιβεβαίωση'];
function NewEssoWizard({ info, onClose, onDone }: P) {
  const { state, refresh, today } = useStore(); const toast = useToast();
  const cur = currentEsso(state);
  const [step, setStep] = useState(1);
  const [e, setE] = useState<Esso>(() => nextEsso(cur, today));
  // πού είναι η μονάδα (Michael, 18/10): ίλη → ΗΚΑΙ, λόχος → ΗΚΑΛ· η κεφαλίδα αλλάζει μαζί και διορθώνεται εδώ
  const [u, setU] = useState(() => ({ unitKind: unitKindOf(state.settings), unit: [...state.settings.unit] as [string, string, string], unitName: state.settings.unitName }));
  const [root, setRoot] = useState<string>(info.archiveRoot);
  const [dir, setDir] = useState<string | null>(null);   // δικός σου φάκελος για τη νέα· αλλιώς newRoot\<όνομα>
  const [ros, setRos] = useState<ImportPreview | null>(null); const [rosName, setRosName] = useState('');   // όνομα του νέου κενού Δυναμολογίου (προαιρετικό)
  const [ack, setAck] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const same = cur && cur.s === e.s && cur.y === e.y;
  const target = dir || join(info.newRoot, essoName(e));
  const rosEsso = ros?.essos ? parseEsso(ros.essos) : null;
  const choose = async (def: string, set: (d: string) => void) => { const d = await window.api.essoDir(def); if (d) set(d); };
  const pickRoster = async () => { const r = await window.api.essoRoster(); if (!r) return; if (!r.ok) { setErr(r.error); return; } setErr(null); setRos(r); };
  const start = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await window.api.essoStart({ esso: { s: e.s, y: e.y }, archiveRoot: root, ...(dir ? { newDir: dir } : {}), ...(ros ? { roster: ros.token } : rosName.trim() ? { rosterName: rosName } : {}), unit: u });
      if (!r.ok) { setErr(r.error); return; }
      await refresh(); toast({ text: 'Ξεκίνησε η ' + essoName(e) }); onDone(r);
    } finally { setBusy(false); }
  };
  const desc = html`${STEPS.map((l, i) => html`<span key=${l}>${i > 0 && ' › '}<span style=${{ fontWeight: step === i + 1 ? 700 : 400 }}>${i + 1} ${l}</span></span>`)}`;
  const back = html`<${Button} variant="outline" disabled=${busy} onClick=${() => { setErr(null); setStep(step - 1); }}>Πίσω<//>`;
  const foot = step === 1 ? html`<${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} onClick=${() => setStep(2)}>Συνέχεια<//>`
    : step < 4 ? html`${back}<${Button} onClick=${() => setStep(step + 1)}>Συνέχεια<//>`
    : html`<${Why} text=${!ack && !busy && 'Τσέκαρε πρώτα το κουτάκι πιο πάνω'}/>${back}<${Button} variant="destructive" disabled=${!ack || busy} why=${!ack ? 'Τσέκαρε πρώτα το κουτάκι πιο πάνω' : undefined} onClick=${start}>${busy ? 'Γίνεται…' : 'Ξεκίνα τη ' + essoName(e)}<//>`;
  return html`<${Dialog} title="Νέα ΕΣΣΟ" description=${desc} size="lg" onClose=${busy ? () => {} : onClose} closeOnOverlay=${false} footer=${foot}>
    ${step === 1 && html`
      <div className="field"><span className="field__label">Ποια ΕΣΣΟ ξεκινά;</span><${EssoFields} v=${e} onChange=${setE} id="ne-y"/>
        <span className="field__help">Τωρινή: ${cur ? essoName(cur) : 'δεν έχει οριστεί'}. Προτείνεται η επόμενη.</span></div>
      <${UnitKindField} value=${u.unitKind} onChange=${(k: UnitKind) => setU({ ...u, unitKind: k, ...unitSettingsFor(u, k) })}/>
      <div className="field"><span className="field__label">Κεφαλίδα εντύπων και μονάδα στον τίτλο της ${reportOf(u)}</span>
        <div className="field-row">${[0, 1, 2].map(i => html`<input key=${i} className="ui-input" aria-label=${'Κεφαλίδα, γραμμή ' + (i + 1)} style=${{ flex: 1, minWidth: '140px' }} value=${u.unit[i]} onChange=${(ev: any) => { const x = [...u.unit] as [string, string, string]; x[i] = ev.target.value; setU({ ...u, unit: x }); }}/>`)}
          <input className="ui-input" aria-label="Μονάδα στον τίτλο" style=${{ flex: 1, minWidth: '120px' }} value=${u.unitName} onChange=${(ev: any) => setU({ ...u, unitName: ev.target.value })}/></div>
        <span className="field__help">«ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ ${u.unitName} ΤΗΣ …». Ισχύουν για όλα τα Excel της νέας ΕΣΣΟ· αλλάζουν και μετά από Ρυθμίσεις › Μονάδα και έντυπα.</span></div>
      ${same && html`<${Alert} tone="warn"><span>Είναι η ίδια με την τωρινή. Αν θες μόνο να διορθώσεις το όνομα, κλείσε και πάτα «Διόρθωση».</span><//>`}
      <${Alert} tone="warn"><span><b>Η εφαρμογή θα ξεκινήσει χωρίς στρατιώτες.</b> Φεύγουν οι ${info.people} στρατιώτες της τωρινής ΕΣΣΟ με τις καταστάσεις, τις υπηρεσίες, τις αιτήσεις, την ${HK()} και το ιστορικό τους. Όλα κρατιούνται πρώτα στο αρχείο (επόμενο βήμα) και ξαναφορτώνονται από την «Επαναφορά ΕΣΣΟ».</span><//>
      <p className="note">Μένουν: κεφαλίδα και μονάδα, υπηρεσίες και κωδικοί, κανόνες, λίστες, Σ.Ι., αργίες, στελέχη, templates εντύπων. Το έντυπο υπηρεσιών ξεκινά από τη ΦΡΟΥΡΑ ΣΒΕΝ.</p>`}
    ${step === 2 && html`
      <div className="field"><span className="field__label">Φάκελος αρχείου ΕΣΣΟ</span>
        <div className="toolbar"><span className="plan__fn" title=${root}>${root}</span><${Button} size="sm" variant="outline" onClick=${() => choose(root, setRoot)}>Άλλαξε…<//></div>
        <span className="field__help">Εκεί φτιάχνεται ο φάκελος «${cur ? essoName(cur) : 'ΕΣΣΟ'} (έως ${dmy(today)})». Για σιγουριά διάλεξε USB ή άλλο δίσκο· αντίγραφο της βάσης κρατιέται και στα αντίγραφα ασφαλείας.</span></div>
      <div className="field"><span className="field__label">Τι μπαίνει στο αρχείο</span>
        <ul className="hist"><li>Η βάση της εφαρμογής (στρατιώτες, καταστάσεις, υπηρεσίες, ${HK()}, ιστορικό)</li>
          ${info.files.map((f: P) => html`<li key=${f.label + f.file}>${f.label}: <span className="plan__fn" title=${f.file}>${f.file}</span>${!f.exists && html` <${Badge} tone="bad">δεν βρέθηκε<//>`}</li>`)}
          ${!info.files.length && html`<li className="muted">Κανένα Excel δεν είναι συνδεδεμένο.</li>`}</ul>
        <span className="field__help">Τα έντυπα που βγήκαν (ΦΡΟΥΡΑ, ${HK()}, εξοδούχοι) δεν αντιγράφονται· μένουν εκεί που είναι: ${info.outDirs.join(' · ')}.</span></div>`}
    ${step === 3 && html`
      <div className="field"><span className="field__label">Φάκελος για τα Excel της νέας ΕΣΣΟ</span>
        <div className="toolbar"><span className="plan__fn" title=${target}>${target}</span><${Button} size="sm" variant="outline" onClick=${() => choose(dir || info.newRoot, setDir)}>Άλλαξε…<//>${dir && html`<${Button} size="sm" variant="ghost" onClick=${() => setDir(null)}>Προεπιλογή<//>`}</div>
        <span className="field__help">Γίνεται ο φάκελος των αρχείων: εκεί πηγαίνουν και τα έντυπα που βγάζεις.</span></div>
      <div className="field"><span className="field__label">Δυναμολόγιο</span>
        <${Segmented} value=${ros ? 'file' : 'new'} onChange=${(v: string) => { if (v === 'new') setRos(null); else pickRoster(); }} items=${[{ value: 'new', label: 'Νέο, χωρίς στρατιώτες' }, { value: 'file', label: 'Έχω το Excel της νέας ΕΣΣΟ…' }]}/>
        ${ros ? html`<span className="field__help"><b>${ros.file}</b>: ${ros.active} σε δύναμη από ${ros.total}${ros.essos ? ' · ΕΣΣΟ ' + ros.essos : ''}. Αντιγράφεται στον φάκελο της νέας, οι στρατιώτες μπαίνουν στην εφαρμογή και τα φύλλα που λείπουν (ΤΙΜΩΡΗΜΕΝΟΙ, ΑΔΕΙΕΣ, ΠΟΣΤΑ…) προστίθενται εκεί. <${Button} variant="link" onClick=${pickRoster}>Άλλο αρχείο<//></span>`
          : html`<span className="field__help">Φτιάχνεται κενό ΔΥΝΑΜΟΛΟΓΙΟ ${essoName(e)} με όλα τα φύλλα του. Τους στρατιώτες τους γράφεις μετά σε πίνακα, τον έναν κάτω από τον άλλον (Γρήγορη εισαγωγή), ή με εισαγωγή.</span>`}
        ${!ros && html`<label className="field__label" htmlFor="ne-name" style=${{ marginTop: '8px' }}>Όνομα αρχείου (προαιρετικό)</label>
          <input id="ne-name" className="ui-input" maxLength=${120} placeholder=${newStem({ ...state.settings, essos: e, unitName: u.unitName }, 'people', today)} value=${rosName} onChange=${(ev: any) => setRosName(ev.target.value)}/>
          <span className="field__help">Κενό = το προκαθορισμένο όνομα (στο πεδίο).</span>`}
        ${ros?.warnings.map(w => html`<${Alert} key=${w} tone="warn"><span>${w}</span><//>`)}
        ${rosEsso && (rosEsso.s !== e.s || rosEsso.y !== e.y) && html`<${Alert} tone="warn"><span>Το αρχείο γράφει ${essoName(rosEsso)}, ενώ διάλεξες ${essoName(e)}. <${Button} variant="link" onClick=${() => setE(rosEsso)}>Κράτα ${essoName(rosEsso)}<//></span><//>`}</div>
      <p className="note">Φτιάχνεται επίσης ο ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ${essoName(e)} με το φύλλο του μήνα. Όλα συνδέονται μόνα τους στα «Αρχεία Excel».</p>`}
    ${step === 4 && html`
      <ul className="hist">
        <li>Ξεκινά η <b>${essoName(e)}</b>${cur ? ' (μετά την ' + essoName(cur) + ')' : ''}.</li>
        <li>Μονάδα: <b>${UNIT_KINDS.find(k => k.id === u.unitKind)!.label}</b>, αναφορά <b>${reportOf(u)}</b> της ${u.unitName}.</li>
        <li>Αρχείο της τωρινής στο <span className="plan__fn">${root}</span></li>
        <li>Νέα Excel στο <span className="plan__fn">${target}</span>: ${ros ? ros.file + ' (' + ros.active + ' στρατιώτες)' : 'κενό Δυναμολόγιο'} και έλεγχος υπηρεσιών</li></ul>
      <label className="rule"><input type="checkbox" className="ui-check" checked=${ack} onChange=${(ev: any) => setAck(ev.target.checked)}/><span><b>Κατάλαβα: η εφαρμογή ξεκινά χωρίς τους ${info.people} στρατιώτες της τωρινής ΕΣΣΟ</b><small>Δεν αναιρείται με το «Αναίρεση»· γυρνά πίσω μόνο με την «Επαναφορά ΕΣΣΟ».</small></span></label>`}
    ${err && html`<${Alert} tone="bad"><span>${err}</span><//>`}
  <//>`;
}

function EssoDone({ r, onClose }: P) {
  const { state } = useStore(); const nav = useNav(); const name = state.settings.essos ? essoName(state.settings.essos) : 'νέα ΕΣΣΟ';
  const n = state.people.filter(p => p.active).length;
  return html`<${Dialog} title=${'Ξεκίνησε η ' + name} onClose=${onClose}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Κλείσιμο<//><${Button} onClick=${() => { onClose(); if (n) nav.go('people'); else nav.go('people', { quickAdd: true }); }}>${n ? 'Στους Στρατιώτες (' + n + ')' : 'Γράψε τους στρατιώτες'}<//>`}>
    <dl className="kv"><dt>Αρχείο</dt><dd><span className="plan__fn">${r.archive}</span> <${Button} variant="link" onClick=${() => window.api.essoOpen(r.archive)}>Άνοιξε<//></dd>
      <dt>Φάκελος</dt><dd><span className="plan__fn">${r.dir}</span> <${Button} variant="link" onClick=${() => window.api.essoOpen(r.dir)}>Άνοιξε<//></dd>
      <dt>Excel</dt><dd>${r.files.length ? r.files.map((f: string) => html`<div key=${f}><${Button} variant="link" onClick=${() => window.api.openPath(f)}>${f.split(/[\\/]/).pop()}<//></div>`) : 'κανένα'}</dd></dl>
    ${r.warnings.map((w: string) => html`<${Alert} key=${w} tone="warn"><span>${w}</span><//>`)}
    ${r.warnings.length > 0 && html`<p className="note">Ό,τι δεν φτιάχτηκε το φτιάχνεις από <${GoLink} view="templates" params=${{ tab: 'files' }}>Ρυθμίσεις › Αρχεία Excel<//> › «Νέο αρχείο…».</p>`}
  <//>`;
}

function RestoreDialog({ a, onClose }: P) {
  const { state } = useStore(); const toast = useToast(); const [busy, setBusy] = useState(false);
  const cur = currentEsso(state);
  const go = async () => { setBusy(true); const r = await window.api.essoRestore(a.dir); setBusy(false); if (!r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error }); };
  return html`<${Dialog} role="alertdialog" title=${'Επαναφορά: ' + a.name} description=${atTxt(a.at) + ' · ' + a.people + ' σε δύναμη'} onClose=${busy ? () => {} : onClose}
    footer=${html`<${Button} variant="outline" data-autofocus="" disabled=${busy} onClick=${onClose}>Άκυρο<//><${Button} variant="destructive" disabled=${busy} onClick=${go}>${busy ? 'Γίνεται…' : 'Επαναφορά και επανεκκίνηση'}<//>`}>
    <p style=${{ marginTop: 0 }}>Η εφαρμογή θα γυρίσει όπως ήταν στην ${a.name}: στρατιώτες, καταστάσεις, υπηρεσίες, ${HK()}, ιστορικό και ρυθμίσεις. Τα Excel της ανοίγουν από εκεί που ήταν, ή από τα αντίγραφα του φακέλου αν δεν υπάρχουν πια.</p>
    <p>Πρώτα ${cur ? 'η ' + essoName(cur) : 'η τωρινή ΕΣΣΟ'} μπαίνει κι αυτή στο αρχείο, για να γυρίσεις σε αυτήν με τον ίδιο τρόπο. Η εφαρμογή δεν γράφει μόνη της στα Excel μέχρι να πατήσεις «Ανανέωση από Excel» ή «Ενημέρωση Excel».</p>
  <//>`;
}
