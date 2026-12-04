// Σήμερα, ιατρικά/ποινές, δύναμη, ΗΚΑΙ, ιστορικό, templates/εισαγωγή/ρυθμίσεις, αναζήτηση (Ctrl+K)
import { FillText } from '../warnList';
import { RkName, rkFull, rkOn, rkShort } from '../rankName';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { html, cx, Alert, Caps, Badge, Button, Why, Card, Dialog, Icon, PageHeader, Segmented, Strip, Tabs, useEscape, useMedia, useToast } from '../ui';
import { Combo, Select } from '../select';
import { useNav, useStore, searchPeople } from '../store';
import { isShown, pickTab, shownTabs } from '../shown';
import { requestLeave, usePending } from '../pending';
import { useNowMin } from '../clock';
import { LeaveEndDialog, StatusFixDialog } from './people';
import { hasTimes, normTime, timeNames } from '../../shared/hours';
import { DayFormsDialog } from './dayForms';
import { HdTab } from './hd';
import { ActiveFilter, ChangePlanList, DateBar, DateField, DateRangeField, ExportButton, OverlapPick, PersonPicker, PreField, StatusBadge, TemplateNote, TimeField, useUsbCopy } from '../common';
import { USB_DAYS, cadreDutyGaps, maintDueRows, newsSince, usbAge, usbDue } from '../../shared/reminders';
import { noteDue, noteGroups, noteHead, noteSearch, noteWho } from '../../shared/notes';
import { frouraEmpty } from '../sheets';
import { RealPreview } from '../realPreview';
import { useHeadPick } from '../headPick';
import { HK_SECTIONS, kolColName, dutyStartOf, hkLvOn, hkOn, hkToggle, type HkaiManual, type HkaiSettings, type HkSection, type HkVehicle, TYPES, TYPE_KEYS, RECORD_CATS, coversDay, effects, fullName, shortName, unitOf, isWaiting, type LeaveAsk, type Person, type PersonRequest, type Status, platoonsOf, platoonShort, roomTxt } from '../../shared/domain';
import { ReturnsList } from './guard';
import { HK_MANUAL, approvalPlan, planNeedsOk, awayNow, activePeople, hkaiCounts, kolView, isRecordExpiredOn, personMap, statusesAt, statusesOn, strengthOf, strengthAt, awayText, SVC_AWAY_LBL, type StatusPlan } from '../../shared/rules';
import { isAbsence } from '../../shared/overlap';
import { addDays, daysBetween, dayWord, dayNameIn, dm, dmy, dow, nowHM, parseD, DOW_GEN } from '../../shared/dates';
import { outCountOn } from '../../shared/weaponView';
import { returnOf } from '../../shared/returns';
import { withAutoOuts } from '../../shared/autoOut';
import { strengthView, type SvCat, type SvGroup } from '../../shared/strengthView';
import { collator, norm, normGreek, upper } from '../../shared/text';
import { hkWho, overMax, punBySuggestions, punDays, punLbl, punText, skippedDays } from '../../shared/punish';
import { byName, destNote, movesOn, outReason, personLine, reqWhat } from '../../shared/hkaiText';
import { reqText } from '../../shared/commands';
import { recentPeople } from '../prefs';
import { GUIDE_TITLES } from '../guideTopic';
import { SourcesAlert } from './srcStatus';
import { appTitle } from '../../shared/brand';
import { LeavesTab } from './leaves';
import { absKeysOf, hkColLabel, kolKeysOf, live, medNote, medRecord, notesOf, hasNoteKinds, cadreCountRows, hkRowList, isAway, listOf, noDutyOf, rankTxt, statusLbl } from '../../shared/ranks';
import { UNIT, hkRowLabel, HK } from '../../shared/unit';
import { HkHeadCard, HkRowsButton } from './hkrows';
import { dutyOfficers, orderedCadre } from '../../shared/cadre';
type P = any;

import { isUnit } from '../../shared/mode';
import { TodayMoves } from './moves';
export function TodayScreen() {
  const { state, today, tomorrow, boot, audit } = useStore(); const nav = useNav(); const usb = useUsbCopy();
  const [forms, setForms] = useState(false);
  const sh = (v: string, t?: string) => isShown(state.settings, v, t);   // κρυφές οθόνες: οι κάρτες και οι εργασίες τους δεν φαίνονται
  const due = usbDue(boot.lastUsb, today);
  const news = newsSince(audit, boot.seenUntil, boot.sessionStart);
  const pm = personMap(state.people);
  const now = useNowMin();
  // αυτόματοι εξοδούχοι (autoOut.ts): μετρούν απόντες από την αρχή εξόδου, όπως ένας αποθηκευμένος εξοδούχος
  const view = useMemo(() => withAutoOuts(state, today), [state, today]);
  const c = useMemo(() => strengthOf(view, today, strengthAt(state.rules, today, today, now)), [view, today, now]);
  // Απόντες σήμερα με τον λόγο και ως πότε· η λίστα τελειώνει στους 12, οι υπόλοιποι στη Δύναμη
  const away = useMemo(() => {
    const out: { p: Person; s: Status }[] = [];
    // όπως η ΗΚΑΙ (ως τις 08:00 παρών), και μετά όποιος γύρισε ως τώρα (Michael, 20/10)
    // και ο εξοδούχος/ΔΝ με την ώρα (παρών ως την αρχή εξόδου, απών ως την επιστροφή του), όπως η Δύναμη
    const at = strengthAt(state.rules, today, today, now); activePeople(state).forEach(p => { const x = statusesAt(view, p.id, today, at).find(q => isAway(q, state.settings.lists)); if (x) out.push({ p, s: x }); });
    return out.sort((a, b) => TYPE_KEYS.indexOf(a.s.type) - TYPE_KEYS.indexOf(b.s.type) || a.s.to.localeCompare(b.s.to) || shortName(a.p).localeCompare(shortName(b.p), 'el'));
  }, [state, view, today, now]);
  // και όσοι είναι σε υπηρεσία εκτός στρατοπέδου (φυλάκιο): απόντες όπως στην ΗΚΑΙ, ώστε η λίστα να συμφωνεί με το «Απόντες» πάνω
  const nAway = away.length + c.awaySvc.length;
  // έξοδος/ΔΝ: ως πότε λείπει («ως 22:00», «ως Δευ 06:00»), αλλιώς «σήμερα» όταν δεν ξέρουμε πότε γυρνά
  const outUntil = (s: Status) => { const r = returnOf(state, s.pid, s.from); return !r || r.pending || r.open ? 'σήμερα' : 'ως ' + (r.day === today ? '' : dow(r.day) + ' ') + r.time; };
  const empty = frouraEmpty(state, tomorrow);
  // συντήρηση οχημάτων, οπλισμού και υλικού που έληξε ή λήγει (όπως το φίλτρο του Μητρώου) και υπηρεσίες στελεχών χωρίς κανέναν αύριο
  const maint = useMemo(() => maintDueRows(state, today), [state.people, state.cadreList, state.assets, state.settings, today]);
  const cgaps = useMemo(() => cadreDutyGaps(state, tomorrow), [state.settings, state.cadreDuties, tomorrow]);
  // κωλυόμενοι που δήλωσες σήμερα (υπηρεσία εκτός δικών μας), στην ίδια στιγμή με τους παρόντες
  const kol = useMemo(() => kolView(state, today, strengthAt(state.rules, today, today, now)), [state, today, now]);
  // Όπλα εκτός τώρα: όσους μετράει και η κεφαλίδα του Οπλισμού (κινήσεις και ένοπλες υπηρεσίες)
  const wOut = useMemo(() => outCountOn(state, today, nowHM()), [state.people, state.settings, state.rules, state.guards, state.dutyLog, state.weaponLog, state.dutyFix, today, now]);   // eslint-disable-line react-hooks/exhaustive-deps
  // μία σάρωση όλων των καταστάσεων, μόνο όταν αλλάξουν (όχι σε κάθε απόδοση του «Σήμερα»)
  const { ending, endTom, expired, nRec } = useMemo(() => {
    const o = { ending: [] as Status[], endTom: [] as Status[], expired: [] as Status[], nRec: 0 };
    for (const s of live(state)) {
      const cat = TYPES[s.type].cat; const rec = RECORD_CATS.includes(cat); const known = pm.has(s.pid);
      if (s.from <= today && s.to >= today && rec) o.nRec++;
      if (!known) continue;
      // μόνο ιατρικά και ποινές: οι άδειες φαίνονται στο «Ποιοι γυρίζουν» (όχι ο ίδιος τρεις φορές)
      if (s.to === today && rec) o.ending.push(s);
      if (s.to === tomorrow && (rec || s.type === 'PUN')) o.endTom.push(s);
      if (isRecordExpiredOn(s, today)) o.expired.push(s);
    }
    return o;
  }, [state.statuses, state.settings.lists, state.people, today, tomorrow]);   // eslint-disable-line react-hooks/exhaustive-deps
  const endTxt = (s: Status) => {
    const t = TYPES[s.type]; if (t.cat === 'abs') return awayNow(s, today, now) ? 'Αναμένεται επιστροφή' + (s.toTime ? ' στις ' + s.toTime : '') : 'Γύρισε στις ' + s.toTime;
    // άλλο ιατρικό που συνεχίζει αύριο: λέει τι μένει, όχι ότι ξαναμπαίνει
    const rest = statusesOn(live(state), s.pid, tomorrow).filter(x => x.id !== s.id && TYPES[x.type].cat !== 'out');
    const lbl = (x: Status) => statusLbl(x, state.settings.lists) + (x.open ? ' χωρίς λήξη' : ' έως ' + dm(x.to));
    const nd = rest.find(x => noDutyOf(x, state.settings.lists)), na = rest.find(x => TYPES[x.type].noArmed);
    if (noDutyOf(s, state.settings.lists)) return nd ? 'Μένει ' + lbl(nd) : na ? 'Από αύριο ξαναμπαίνει σε υπηρεσίες, όχι σε ένοπλες (' + lbl(na) + ')' : 'Από αύριο ξαναμπαίνει σε υπηρεσίες';
    if (t.noArmed) return nd || na ? 'Μένει ' + lbl((nd || na)!) : 'Από αύριο ξαναμπαίνει και σε ένοπλες θέσεις';
    return 'Από αύριο μπορεί να βγει έξοδο';
  };
  const what = (s: Status) => (s.type === 'PUN' ? 'ποινή (' + punLbl(s.kind) + ')' : statusLbl(s, state.settings.lists));
  if (!c.total) return html`<div className="onboard"><${Card} title=${'Καλώς ήρθες στο ' + appTitle(state.settings)}>
    <p style=${{ marginTop: 0 }}>Για να ξεκινήσεις χρειάζεται το προσωπικό ${UNIT().nom === 'Λόχος' ? 'του Λόχου' : 'της Ίλης'}. Πάρ' το από το Δυναμολόγιο (το αρχείο .xlsm με το φύλλο «ΣΥΝΟΛΙΚΟ»).</p>
    <ol><li>Πάτα <b>Εισαγωγή Δυναμολογίου</b> και διάλεξε το αρχείο.</li><li>Δες τι βρέθηκε και πάτα <b>Εισαγωγή</b>.</li><li>Στις <b>Ρυθμίσεις</b> βάλε τα στελέχη ανά βαθμό για την ${HK()}.</li></ol>
    <${Button} onClick=${() => nav.go('templates', { tab: 'import' })}>Εισαγωγή Δυναμολογίου<//>
  <//></div>`;
  // Τι πρέπει να γίνει σήμερα (με αριθμό) και τι απλώς λήγει
  const tasks: { key: string; title: string; sub: string; urgent?: boolean; btn: string; fn: () => void }[] = [];
  if (empty > 0 && sh('guard')) tasks.push({ key: 'empty', title: 'Υπηρεσίες αύριο, ' + dow(tomorrow) + ' ' + dm(tomorrow), sub: empty + (empty === 1 ? ' κενή θέση' : ' κενές θέσεις') + ' · πριν τις ' + dutyStartOf(state.settings), urgent: true, btn: 'Συμπλήρωσε', fn: () => nav.go('guard', { guardDate: tomorrow }) });
  const waiting = reqWaiting(state.requests).filter(r => pm.has(r.pid));
  if (waiting.length && sh('hkai', 'req')) tasks.push({ key: 'req', title: waiting.length === 1 ? 'Αίτηση περιμένει απάντηση' : waiting.length + ' αιτήσεις περιμένουν απάντηση', sub: waiting.map(r => shortName(pm.get(r.pid)!)).join(', ') + ' · πάτα «Εγκρίθηκε» ή «Απορρίφθηκε» όταν υπογράψει ο Διοικητής', btn: 'Άνοιξε', fn: () => nav.go('hkai', { hkTab: 'req' }) });
  // σημειώσεις με υπενθύμιση που έφτασε (Michael, 24/10): πρώτες οι πιο παλιές
  const remNotes = noteGroups((state.notes || []).filter(n => noteDue(n, today)), today).due;
  if (remNotes.length && sh('notes')) tasks.push({ key: 'notes', title: remNotes.length === 1 ? 'Σημείωση με υπενθύμιση' : remNotes.length + ' σημειώσεις με υπενθύμιση',
    sub: remNotes.slice(0, 2).map(n => { const w = noteWho(state, n); return (w.kind === 'gen' ? '' : w.label + ': ') + '«' + noteHead(n.text, 46) + '»' + (n.rem! < today ? ' (εκπρόθεσμη)' : ''); }).join(' · ') + (remNotes.length > 2 ? ' · και ' + (remNotes.length - 2) + ' ακόμα' : ''),
    urgent: remNotes.some(n => n.rem! < today), btn: 'Δες τις', fn: () => nav.go('notes', { nfilter: 'rem' }) });
  if (due) tasks.push({ key: 'usb', title: 'Αντίγραφο σε USB', sub: (boot.lastUsb ? 'Πέρασαν ' + usbAge(boot.lastUsb, today) + ' μέρες από το τελευταίο' : 'Δεν έχει παρθεί ποτέ') + '. Αν χαλάσει ο δίσκος του PC, χάνονται όλα (κάθε ' + USB_DAYS + ' μέρες).', btn: 'Αντίγραφο σε USB', fn: usb });
  // συντήρηση: οχήματα (οθόνη Οχήματα) και οπλισμός/υλικό (Οπλισμός › Μητρώο)· οι καθυστερημένες πρώτες
  const maintTask = (key: string, vehicle: boolean) => {
    if (vehicle ? !sh('vehicles') : !(sh('weapons', 'mitroo') || sh('weapons', 'yliko'))) return;
    const l = maint.filter(m => (m.row.cat?.kind === 'vehicle') === vehicle).sort((a, b) => Number(b.overdue) - Number(a.overdue)); if (!l.length) return;
    const od = l.filter(m => m.overdue).length; const nm = (m: { row: { a: { type: string; no: string } } }) => (m.row.a.type + ' ' + m.row.a.no).trim() || '(χωρίς αριθμό)';
    tasks.push({ key, title: (vehicle ? 'Συντήρηση οχημάτων' : 'Συντήρηση οπλισμού και υλικού'), urgent: od > 0,
      sub: (od ? od + (od === 1 ? ' καθυστερημένη' : ' καθυστερημένες') + ' · ' : '') + l.length + (l.length === 1 ? ' είδος' : ' είδη') + ' με συντήρηση: ' + l.slice(0, 3).map(nm).join(', ') + (l.length > 3 ? ' κ.ά.' : ''),
      btn: 'Άνοιξε', fn: () => (vehicle ? nav.go('vehicles') : nav.go('weapons', { wtab: sh('weapons', 'mitroo') ? 'mitroo' : 'yliko' })) });
  };
  maintTask('maintV', true); maintTask('maintA', false);
  if (cgaps.length && sh('cadre', 'duty')) tasks.push({ key: 'cduty', title: 'Υπηρεσίες στελεχών αύριο, ' + dow(tomorrow) + ' ' + dm(tomorrow), sub: 'Χωρίς κανέναν: ' + cgaps.slice(0, 4).map(v => v.name).join(', ') + (cgaps.length > 4 ? ' κ.ά.' : ''), btn: 'Συμπλήρωσε', fn: () => nav.go('cadre', { cview: 'duty', cmonth: tomorrow.slice(0, 7), cdm: 'svc' }) });
  const ends = [
    ...expired.map(s => ({ s, when: 'έληξε χθες, αφαιρέθηκε αυτόματα', tip: 'Από σήμερα δεν ισχύει· γράφτηκε στο Ιστορικό' })),
    ...ending.map(s => ({ s, when: 'λήγει σήμερα', tip: endTxt(s) })),
    ...endTom.map(s => ({ s, when: 'λήγει αύριο', tip: '' }))
  ];
  const kpi = (l: string, n: number, fn: () => void, tone?: string, tip?: string, view?: string) => view && !sh(view)
    ? html`<div className=${'kpi' + (tone ? ' kpi--' + tone : '')} data-tip=${tip}><span className="kpi__l">${l}</span><span className="kpi__n">${n}</span></div>`   // η οθόνη είναι κρυφή: ο αριθμός μένει, χωρίς κλικ
    : html`<button type="button" className=${'kpi' + (tone ? ' kpi--' + tone : '')} data-tip=${tip} onClick=${fn}><span className="kpi__l">${l}</span><span className="kpi__n">${n}</span></button>`;
  return html`<div>
    <${PageHeader} title="Σήμερα" sub=${'Ημερήσια κατάσταση ' + DOW_GEN[parseD(today).getDay()] + ' ' + dmy(today) + '. ' + (tasks.length ? tasks.length + (tasks.length === 1 ? ' πράγμα θέλει εσένα' : ' πράγματα θέλουν εσένα') + (empty > 0 ? '. Το πρώτο πριν τις ' + dutyStartOf(state.settings) + '.' : '.') : 'Τίποτα δεν περιμένει από σένα αυτή τη στιγμή.')}>
      <div className="page-head__acts"><${Button} variant="outline" onClick=${() => setForms(true)} data-tip=${'Αυριανή ΦΡΟΥΡΑ, σημερινή ' + HK() + ' και Εξοδούχοι: ένας έλεγχος για όλα, μετά «Βγάλε όλα» ή «Τύπωσε όλα»'}>${Icon.print}Έντυπα ημέρας<//><${Button} variant="outline" onClick=${() => nav.go('outs', { outDate: today })}>Εξοδούχοι σήμερα<//><${Button} variant="outline" onClick=${() => nav.go('hkai', { hkaiDate: today })} data-tip="Βγαίνει μόνη της από τις υπηρεσίες και τις καταστάσεις">${HK()} σήμερα<//><${Button} onClick=${() => nav.declare({})} data-tip="Ιατρικό, άδεια, έξοδος, ΔΝ ή ποινή, για έναν ή πολλούς">+ Δήλωσε κατάσταση<//></div><//>
    ${boot.dataFallback && html`<${Alert} tone="warn"><span><b>Τα δεδομένα είναι στο προφίλ του χρήστη</b> (${boot.dataDir}), όχι δίπλα στο GrafeioIlis.exe. Αν μεταφέρεις την εφαρμογή σε άλλο PC, πάρε μαζί και αυτόν τον φάκελο, ή κάνε «Αντίγραφο σε USB».</span><//>`}
    <${SourcesAlert}/>
    <div className="kpis">
      ${kpi('Στρατιώτες', c.total, () => nav.go('people', { filter: 'all' }), undefined, 'Στρατιώτες σε δύναμη. Η ' + HK() + ' μετρά και τα στελέχη, με τις 08:00')}
      ${kpi('Παρόντες', c.present - kol.minus.length, () => nav.go('strength', { strengthDate: today, svCat: 'present' }), undefined, 'Χωρίς τους απόντες και τους κωλυόμενους που αφαιρούνται (' + kol.minus.length + '), όπως η Δύναμη', 'strength')}
      ${kpi('Απόντες', c.absent, () => nav.go('strength', { strengthDate: today, svCat: 'away' }), undefined, (awayText(c) || 'Κανείς') + '. Κάθε άτομο μία φορά. Ιατρικά σε ισχύ: ' + nRec, 'strength')}
      ${kpi('Εξοδούχοι', c.counts.OUT + c.counts.DN, () => nav.go('outs', { outDate: today }), undefined, c.counts.OUT + ' έξοδος · ' + c.counts.DN + ' ΔΝ', 'outs')}
      ${wOut > 0 && sh('weapons', 'moves') && kpi('Όπλα εκτός', wOut, () => nav.go('weapons', { wtab: 'moves', wmoves: 'open' }), 'warn', 'Όπλα εκτός οπλοβαστού τώρα, κινήσεις και ένοπλες υπηρεσίες: οι ίδιοι που μετράει ο Οπλισμός. Πάτα για να δεις ποιοι και γιατί')}
      ${kpi('Κενές αύριο', empty, () => nav.go('guard', { guardDate: tomorrow }), empty ? 'bad' : 'ok', undefined, 'guard')}
    </div>
    <div className="cols">
      <${Card} flush=${true} title="Πρέπει σήμερα" actions=${html`<span className="card__meta">${tasks.length ? tasks.length + ' ανοιχτά' : 'όλα εντάξει'}</span>`}>
        ${tasks.length ? html`<ol className="tasks">${tasks.map((t, i) => html`<li key=${t.key}><span className="tasks__n">${i + 1}</span><div><b>${t.title}</b><small className=${t.urgent ? 'txt-bad' : undefined}>${t.sub}</small></div><${Button} variant=${i === 0 ? 'default' : 'outline'} onClick=${t.fn}>${t.btn}<//></li>`)}</ol>` : html`<div className="empty">Όλα εντάξει. Τίποτα δεν περιμένει από σένα αυτή τη στιγμή.</div>`}
      <//>
      <${Card} flush=${true} title=${'Απόντες σήμερα · ' + nAway} actions=${sh('strength') && html`<${Button} size="sm" variant="ghost" onClick=${() => nav.go('strength', { strengthDate: today, svCat: 'away' })}>Δύναμη<//>`}>
        ${nAway ? html`<ul className="rows">${away.slice(0, 12).map(({ p, s }) => html`<li key=${s.id}><button type="button" className="linkish" onClick=${() => nav.openPerson(p.id)}><${RkName} p=${p}/></button><${Badge} tone=${TYPES[s.type].tone} className="tag" data-tip=${TYPES[s.type].long} data-tip-side="left">${statusLbl(s, state.settings.lists)} ${TYPES[s.type].cat === 'out' ? outUntil(s) : s.open ? 'χωρίς λήξη' : 'έως ' + dm(s.to) + (s.toTime ? ' ' + s.toTime : '')}<//></li>`)}${c.awaySvc.slice(0, Math.max(0, 12 - away.length)).map(p => html`<li key=${'svc' + p.id}><button type="button" className="linkish" onClick=${() => nav.openPerson(p.id)}><${RkName} p=${p}/></button><${Badge} tone="outline" className="tag" data-tip="Υπηρεσία εκτός στρατοπέδου (π.χ. φυλάκιο): μετρά απών, όπως στην ΗΚΑΙ" data-tip-side="left">${SVC_AWAY_LBL}<//></li>`)}</ul>
          ${nAway > 12 && html`<p className="note rows__more">Και άλλοι ${nAway - 12} στη Δύναμη.</p>`}` : html`<div className="empty">Κανείς δεν λείπει σήμερα.</div>`}
      <//>
    </div>
    <div className="cols cols--b">
      ${kol.man.length > 0 && html`<${Card} flush=${true} title=${'Κωλυόμενοι · ' + kol.man.length} actions=${sh('strength') && html`<${Button} size="sm" variant="ghost" onClick=${() => nav.go('strength', { strengthDate: today, svCat: kol.minus.length ? 'kol' : 'present' })} data-tip="Δύναμη, με τους κωλυόμενους και γιατί">Δύναμη<//>`}>
        <ul className="rows">${kol.man.map(({ p, st, col, minus }) => html`<li key=${st.id}><span style=${{ minWidth: 0 }}><button type="button" className="linkish" onClick=${() => nav.openPerson(p.id)}><${RkName} p=${p}/></button><small className="muted" style=${{ display: 'block' }}>${st.type === 'STEP' ? [TYPES.STEP.long, st.note].filter(Boolean).join(' · ') : st.type === 'LEAVE' ? [statusLbl(st, state.settings.lists), st.note].filter(Boolean).join(' · ') : st.note || 'Κωλυόμενος'}${st.noOut || st.type === 'LEAVE' ? ' · χωρίς έξοδο' : ''} · ${st.open ? 'χωρίς λήξη' : 'έως ' + dm(st.to) + (st.toTime ? ' ' + st.toTime : '')}</small></span><${Badge} tone=${minus ? 'warn' : 'outline'} className="tag" data-tip=${minus ? 'Αφαιρείται από τους παρόντες· ' + (col && col !== '-' ? 'στην ' + HK() + ': ' + kolColName(col) : 'δεν μετρά σε στήλη της ' + HK()) : 'Μένει στους παρόντες, δεν μπαίνει στην ' + HK()} data-tip-side="left">${minus ? (col && col !== '-' ? kolColName(col) : 'εκτός ' + HK()) : 'παρών'}<//></li>`)}</ul>
        <p className="note rows__more">${kol.minus.length} αφαιρούνται από τους παρόντες${kol.keep.length ? ', ' + kol.keep.length + ' μένουν παρόντες' : ''}.</p>
      <//>`}
      ${away.length > 0 && html`<${Card} flush=${true} title="Ποιοι γυρίζουν και πότε" actions=${sh('outs') && html`<${Button} size="sm" variant="ghost" onClick=${() => nav.go('outs', { outDate: today })}>Εξοδούχοι<//>`}><${ReturnsList} date=${today} limit=${12} at=${strengthAt(state.rules, today, today, now)}/><//>`}
      ${isUnit(state.settings) && html`<${TodayMoves}/>`}
      ${ends.length > 0 && html`<${Card} flush=${true} title="Λήγουν" actions=${sh('records') && html`<${Button} size="sm" variant="ghost" onClick=${() => nav.go('records', { recTab: expired.length ? 'expired' : 'med' })}>Ιατρικά<//>`}>
        <ul className="rows">${ends.map(({ s, when, tip }) => html`<li key=${s.id}><button type="button" className="linkish" onClick=${() => nav.openPerson(s.pid)}><${RkName} p=${pm.get(s.pid)!}/></button><span className="muted" data-tip=${tip || undefined} data-tip-side="left">${what(s)} · ${when}</span></li>`)}</ul>
      <//>`}
      ${news.length > 0 && html`<${Card} flush=${true} title="Από το προηγούμενο άνοιγμα" actions=${html`<${Button} size="sm" variant="ghost" onClick=${() => nav.go('history')}>Όλο το ιστορικό<//>`}>
        <ul className="log log--compact">${news.slice(0, 10).map(e => html`<li key=${e.id}><span className="log__time">${e.day === today ? '' : dow(e.day) + ' ' + dm(e.day) + ' '}<b>${e.at}</b></span><div><${FillText} text=${e.text} day=${e.day} compact=${true}/></div><span className="log__src">${SRC[e.source][0]}</span></li>`)}</ul>
        ${news.length > 10 && html`<p className="note" style=${{ margin: '8px 0 0' }}>Και άλλες ${news.length - 10} ενέργειες στο Ιστορικό.</p>`}
      <//>`}
    </div>
    ${forms && html`<${DayFormsDialog} onClose=${() => setForms(false)}/>`}
  </div>`;
}

// Ιατρικά: δικό τους μενού. Ποινές: καρτέλα μέσα στο μενού ΗΚΑΙ (Michael, 18/10). Ίδια λίστα, άλλο φίλτρο.
export function RecordsScreen() { return html`<${RecordList} mode="med"/>`; }
const MED_TABS = ['med', 'changes', 'expired', 'notes'], PUN_TABS = ['pun', 'expired', 'allpun'];
function RecordList({ mode }: { mode: 'med' | 'pun' }) {
  const { state, run, today, undoMark } = useStore(); const toast = useToast(); const nav = useNav();
  const pm = personMap(state.people); const now = useNowMin();
  const tabKey = mode === 'med' ? 'recTab' : 'punTab';
  const tab: string = (mode === 'med' ? MED_TABS : PUN_TABS).includes(nav.params[tabKey]) ? nav.params[tabKey] : mode;
  const [pq, setPq] = useState(''); const dpq = useDeferredValue(pq);
  const medF: string = nav.params.medF || '';
  const chDay: string = nav.params.recDate || today;   // καρτέλα «Μεταβολές ημέρας»: ιατρικά που ξεκινούν ή λήγουν αυτή τη μέρα
  const y = addDays(today, -1);
  // «Μόνο σημείωση» (Michael, 4/11): δεν μετρά στα Τώρα / Μεταβολές / Έληξαν, έχει τη δική της καρτέλα
  const nl = state.settings.lists; const hasNotes = hasNoteKinds(nl);
  const isMed = (s: Status) => medRecord(s, nl);   // όχι οι λόγοι κίνησης (Michael, 2/12)
  const list = useMemo(() => {
    // αναζήτηση σε όλες τις καρτέλες: όνομα, κωδικός, είδος ποινής, σημείωση, ποιος τιμώρησε, λόγος
    const qq = normGreek(dpq.trim());
    const ok = (s: Status) => pm.has(s.pid) && (!qq || normGreek(fullName(pm.get(s.pid)!) + ' ' + TYPES[s.type].label + ' ' + TYPES[s.type].long + ' ' + (s.kind || '') + ' ' + (s.note || '') + ' ' + (s.by || '') + ' ' + (s.reason || '')).includes(qq));
    if (tab === 'notes') return notesOf(state.statuses, nl).filter(s => pm.has(s.pid) && !s.pending && coversDay(s, today) && ok(s)).sort((a, b) => collator.compare(pm.get(a.pid)!.last, pm.get(b.pid)!.last) || collator.compare(pm.get(a.pid)!.first, pm.get(b.pid)!.first));
    if (tab === 'allpun') return state.statuses.filter(s => s.type === 'PUN' && ok(s)).sort((a, b) => b.from.localeCompare(a.from));
    if (tab === 'changes') return state.statuses.filter(s => isMed(s) && !s.pending && (s.from === chDay || (!s.open && s.to === chDay)) && ok(s)).sort((a, b) => Number(b.from === chDay) - Number(a.from === chDay) || a.to.localeCompare(b.to));
    if (tab === 'expired') return state.statuses.filter(s => (mode === 'med' ? isMed(s) : s.type === 'PUN') && !s.pending && !awayNow(s, today, now) && s.to >= addDays(today, -14) && ok(s)).sort((a, b) => b.to.localeCompare(a.to));
    return state.statuses.filter(s => awayNow(s, today, now) && (tab === 'med' ? isMed(s) && (!medF || statusLbl(s, state.settings.lists) === medF) : s.type === 'PUN') && ok(s)).sort((a, b) => a.to.localeCompare(b.to));
  }, [state.statuses, nl, tab, today, dpq, medF, mode, now, chDay]);
  // ΕΥ, ΕΑ, ΕΟ, ΣΤΕΠ… ως φίλτρα, με πόσοι έχουν τον καθένα (Michael, 17/10: τα ιατρικά εδώ, όχι στο Δυναμολόγιο)
  const medCnt = useMemo(() => { const m = new Map<string, number>(); state.statuses.forEach(s => { if (awayNow(s, today, now) && isMed(s) && pm.has(s.pid)) { const l = statusLbl(s, state.settings.lists); m.set(l, (m.get(l) || 0) + 1); } }); return [...m].sort((a, b) => b[1] - a[1]); }, [state.statuses, today, state.settings.lists, now]);
  const nMed = state.statuses.filter(s => awayNow(s, today, now) && isMed(s)).length;
  const nNote = hasNotes ? notesOf(state.statuses, nl).filter(s => pm.has(s.pid) && !s.pending && coversDay(s, today)).length : 0;
  const nPun = state.statuses.filter(s => s.to >= today && s.type === 'PUN' && pm.has(s.pid)).length;
  const left = (s: Status) => {
    if (s.to < today) { const d = daysBetween(s.to, today) - 1; return d === 1 ? 'έληξε χθες' : 'έληξε πριν από ' + d + ' ημ.'; }
    if (s.open) return 'χωρίς λήξη (κενό «έως» στο Excel)';
    const n = daysBetween(today, s.to) - 1; return s.from > today ? 'ξεκινά ' + dayNameIn(s.from, today) : n === 0 ? 'λήγει σήμερα' : n === 1 ? 'λήγει αύριο' : 'λήγει σε ' + n + ' ημ.'; };
  // στέρηση εξόδου: ποιες μέρες δεν μέτρησαν (υπηρεσία, βραδινή εκπαίδευση), για να φαίνεται γιατί μετακινήθηκε η λήξη
  const skipTxt = (s: Status) => { const k = skippedDays(state, s); return k.length ? ' · ' + punDays(s) + ' ημ. ποινή, δεν μετράνε: ' + k.map(x => dm(x.date) + ' ' + (x.why === 'duty' ? 'υπηρεσία' : 'βραδινή εκπαίδευση')).join(', ') : ''; };
  const [stop, setStop] = useState<Status | null>(null);
  const [end, setEnd] = useState<Status | null>(null);
  const [txt, setTxt] = useState<Status | null>(null);
  const [fix, setFix] = useState<Status | null>(null);
  const act = (fn: () => Promise<unknown>, text: string) => async () => { if (await fn()) toast({ text, actions: [undoMark()] }); };
  return html`<div>
    ${mode === 'med' ? html`<${PageHeader} title="Ιατρικά" sub="Όταν λήξει ένα ιατρικό, αφαιρείται μόνο του την επόμενη μέρα.">
      <${Button} onClick=${() => nav.declare({ cat: 'med', from: today, to: addDays(today, 2) })}>+ Ιατρικό<//><//>
    <div style=${{ marginBottom: '12px' }}><${Segmented} value=${tab} onChange=${(v: string) => nav.set({ recTab: v })} items=${[{ value: 'med', label: 'Τώρα (' + nMed + ')', tip: 'Όσα ισχύουν τώρα' }, { value: 'changes', label: 'Μεταβολές ημέρας', tip: 'Όσα ξεκινούν ή λήγουν τη μέρα που διαλέγεις' }, { value: 'expired', label: 'Έληξαν', tip: 'Όσα έληξαν τις τελευταίες 14 μέρες' }, ...(hasNotes ? [{ value: 'notes', label: 'Σημειώσεις (' + nNote + ')', tip: 'Ιατρικά «μόνο σημείωση»: φαίνονται μόνο εδώ και στην καρτέλα του στρατιώτη' }] : [])]}/>${tab === 'changes' && html`<span style=${{ marginLeft: '12px' }}><${DateBar} value=${chDay} onChange=${(d: string) => nav.set({ recDate: d })} days=${[y, today, addDays(today, 1)]}/></span>`}</div>`
    : html`<${PageHeader} title="Ποινές" sub="Ισχύουν αμέσως και γράφονται στην ${HK()} της μέρας που επιβλήθηκαν.">
      <${Button} onClick=${() => nav.declare({ cat: 'pun', from: today, to: addDays(today, 4) })}>+ Ποινή<//><//>
    <div style=${{ marginBottom: '12px' }}><${Segmented} value=${tab} onChange=${(v: string) => nav.set({ punTab: v })} items=${[{ value: 'pun', label: 'Τώρα (' + nPun + ')', tip: 'Όσες ισχύουν τώρα' }, { value: 'expired', label: 'Έληξαν', tip: 'Όσες έληξαν τις τελευταίες 14 μέρες' }, { value: 'allpun', label: 'Όλες', tip: 'Όλες οι ποινές, με αναζήτηση' }]}/></div>`}
    <div className="toolbar"><input type="search" className="ui-input" aria-label="Αναζήτηση" placeholder=${mode === 'med' ? 'Όνομα, κωδικός (π.χ. ΕΥ) ή σημείωση · Ctrl+F' : 'Όνομα, είδος ποινής, ποιος τιμώρησε ή λόγος · Ctrl+F'} value=${pq} onChange=${(e: any) => setPq(e.target.value)}/>${dpq.trim() && html`<span className="toolbar__count">${list.length} ${list.length === 1 ? 'βρέθηκε' : 'βρέθηκαν'}</span>`}</div>
    ${tab === 'med' && medCnt.length > 1 && html`<div className="filters"><${Strip} role="group" aria-label="Είδος ιατρικού">${[['', 'Όλα', nMed] as [string, string, number], ...medCnt.map(([l, n]) => [l, l, n] as [string, string, number])].map(([k, l, n]) => html`<button key=${k || 'all'} type="button" className="ui-chip" aria-pressed=${medF === k} onClick=${() => nav.set({ medF: medF === k ? '' : k })}>${l}<span className="cnt">${n}</span></button>`)}<//></div>`}
    <div className="ui-card">${list.length ? html`<ul className="rec">${list.map(s => { const t = TYPES[s.type]; const p = pm.get(s.pid)!; return html`<li key=${s.id}>
      <div><button type="button" className="linkish who" onClick=${() => nav.openPerson(s.pid)}><${RkName} p=${p} fn=${fullName}/></button> <${Badge} tone=${medNote(s, nl) ? 'note' : t.tone} data-tip=${t.long}>${statusLbl(s, state.settings.lists)}<//>
        <small>${dow(s.from)} ${dm(s.from)} – ${s.open ? '…' : dow(s.to) + ' ' + dm(s.to)} · ${tab === 'changes' ? [s.from === chDay && 'ξεκινά ' + (chDay === today ? 'σήμερα' : dm(chDay)), !s.open && s.to === chDay && (s.to < today ? 'έληξε ' : 'λήγει ') + (chDay === today ? 'σήμερα' : dm(chDay))].filter(Boolean).join(' και ') : tab === 'expired' ? (s.to === today ? timeNames(s.type).to + ' σήμερα ' + s.toTime : 'αφαιρέθηκε αυτόματα ' + (s.to === y ? 'σήμερα' : dm(addDays(s.to, 1)))) : tab === 'notes' ? (s.open ? 'χωρίς λήξη' : 'ως ' + dm(s.to)) : left(s)}${tab !== 'expired' && tab !== 'changes' && tab !== 'notes' && effects(t) ? ' · ' + effects(t) : ''}${s.note ? ' · ' + s.note : ''}${s.type === 'PUN' && (s.by || s.reason) ? ' · ' + [s.by && 'από ' + s.by, s.reason && 'διότι ' + s.reason].filter(Boolean).join(', ') : ''}${skipTxt(s)}</small></div>
      <${Button} size="sm" variant="ghost" onClick=${() => setFix(s)} data-tip="Μπήκε λάθος; Άλλαξε ημερομηνίες και στοιχεία ή διάγραψέ το" data-tip-side="left">Διόρθωση…<//>
      ${s.type === 'PUN' && html`<${Button} size="sm" variant="outline" onClick=${() => setTxt(s)} data-tip="Έτοιμο κείμενο για το Word, με «Αντιγραφή»" data-tip-side="left">Κείμενο<//>`}
      ${tab === 'expired' ? html`<${Badge} tone="ok">Αυτόματα<//>` : tab === 'allpun' || s.to < today ? html`<${Badge} tone=${s.to < today ? 'outline' : 'warn'}>${s.to < today ? 'Έληξε' : 'Ισχύει'}<//>` : html`<${Button} size="sm" variant="ghost" onClick=${() => (hasTimes(s.type) ? setEnd(s) : setStop(s))} data-tip=${'Μόνο αν σταμάτησε πριν από τις ' + dm(s.to) + ' (π.χ. τον έκοψε ο γιατρός). Αλλιώς λήγει μόνο του.'} data-tip-side="left">Λήξη νωρίτερα…<//>`}
    </li>`; })}</ul>` : html`<div className="empty">${tab === 'expired' ? 'Τίποτα δεν έληξε τις τελευταίες 14 μέρες.' : tab === 'changes' ? 'Κανένα ιατρικό δεν ξεκινά ή λήγει ' + (chDay === today ? 'σήμερα' : dm(chDay)) + '.' : mode === 'med' ? (tab === 'notes' ? 'Καμία σημείωση υγείας σε ισχύ.' : 'Κανένα ιατρικό σε ισχύ.') : 'Καμία ποινή σε ισχύ.'}</div>`}</div>
    ${stop && (() => { const t = TYPES[stop.type]; const p = pm.get(stop.pid)!; const what = (stop.type === 'PUN' ? 'Η ποινή' : t.label) + ' του ' + rkShort(p); return html`<${Dialog} role="alertdialog" title="Λήξη νωρίτερα;" description=${what + ' · ' + dm(stop.from) + '–' + (stop.open ? 'χωρίς λήξη' : dm(stop.to))} onClose=${() => setStop(null)}
      footer=${html`<${Button} variant="outline" data-autofocus="" onClick=${() => setStop(null)}>Όχι, να λήξει κανονικά<//><${Button} onClick=${async () => { const x = stop; setStop(null); await act(() => run({ t: 'endStatus', id: x.id }, false), what + ': σταμάτησε, από σήμερα δεν ισχύει')(); }}>Ναι, από σήμερα δεν ισχύει<//>`}>
      <p style=${{ margin: 0 }}>${what} ${stop.open ? html`είναι <b>χωρίς λήξη</b>` : html`θα έληγε <b>${dayWord(stop.to, today)} ${dm(stop.to)}</b>`}. Αν πατήσεις «Ναι», σταματά τώρα: από σήμερα ${t.noDuty ? 'ξαναμπαίνει σε υπηρεσίες' : t.noArmed ? 'ξαναμπαίνει και σε ένοπλες θέσεις' : t.noOut ? 'μπορεί να βγει έξοδο' : 'δεν ισχύει'}.</p><//>`; })()}
    ${txt && html`<${PunTextDialog} st=${txt} onClose=${() => setTxt(null)}/>`}
    ${end && html`<${LeaveEndDialog} st=${end} onClose=${() => setEnd(null)}/>`}
    ${fix && html`<${StatusFixDialog} st=${fix} onClose=${() => setFix(null)}/>`}
    ${tab === 'med' && html`<p className="note" style=${{ marginTop: '8px' }}>ΕΟ = ελεύθερος ορθοστασίας, ΕΑ = ελεύθερος ασκήσεων, ΕΥ = ελεύθερος υπηρεσίας. ΣΤΕΠ = εισαγωγή ΣΤΕΠ.</p>`}
  </div>`;
}

// Κείμενο ποινής για το Word: η διάρκεια υπογραμμισμένη, αντιγραφή με μορφοποίηση
function copyRich(htmlStr: string, plain: string): boolean {
  const div = document.createElement('div'); div.contentEditable = 'true'; div.innerHTML = htmlStr;
  div.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:pre-wrap'; document.body.appendChild(div);
  const r = document.createRange(); r.selectNodeContents(div); const sel = window.getSelection()!; sel.removeAllRanges(); sel.addRange(r);
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  sel.removeAllRanges(); div.remove();
  if (!ok && navigator.clipboard) { navigator.clipboard.writeText(plain).catch(() => undefined); ok = true; }
  return ok;
}
export function PunTextDialog({ st, onClose }: P) {
  const { state, run } = useStore(); const toast = useToast();
  const p = personMap(state.people).get(st.pid)!;
  const [f, setF] = useState({ by: st.by || '', reason: st.reason || '', on: st.on || st.from });
  const byList = useMemo(() => punBySuggestions(state), [state.statuses, state.cadreList]);
  const t = punText(p, { ...st, by: f.by.trim() || undefined, reason: f.reason.trim() || undefined, on: f.on }, state.settings.lists);
  const max = overMax(st.kind, punDays(st), state.settings.lists);
  const dirty = f.by !== (st.by || '') || f.reason !== (st.reason || '') || f.on !== (st.on || st.from);
  // μετά την αποθήκευση τα πεδία ξαναγίνονται όπως αποθηκεύτηκαν (χωρίς κενά): αλλιώς το παράθυρο ρωτά «να χαθεί;» ενώ όλα είναι αποθηκευμένα
  const save = async () => { if (!dirty) return true; const ok = await run({ t: 'setPunInfo', id: st.id, by: f.by, reason: f.reason, on: f.on }, false); if (ok) setF({ ...f, by: f.by.trim(), reason: f.reason.trim() }); return ok; };
  return html`<${Dialog} title="Κείμενο ποινής" description=${rkFull(p) + ' · ' + punLbl(st.kind) + ' ' + dm(st.from) + '–' + dm(st.to)} onClose=${onClose} dirty=${dirty && 'Τα στοιχεία της ποινής (ποιος, πότε, λόγος) δεν αποθηκεύτηκαν. Αν κλείσεις, χάνονται.'}
    footer=${html`<${Button} variant="outline" onClick=${onClose}>Κλείσιμο<//>${dirty && html`<${Button} variant="outline" onClick=${async () => { if (await save()) toast({ text: 'Αποθηκεύτηκαν τα στοιχεία της ποινής' }); }}>Αποθήκευση<//>`}<${Button} onClick=${async () => { if (!(await save())) return; toast({ text: copyRich(t.html, t.plain) ? 'Αντιγράφηκε. Στο Word πάτα Ctrl+V.' : 'Δεν έγινε αντιγραφή. Επίλεξε το κείμενο και πάτα Ctrl+C.' }); }}>Αντιγραφή<//>`}>
    <div className="field-row">
      <div className="field"><label className="field__label" htmlFor="pt-by">Ποιος τιμώρησε</label><${Combo} id="pt-by" className="ui-input" options=${byList} placeholder="σε αιτιατική, π.χ. ΛΧΙΑ ΔΟΚΙΜΙΟ" value=${f.by} onChange=${(e: any) => setF({ ...f, by: e.target.value })}/></div>
      <div className="field"><label className="field__label" htmlFor="pt-on">Ημερομηνία τιμωρίας</label><${DateField} id="pt-on" className="ui-input" value=${f.on} onChange=${(e: any) => e.target.value && setF({ ...f, on: e.target.value })}/></div></div>
    <div className="field"><label className="field__label" htmlFor="pt-r">Λόγος (διότι…)</label><textarea id="pt-r" className="ui-input" rows="2" value=${f.reason} onChange=${(e: any) => setF({ ...f, reason: e.target.value })}></textarea></div>
    ${max > 0 && html`<${Alert} tone="warn"><span>${punLbl(st.kind)} πάνω από ${max} ημέρες. Έλεγξε τη διάρκεια.</span><//>`}
    <div className="puntext" aria-label="Προεπισκόπηση">${t.before}<u>${t.dur}</u>${t.after}</div>
  <//>`;
}

// Δύναμη (Michael, 26/10): 4 κάρτες που αθροίζουν (Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη) και από κάτω ομάδες που ανοιγοκλείνουν.
// Οι Παρόντες (100+) είναι κλειστοί μέχρι να τους ανοίξεις: η κλειστή κάρτα δεν φτιάχνει τις γραμμές.
const SV_OPEN: Record<SvCat, boolean> = { kol: true, away: true, present: false };
const SV_ORDER: SvCat[] = ['kol', 'away', 'present'];
function SvRows({ g, onOpen }: { g: SvGroup; onOpen: (id: number) => void }) {
  return html`<div className="svsub"><div className="svsub__head" data-tip=${g.tip}><b><${Caps} t=${g.label}/></b><span className="num">${g.rows.length}</span></div>
    <ul className="svl">${g.rows.map(r => html`<li key=${r.p.id} className="svl__row"><button type="button" className="linkish svl__name" onClick=${() => onOpen(r.p.id)}><${RkName} p=${r.p}/></button><span className="svl__room muted">${roomTxt(r.p)}</span>
      <span className="svl__what">${r.what && html`<${Badge} tone=${r.tone} data-tip=${r.what}>${r.what}<//>`}</span><span className="svl__range muted">${r.range}</span><span className=${cx('svl__ret', r.retBad ? 'txt-bad' : 'muted')}>${r.tag ? html`<${Badge} tone="outline" data-tip="Στήλη της ΗΚΑΙ όπου μετρά">ΗΚΑΙ: ${r.tag}<//>` : r.ret}</span></li>`)}</ul></div>`;
}
export function StrengthScreen() {
  const { state, today, tomorrow } = useStore(); const nav = useNav();
  const date = nav.params.strengthDate || today;
  const now = useNowMin();
  // σήμερα με την ίδια στιγμή που μετρά το «Σήμερα» (όποιος γύρισε ως τώρα είναι παρών), για να βγαίνουν ίδια νούμερα
  const at = strengthAt(state.rules, date, today, now);
  const v = useMemo(() => strengthView(withAutoOuts(state, date), date, at), [state, date, at]);   // με τους αυτόματους εξοδούχους (autoOut.ts)
  const [cat, setCat] = useState<SvCat | ''>((nav.params.svCat || '') as SvCat | '');
  useEffect(() => { if (nav.params.svCat) nav.set({ svCat: undefined }); }, []);
  const [q, setQ] = useState(''); const dq = useDeferredValue(q); const [unit, setUnit] = useState('');
  const [open, setOpen] = useState<Partial<Record<SvCat, boolean>>>({});
  const units = useMemo(() => platoonsOf(state.settings).map(u => platoonShort(u.name)), [state.settings]);
  const found = useMemo(() => (dq.trim() ? new Set(searchPeople(state.people, dq).map(p => p.id)) : null), [state.people, dq]);
  const filtering = !!found || !!unit;
  // οι γραμμές που περνούν από την αναζήτηση και τον ουλαμό· χωρίς φίλτρο τίποτα δεν ξαναχτίζεται
  const shown = useMemo(() => SV_ORDER.map(c => {
    const cv = v.cats[c];
    const groups = filtering ? cv.groups.map(g => ({ ...g, rows: g.rows.filter(r => (!found || found.has(r.p.id)) && (!unit || unitOf(r.p, state.settings) === unit)) })).filter(g => g.rows.length) : cv.groups;
    return { ...cv, groups, shown: filtering ? groups.reduce((n, g) => n + g.rows.length, 0) : cv.n };
  }), [v, found, unit, filtering, state.settings]);
  const pick = (c: SvCat | '') => { setCat(cat === c ? '' : c); if (c) setOpen(o => ({ ...o, [c]: undefined })); };
  const isOpen = (c: SvCat) => open[c] ?? (cat === c || !!found || SV_OPEN[c]);
  const ids = () => shown.filter(g => !cat || g.cat === cat).flatMap(g => g.groups.flatMap(x => x.rows.map(r => r.p.id)));
  const card = (c: SvCat | '', l: string, n: number, tip: string) => html`<button type="button" className=${cx('kpi', 'kpi--sv')} aria-pressed=${cat === c} data-tip=${tip} onClick=${() => pick(c)}><span className="kpi__l">${l}</span><span className="kpi__n">${n}</span></button>`;
  const vis = shown.filter(g => !cat || g.cat === cat);
  return html`<div>
    <${PageHeader} title=${'Δύναμη ' + DOW_GEN[parseD(date).getDay()] + ' ' + dmy(date)} sub="Βγαίνει μόνη της από ιατρικά, άδειες, εξόδους και ποινές."><div className="page-head__acts"><${DateBar} value=${date} onChange=${(d: string) => nav.set({ strengthDate: d })} days=${[today, tomorrow]}/>
      <${Button} size="sm" variant="outline" onClick=${() => nav.declare({ cat: 'kol', from: date, to: date })} data-tip="Υπηρεσία εκτός δικών μας, π.χ. ΣΤΕΠ">+ Κωλυόμενος<//><${Button} size="sm" variant="outline" onClick=${() => nav.go('hkai', { hkaiDate: date })}>${HK()}<//></div><//>
    <div className="kpis kpis--sv">
      ${card('', 'Δύναμη', v.total, 'Στρατιώτες σε δύναμη. Η ' + HK() + ' μετρά και τα στελέχη. Πάτα για να δεις όλους')}
      ${card('present', 'Παρόντες', v.present, 'Παρόντες που δεν είναι κωλυόμενοι. Μέσα και όσοι έχουν δική μας υπηρεσία, ΕΥ, ποινή ή ιατρικό')}
      ${card('kol', 'Κωλυόμενοι', v.kol, 'Δηλωμένοι κωλυόμενοι (π.χ. υπηρεσία ΣΤΕΠ) και εισαγωγές ΣΤΕΠ, που αφαιρούνται από τους παρόντες')}
      ${card('away', 'Απόντες', v.absent, 'Άδειες, νοσοκομείο, έξοδος και ΔΝ· κάθε άτομο μία φορά')}</div>
    <p className="svline"><span className="num"><b>${v.present}</b> + <b>${v.kol}</b> + <b>${v.absent}</b> = <b>${v.total}</b></span> <span className="muted">· στις ${v.time}${date === today ? ' (όποιος γύρισε ως τώρα είναι παρών)' : ''}</span></p>
    <p className="note svnote">Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη, κάθε άτομο μία φορά. Κωλυόμενοι είναι όσοι δηλώθηκαν και αφαιρούνται από τους παρόντες, και όσοι έχουν εισαγωγή ΣΤΕΠ (αυτόματα)· όσοι έχουν δική μας υπηρεσία, ΕΥ ή ποινή μένουν στους Παρόντες. Η ${HK()} μετρά τους κωλυόμενους με δικό της ορισμό.</p>
    <div className="toolbar"><input type="search" className="ui-input" aria-label="Αναζήτηση" placeholder="Επώνυμο ή όνομα (χωρίς τόνους)" value=${q} onChange=${(e: any) => setQ(e.target.value)}/>
      ${units.length > 1 && html`<${Strip} className="chips" role="group" aria-label="Ουλαμός"><button type="button" className="ui-chip" aria-pressed=${!unit} onClick=${() => setUnit('')}>Όλοι</button>${units.map(u => html`<button key=${u} type="button" className="ui-chip" aria-pressed=${unit === u} onClick=${() => setUnit(unit === u ? '' : u)}>${u}</button>`)}<//>`}
      <${ActiveFilter} parts=${[cat && v.cats[cat].label, unit, dq.trim() && '«' + dq.trim() + '»']} onClear=${() => { setCat(''); setQ(''); setUnit(''); }}/></div>
    <div className="stack">${vis.map(g => html`<${Card} key=${g.cat} title=${g.label + ' · ' + g.shown + (filtering ? ' από ' + g.n : '')} open=${isOpen(g.cat)} onToggle=${() => setOpen(o => ({ ...o, [g.cat]: !isOpen(g.cat) }))}
        summary=${g.groups.length ? g.groups.map(x => x.label + ' ' + x.rows.length).join(' · ') : 'Κανείς'}>
        ${g.groups.length ? g.groups.map(x => html`<${SvRows} key=${x.key} g=${x} onOpen=${(id: number) => nav.openPerson(id, ids())}/>`) : html`<div className="empty">${filtering ? 'Κανείς με αυτά τα φίλτρα.' : 'Κανείς.'}</div>`}
      <//>`)}</div>
  </div>`;
}

// Μενού ΗΚΑΙ (Michael, 18/10): πρώτη και προεπιλεγμένη καρτέλα η ίδια η ΗΚΑΙ, μετά ό,τι γράφεται μέσα της.
// Από το μενού (ή Alt+αριθμός) ανοίγει πάντα η καρτέλα ΗΚΑΙ (Shell, MENU_TAB).
export function HkaiScreen() {
  const { state, today } = useStore(); const nav = useNav();
  const tab: string = pickTab(state.settings, 'hkai', nav.params.hkTab || 'hkai');   // κρυφή καρτέλα: ανοίγει η πρώτη που φαίνεται
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const nPun = useMemo(() => state.statuses.filter(s => s.type === 'PUN' && s.to >= today && pm.has(s.pid)).length, [state.statuses, today, pm]);
  const now = useNowMin();
  // όσοι λείπουν με άδεια τώρα· όχι όσοι φεύγουν τις επόμενες μέρες (αλλιώς δεν συμφωνεί με τους Απόντες)
  const nLeave = useMemo(() => state.statuses.filter(s => TYPES[s.type].cat === 'abs' && s.from <= today && awayNow(s, today, now) && pm.has(s.pid)).length, [state.statuses, today, pm, now]);
  const nReq = useMemo(() => reqWaiting(state.requests).filter(r => pm.get(r.pid)?.active).length, [state.requests, pm]);
  const n = (l: string, k: number) => (k ? l + ' (' + k + ')' : l);
  return html`<div>
    <div style=${{ marginBottom: '14px' }}><${Tabs} value=${tab} onChange=${(v: string) => nav.set({ hkTab: v })} items=${shownTabs(state.settings, 'hkai', [{ value: 'hkai', label: HK() }, { value: 'pun', label: n('Ποινές', nPun) }, { value: 'leave', label: n('Άδειες', nLeave) }, { value: 'req', label: n('Αιτήσεις', nReq) }, { value: 'hd', label: 'Ημερήσια Διαταγή' }])}/></div>
    ${tab === 'pun' ? html`<${RecordList} mode="pun"/>` : tab === 'leave' ? html`<${LeavesTab}/>` : tab === 'req' ? html`<${RequestsTab}/>` : tab === 'hd' ? html`<${HdTab}/>` : html`<${HkaiMain}/>`}
  </div>`;
}
function RequestsTab() {
  const { today } = useStore(); const nav = useNav();
  const date = nav.params.hkaiDate || today;
  return html`<div>
    <${PageHeader} title="Αιτήσεις" sub="Γράφονται μία φορά, στην ${HK()} της μέρας τους (5. Αιτήσεις)."><${DateBar} value=${date} onChange=${(d: string) => requestLeave(() => nav.set({ hkaiDate: d }))} days=${[addDays(today, -1), today, addDays(today, 1)]}/><//>
    <div style=${{ maxWidth: '960px' }}><${RequestsCard} date=${date}/></div>
  </div>`;
}
// Στη σύνοψη της ΗΚΑΙ μόνο πόσες είναι· οι αιτήσεις έχουν δική τους καρτέλα
function RequestsLink({ date }: { date: string }) {
  const { state, today } = useStore(); const nav = useNav();
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const nDay = state.requests.filter(r => r.date === date && pm.has(r.pid)).length;
  const nWait = reqWaiting(state.requests).filter(r => pm.get(r.pid)?.active).length;
  return html`<${Card} title="5. Αιτήσεις" actions=${isShown(state.settings, 'hkai', 'req') && html`<${Button} size="sm" variant="outline" onClick=${() => nav.set({ hkTab: 'req' })}>Αιτήσεις<//>`}>
    <p className="note" style=${{ margin: 0 }}>${nDay ? nDay + (nDay === 1 ? ' αίτηση' : ' αιτήσεις') : 'Καμία αίτηση'} για ${date === today ? 'σήμερα' : dm(date)}${nWait ? ' · ' + nWait + (nWait === 1 ? ' αίτηση περιμένει' : ' αιτήσεις περιμένουν') + ' απάντηση' : ''}.</p>
  <//>`;
}

function HkaiMain() {
  const { state, today } = useStore(); const nav = useNav(); const mobile = useMedia('(max-width: 767px)');
  const date = nav.params.hkaiDate || today;
  const hp = useHeadPick('hkai');   // «Επικεφαλίδα:» μόνο για την επόμενη φορά, και στην προεπισκόπηση
  const [side, setSide] = useState(mobile ? 'sum' : 'front');
  const h = useMemo(() => hkaiCounts(state, date), [state, date]);
  // στρατιώτες και στελέχη (καρτέλα Στελέχη, με τη σειρά της) σε κάθε στήλη
  const src = [...kolKeysOf(state.settings.lists), ...absKeysOf(state.settings.lists)].map(k => [k, '', hkColLabel(k, state.settings.lists)] as [string, string, string]).filter(([k]) => h.cols[k].length || h.cadre[k]?.length);
  const cOrd = useMemo(() => new Map(orderedCadre(state.cadreList).map((c, i) => [c.id, i])), [state.cadreList]);
  const cadreOf = (k: string) => [...(h.cadre[k] || [])].sort((a, b) => (cOrd.get(a.id) ?? 0) - (cOrd.get(b.id) ?? 0));
  const cadreSeen = [...new Set(src.flatMap(([k]) => cadreOf(k).map(c => c.id)))];   // ▲▼ στην κάρτα στελέχους: τα στελέχη όπως φαίνονται εδώ, στη σειρά των στηλών
  const cadre = state.cadreList.filter(c => c.active).length || Object.values(state.settings.cadre).reduce((a, b) => a + (b || 0), 0);
  const sum = html`<div className="stack"><${Card} title="Από πού βγαίνει κάθε αριθμός">
    <div className="tiles" style=${{ marginBottom: '12px' }}><div className="tile tile--main" data-tip=${'Η δύναμη της ' + HK() + ': στρατιώτες και στελέχη, με τον κανόνα των ' + (state.rules?.hkTime || '08:00') + '. Το Σήμερα και η Δύναμη μετρούν μόνο στρατιώτες, τώρα.'}><span className="tile__n">${h.total}</span><span className="tile__l">Δύναμη</span></div><div className="tile"><span className="tile__n">${h.kol}</span><span className="tile__l">Κωλυόμενοι</span></div><div className="tile"><span className="tile__n">${h.apo}</span><span className="tile__l">Απόντες</span></div><div className="tile"><span className="tile__n">${h.avail}</span><span className="tile__l">Διαθέσιμοι</span></div></div>
    <p className="note" style=${{ margin: '-4px 0 12px' }}>Δύναμη = <b>${h.soldiers}</b> στρατιώτες + <b>${h.cadreN}</b> στελέχη · μετρά με τις ${state.rules?.hkTime || '08:00'} (όποιος γυρίσει ως τότε είναι παρών).</p>
    <ul className="hk-src">${src.map(([k, , full]) => html`<li key=${k}><b>${full}</b>: <span className="num">${h.cols[k].length + (h.cadre[k]?.length || 0)}</span><div className="cat__names">${cadreOf(k).map(c => html`<button key=${c.id} type="button" data-tip="Στέλεχος· ανοίγει η κάρτα του, όπου αλλάζει η κατάσταση" onClick=${() => nav.openCadre(c.id, cadreSeen)}>${rankTxt(c)} ${c.last}</button>`)}${h.cols[k].map(p => html`<button key=${p.id} type="button" onClick=${() => nav.openPerson(p.id)}>${shortName(p)}</button>`)}</div></li>`)}</ul>
    <p className="note" style=${{ margin: '8px 0 0' }}>Υπηρεσία από την κατάσταση υπηρεσιών, ΕΥ και ποινές από τα ιατρικά και τις ποινές, απόντες από άδειες, αναρρωτικές και νοσοκομείο· τα στελέχη από τις καταστάσεις τους στην καρτέλα Στελέχη. Κάθε άτομο μετριέται μία φορά. Διαθέσιμοι = Δύναμη − Απόντες (ο τύπος του εντύπου). Οι εξοδούχοι δεν μετρούν.</p>
    ${h.noCol.length > 0 && html`<p className="note" style=${{ margin: '6px 0 0', opacity: 0.75 }}>${h.noCol.length} ${h.noCol.length === 1 ? 'απών της εφαρμογής δεν μετρά' : 'απόντες της εφαρμογής δεν μετρούν'} στην ${HK()} (${[...new Set(h.noCol.map(x => x.kind))].join(', ')}).</p>`}
  <//>
  <${CadreCard} warn=${!cadre}/>
  <${HkHeadCard}/>
  <${RequestsLink} date=${date}/>
  <${HkaiMovesCard} date=${date}/>
  <${HkaiManualCard} date=${date}/>
  <${HkaiSectionsCard}/></div>`;
  const sheets = html`<div>
    <div className="toolbar" style=${{ marginBottom: '8px' }}>${!mobile && html`<${Tabs} value=${side === 'sum' ? 'front' : side} onChange=${setSide} items=${[{ value: 'front', label: 'Μπροστά' }, { value: 'back', label: 'Πίσω' }]}/>`}<${HkLeavesToggle} date=${date} onToggle=${() => setSide('back')}/></div>
    <${RealPreview} req=${{ kind: 'hkai', date, headId: hp.headId }} watch=${state} sheet=${side === 'back' ? 1 : 0}/>
    <${TemplateNote} ids=${['hkai']}/></div>`;
  return html`<div>
    <${PageHeader} title=${HK() + ' της ' + dmy(date)} sub="Βγαίνει μόνη της· κάθε αριθμός ανοίγει τα ονόματα."><${DateBar} value=${date} onChange=${(d: string) => requestLeave(() => nav.set({ hkaiDate: d }))} days=${[addDays(today, -1), today, addDays(today, 1)]}/>
      <div className="page-head__acts"><${ExportButton} kind="hkai" date=${date} label="η ${HK()}" pick=${hp}/></div><//>
    ${mobile ? html`<div style=${{ marginBottom: '12px' }}><${Tabs} value=${side} onChange=${setSide} items=${[{ value: 'sum', label: 'Σύνοψη' }, { value: 'front', label: 'Μπροστά' }, { value: 'back', label: 'Πίσω' }]}/></div>${side === 'sum' ? sum : sheets}` : html`<div className="strength">${sum}${sheets}</div>`}
  </div>`;
}

// 3. ΑΔΕΙΕΣ ναι/όχι για τη μέρα που βλέπεις, δίπλα στην προεπισκόπηση: γυρίζει στην πίσω σελίδα για να φανεί αμέσως η αλλαγή
// (Michael, 22/10). Ισχύει μόνο για αυτή τη μέρα· η προεπιλογή για τις άλλες είναι στις «Ενότητες της ΗΚΑΙ» (Michael, 24/10)
function HkLeavesToggle({ date, onToggle }: { date: string; onToggle: () => void }) {
  const { state, run } = useStore(); const toast = useToast();
  const on = hkLvOn(state, date); const def = hkOn(state.settings, 'lv'); const own = state.hkaiManual[date]?.lv !== undefined;
  const set = async (v: boolean) => {
    if (await run({ t: 'setHkaiLv', date, on: v }, false)) { onToggle(); toast({ text: (v ? 'Οι άδειες γράφονται στο «3. Άδειες» της ' : 'Οι άδειες δεν γράφονται στο «3. Άδειες» της ') + dm(date) }); }
  };
  return html`<label className="rule" style=${{ margin: 0, alignItems: 'center' }} data-tip=${'Μόνο για τη ' + dm(date) + ': άδειες που δηλώνεις απευθείας (στρατιωτών και στελεχών), τη μέρα που ξεκινούν. Οι αιτήσεις που εγκρίθηκαν μένουν μόνο στο «5. Αιτήσεις». ' + (own ? 'Η προεπιλογή των άλλων ημερών είναι ' + (def ? 'ανοιχτή' : 'κλειστή') + ' (Ενότητες της ΗΚΑΙ).' : 'Τώρα ακολουθεί την προεπιλογή (Ενότητες της ΗΚΑΙ).')}><input type="checkbox" className="ui-check" checked=${on} onChange=${(e: any) => set(e.target.checked)}/><span><b>Άδειες στο «3. Άδειες»</b> <small>για αυτή τη μέρα</small></span></label>`;
}

// Στελέχη ανά βαθμό, μέσα στην ΗΚΑΙ (γραφέας, 10/10: «δεν έχει κάπου να τους προσθέσω»)
export function CadreCard({ warn }: { warn: boolean }) {
  const { state, run } = useStore(); const toast = useToast(); const nav = useNav();
  const [c, setC] = useState(() => ({ ...state.settings.cadre }));
  const [open, setOpen] = useState(warn);
  const ranks = cadreCountRows(state.settings.lists);
  const dirty = ranks.some(r => (c[r] || 0) !== (state.settings.cadre[r] || 0));
  const saveC = async () => { const ok = await run({ t: 'setSettings', settings: { cadre: c }, text: 'στελέχη ' + HK() }, false); if (ok) { toast({ text: 'Αποθηκεύτηκαν τα στελέχη. Ισχύουν για κάθε μέρα.' }); setOpen(false); } return ok; };
  usePending(dirty, { label: 'Στελέχη ανά βαθμό', save: saveC, discard: () => setC({ ...state.settings.cadre }) });
  const list = state.cadreList.filter(x => x.active);
  if (list.length) {
    const by = new Map<string, number>(); list.forEach(x => by.set(hkRowLabel(x.hk), (by.get(hkRowLabel(x.hk)) || 0) + 1));
    return html`<${Card} title="Στελέχη ανά βαθμό" actions=${html`<${HkRowsButton}/><${Button} size="sm" variant="outline" onClick=${() => nav.go('cadre')}>Στελέχη<//>`}>
      <p className="note" style=${{ margin: 0 }}>${[...by].map(([r, n]) => r + ' ' + n).join(' · ')}. Βγαίνουν από την καρτέλα «Στελέχη», μαζί με τις καταστάσεις τους (κωλυόμενοι, απόντες).</p><//>`;
  }
  return html`<${Card} title="Στελέχη ανά βαθμό" actions=${html`<${HkRowsButton}/>${!open && html`<${Button} size="sm" variant="outline" onClick=${() => setOpen(true)}>Άλλαξε<//>`}`}>
    ${warn && html`<${Alert} tone="warn"><span>Δεν έχουν μπει ακόμα. Γράψε πόσοι είναι σε κάθε βαθμό και πάτα «Αποθήκευση», ή πέρασε τα στελέχη με ονόματα στο <button type="button" className="linkish" onClick=${() => nav.go('cadre')}>καρτέλα «Στελέχη»</button>.</span><//>`}
    ${open ? html`<div className="settings-grid">${ranks.map(r => html`<label key=${r} className="field"><span className="field__help">${hkRowLabel(r)}</span><input className="ui-input" type="number" min="0" value=${c[r] || ''} placeholder="0" onChange=${(e: any) => setC({ ...c, [r]: Math.max(0, +e.target.value || 0) })}/></label>`)}</div>
      <div className="toolbar" style=${{ marginTop: '8px' }}><${Button} disabled=${!dirty} why="Δεν άλλαξε κάτι" onClick=${saveC}>Αποθήκευση<//><span className="note">Λοχίες, δεκανείς και στρατιώτες μετρώνται από το προσωπικό.</span></div>`
    : html`<p className="note" style=${{ margin: 0 }}>${ranks.filter(r => state.settings.cadre[r]).map(r => hkRowLabel(r) + ' ' + state.settings.cadre[r]).join(' · ') || 'Κανένα'}. Ισχύουν για κάθε μέρα.</p>`}
  <//>`;
}
// Ό,τι στην ΗΚΑΙ δεν το ξέρει η εφαρμογή: αριθμοί ανά βαθμό και κείμενα της πίσω σελίδας, για τη συγκεκριμένη μέρα
const HK_TEXT_FIELDS: [string, string, string][] = [['egr', '1. Εγγραφές (επιπλέον, μετά από όσους μπήκαν στη δύναμη)', ''], ['dia', '2. Διαγραφές (επιπλέον, μετά από όσους βγήκαν εκτός δύναμης)', ''], ['lv', '3. Άδειες (ελεύθερο κείμενο, μετά τις αριθμημένες)', ''], ['ait', '5. Αιτήσεις (ελεύθερο κείμενο, μετά τις αριθμημένες)', ''], ['loi', '6. Λοιπά', ''], ['off', 'Αξιωματικός υπηρεσίας', 'π.χ. ΑΝΘΛΓΟΣ …']];
const HK_ACC_FIELDS: [string, string][] = [['accT', 'Ζημιές σε οχήματα: ολικές'], ['accP', 'Ζημιές σε οχήματα: μερικές'], ['accM', 'Σε άνδρες']];
// χωρίς το lv (3. ΑΔΕΙΕΣ ναι/όχι): αυτό αλλάζει από τον διακόπτη της μέρας, όχι από την Αποθήκευση εδώ
const manualOf = (x?: HkaiManual): HkaiManual => ({ cells: x?.cells || {}, text: x?.text || {} });
export function HkaiManualCard({ date }: { date: string }) {
  const { state, run, today } = useStore(); const toast = useToast();
  const cur = manualOf(state.hkaiManual[date]); const curKey = JSON.stringify(cur); const lvOn = hkLvOn(state, date);
  const [m, setM] = useState(cur); const [rk, setRk] = useState('Στρατιώτες');
  useEffect(() => setM(manualOf(state.hkaiManual[date])), [date, curKey]);
  const dirty = JSON.stringify(m) !== JSON.stringify(cur);
  const saveM = async () => { const ok = await run({ t: 'setHkaiManual', date, manual: m }, false); if (ok) toast({ text: 'Αποθηκεύτηκαν τα στοιχεία της ' + HK() + ' ' + dm(date) }); return ok; };
  usePending(dirty, { label: 'Στοιχεία της ' + HK() + ' ' + dm(date), save: saveM, discard: () => setM(cur) });
  const setCell = (r: string, k: string, v: number) => { const row = { ...(m.cells[r] || {}) }; if (v) row[k] = v; else delete row[k]; const cells = { ...m.cells, [r]: row }; if (!Object.keys(row).length) delete cells[r]; setM({ ...m, cells }); };
  const used = Object.entries(m.cells).flatMap(([r, row]) => Object.entries(row).map(([k, v]) => ({ r, k, v })));
  const lbl = (k: string) => HK_MANUAL.find(x => x[0] === k)?.[1] || k;
  const auto = dutyOfficers(state, date);   // αξιωματικός υπηρεσίας από τα Στελέχη, όταν το πεδίο μένει κενό
  const offList = state.cadreList.filter(c => c.active).map(c => (rankTxt(c) + ' ' + c.last + ' ' + c.first).trim());
  return html`<${Card} title=${'Συμπληρώνεις εσύ (' + (date === today ? 'σήμερα' : dm(date)) + ')'}>
    <p className="note" style=${{ marginTop: 0 }}>Ό,τι δεν βγαίνει από τις καταστάσεις. Οι αριθμοί προστίθενται στη στήλη του βαθμού και τα σύνολα βγαίνουν από τους τύπους του εντύπου.</p>
    <div className="field"><span className="field__label">Αριθμοί ανά βαθμό</span>
      <div className="field-row"><${Select} className="ui-input" aria-label="Βαθμός" value=${rk} onChange=${(e: any) => setRk(e.target.value)}>${hkRowList(state.settings.lists).map(r => html`<option key=${r} value=${r}>${hkRowLabel(r)}</option>`)}<//></div>
      <div className="settings-grid" style=${{ marginTop: '6px' }}>${HK_MANUAL.map(([k, l]) => html`<label key=${k} className="field"><span className="field__help">${l}</span><input className="ui-input" type="number" min="0" placeholder="0" value=${m.cells[rk]?.[k] || ''} onChange=${(e: any) => setCell(rk, k, Math.max(0, +e.target.value || 0))}/></label>`)}</div>
      ${used.length > 0 && html`<span className="field__help">Έχεις γράψει: ${used.map(u => hkRowLabel(u.r) + ' ' + lbl(u.k) + ' ' + u.v).join(' · ')}</span>`}</div>
    ${HK_TEXT_FIELDS.map(([k, l, ph]) => html`<div key=${k} className="field"><label className="field__label" htmlFor=${'hk-' + k}>${l}</label><${k === 'off' ? Combo : 'input'} id=${'hk-' + k} className="ui-input" placeholder=${k === 'off' && auto ? auto : ph} options=${k === 'off' ? offList : undefined} disabled=${k === 'lv' && !lvOn} value=${m.text[k] || ''} onChange=${(e: any) => setM({ ...m, text: { ...m.text, [k]: e.target.value } })}/>${k === 'lv' && !lvOn && html`<span className="field__help">Γράφεται μόνο όταν είναι ανοιχτό το «3. Άδειες» για αυτή τη μέρα: άνοιξέ το με τον διακόπτη πάνω από την προεπισκόπηση.</span>`}${k === 'off' && html`<span className="field__help">${auto ? 'Κενό = από τα Στελέχη: ' + auto + '.' : 'Κενό = όποιος αξιωματικός έχει «Υπηρεσία» στα Στελέχη.'}</span>`}</div>`)}
    ${hkOn(state.settings, 'acc') && html`<div className="field"><span className="field__label">Ατυχήματα</span><div className="settings-grid">${HK_ACC_FIELDS.map(([k, l]) => html`<label key=${k} className="field"><span className="field__help">${l}</span><input className="ui-input" placeholder="Ø" value=${m.text[k] || ''} onChange=${(e: any) => setM({ ...m, text: { ...m.text, [k]: e.target.value } })}/></label>`)}</div><span className="field__help">Κενό = Ø, όπως στο έντυπο.</span></div>`}
    <p className="note">Οι αποφάσεις 1 (όσοι μπήκαν στη δύναμη), 2 (όσοι βγήκαν εκτός δύναμης), 4 (ποινές της μέρας) και 5 (αιτήσεις, και όσες άδειες εγκρίθηκαν) γράφονται μόνες τους. Η 3 (άδειες στρατιωτών και στελεχών που δήλωσες απευθείας) μόνο αν την ανοίξεις για αυτή τη μέρα, με τον διακόπτη πάνω από την προεπισκόπηση· η προεπιλογή για τις νέες μέρες είναι στις «Ενότητες της ${HK()}» πιο κάτω, όπου είναι και τα οχήματα και τα «Προβλέπονται».</p>
    <div className="toolbar"><${Button} disabled=${!dirty} why="Δεν άλλαξε κάτι" onClick=${saveM}>Αποθήκευση<//>${dirty && html`<${Button} variant="ghost" onClick=${() => setM(cur)}>Ακύρωση<//>`}</div>
  <//>`;
}

// 1. ΕΓΓΡΑΦΕΣ / 2. ΔΙΑΓΡΑΦΕΣ της μέρας: βγαίνουν μόνες τους από το προσωπικό· «Να μη γραφτεί» για όποιον δεν πρέπει
function HkaiMovesCard({ date }: { date: string }) {
  const { state, run, today, undoMark } = useStore(); const toast = useToast(); const nav = useNav();
  const ins = useMemo(() => movesOn(state, 'inOn', date), [state, date]), outs = useMemo(() => movesOn(state, 'outOn', date), [state, date]);
  if (!ins.length && !outs.length) return null;
  const drop = async (p: Person, field: 'inOn' | 'outOn') => { if (await run({ t: 'setPersonMove', pid: p.id, field, date: null }, false)) toast({ text: rkShort(p) + ': δεν γράφεται στις ' + (field === 'inOn' ? 'εγγραφές' : 'διαγραφές'), actions: [undoMark()] }); };
  const list = (ps: Person[], field: 'inOn' | 'outOn') => html`<ol className="hk-req">${ps.map(p => html`<li key=${p.id}><div className="hk-req__row"><span><button type="button" className="linkish" onClick=${() => nav.openPerson(p.id)}><${RkName} p=${p}/></button> <span className="muted">${personLine(p)}${field === 'outOn' && outReason(p) ? ': ' + outReason(p) : ''}</span></span>
    <span className="hk-req__acts"><${Button} size="sm" variant="ghost" onClick=${() => drop(p, field)} data-tip="Μένει όπως είναι στο προσωπικό, απλώς δεν γράφεται στην ${HK()}">Να μη γραφτεί<//></span></div></li>`)}</ol>`;
  return html`<${Card} title=${'Εγγραφές και διαγραφές (' + (date === today ? 'σήμερα' : dm(date)) + ')'}>
    ${ins.length > 0 && html`<div className="field"><span className="field__label">1. Εγγραφές: μπήκαν στη δύναμη</span>${list(ins, 'inOn')}</div>`}
    ${outs.length > 0 && html`<div className="field"><span className="field__label">2. Διαγραφές: βγήκαν εκτός δύναμης</span>${list(outs, 'outOn')}</div>`}
    <p className="note" style=${{ margin: 0 }}>Γράφονται μόνα τους με τα στοιχεία του Δυναμολογίου. Ο λόγος της διαγραφής βγαίνει από τις σημειώσεις του ατόμου.</p>
  <//>`;
}
// Ενότητες της ΗΚΑΙ που ανοιγοκλείνουν (Michael, 17/10), με ό,τι μένει ίδιο κάθε μέρα: όχημα και «Προβλέπονται»
function HkaiSectionsCard() {
  const { state, run } = useStore(); const toast = useToast();
  const cur: HkaiSettings = state.settings.hkai || {};
  const vehDef = (): HkVehicle => ({ type: cur.vehReg ? '' : '1/4 τόνων', ...(cur.veh || {}) });   // από το μητρώο: το κενό είδος γεμίζει μόνο του
  const [veh, setVeh] = useState<HkVehicle>(vehDef);
  useEffect(() => { setVeh(vehDef()); }, [cur.vehReg]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [prov, setProv] = useState<Record<string, number>>(() => ({ ...(cur.prov || {}) }));
  const save = (hkai: HkaiSettings, text: string) => run({ t: 'setSettings', settings: { hkai }, text: HK() + ', ' + text }, false);
  const toggle = async (k: HkSection, on: boolean) => { if (await save(hkToggle(cur, k, on), (on ? 'άνοιξε: ' : 'έκλεισε: ') + HK_SECTIONS.find(x => x[0] === k)![1].toLowerCase())) toast({ text: (on ? 'Άνοιξε: ' : 'Έκλεισε: ') + HK_SECTIONS.find(x => x[0] === k)![1] }); };
  const num = (v: string) => (v.trim() === '' ? undefined : Math.max(0, +v || 0));
  const vehDirty = JSON.stringify(veh) !== JSON.stringify(vehDef());
  const provDirty = JSON.stringify(prov) !== JSON.stringify(cur.prov || {});
  const VF: [keyof HkVehicle, string][] = [['prov', 'Προβλέπονται'], ['kin', 'Σε κίνηση'], ['maint', 'Για συντήρηση'], ['dmg', 'Λόγω βλάβης ή ατυχήματος']];
  return html`<${Card} title="Ενότητες της ${HK()}">
    <p className="note" style=${{ marginTop: 0 }}>Κλείσε όσα ${UNIT().nom === 'Λόχος' ? 'ο Λόχος' : 'η Ίλη'} δεν συμπληρώνει (π.χ. οχήματα, αν δεν έχετε): δεν φαίνονται εδώ και δεν γράφονται στο έντυπο.</p>
    ${HK_SECTIONS.map(([k, l, help]) => html`<label key=${k} className="rule"><input type="checkbox" className="ui-check" checked=${hkOn(state.settings, k)} onChange=${(e: any) => toggle(k, e.target.checked)}/><span><b>${l}</b><small>${help}</small></span></label>`)}
    ${hkOn(state.settings, 'veh') && html`<label className="rule"><input type="checkbox" className="ui-check" checked=${!!cur.vehReg} onChange=${async (e: any) => { const on = e.target.checked; if (await save({ ...cur, vehReg: on || undefined }, on ? 'κατάσταση οχημάτων από το μητρώο' : 'κατάσταση οχημάτων με το χέρι')) toast({ text: on ? 'Η κατάσταση οχημάτων γεμίζει από το μητρώο οχημάτων' : 'Η κατάσταση οχημάτων γράφεται όπως την έχεις ορίσει εδώ' }); }}/><span><b>Από το μητρώο οχημάτων</b><small>Προβλέπονται, σε κίνηση (km ή γέμισμα τη μέρα), για συντήρηση (επισκευή ή καθυστέρηση), ακινησία και είδος βγαίνουν από την οθόνη Οχήματα. Ό,τι γράψεις παρακάτω υπερισχύει· άφησε κενό ό,τι θες να υπολογίζεται.</small></span></label>`}
    ${hkOn(state.settings, 'veh') && html`<div className="field" style=${{ marginTop: '10px' }}><span className="field__label">Όχημα (ίδιο κάθε μέρα)</span>
      <div className="settings-grid"><label className="field"><span className="field__help">Είδος</span><input className="ui-input" value=${veh.type} onChange=${(e: any) => setVeh({ ...veh, type: e.target.value })}/></label>
      ${VF.map(([k, l]) => html`<label key=${k} className="field"><span className="field__help">${l}</span><input className="ui-input" type="number" min="0" value=${veh[k] ?? ''} onChange=${(e: any) => setVeh({ ...veh, [k]: num(e.target.value) })}/></label>`)}</div>
      ${vehDirty && html`<div className="toolbar" style=${{ marginTop: '6px' }}><${Button} size="sm" onClick=${async () => { if (await save({ ...cur, veh }, 'όχημα')) toast({ text: 'Αποθηκεύτηκε το όχημα της ' + HK() }); }}>Αποθήκευση<//></div>`}</div>`}
    ${hkOn(state.settings, 'prov') && html`<div className="field" style=${{ marginTop: '10px' }}><span className="field__label">Προβλέπονται από τη σύνθεση</span>
      <div className="settings-grid">${hkRowList(state.settings.lists).map(r => html`<label key=${r} className="field"><span className="field__help">${hkRowLabel(r)}</span><input className="ui-input" type="number" min="0" placeholder="0" value=${prov[r] || ''} onChange=${(e: any) => { const n = num(e.target.value); const x = { ...prov }; if (n) x[r] = n; else delete x[r]; setProv(x); }}/></label>`)}</div>
      ${provDirty && html`<div className="toolbar" style=${{ marginTop: '6px' }}><${Button} size="sm" onClick=${async () => { if (await save({ ...cur, prov }, 'προβλέπονται')) toast({ text: 'Αποθηκεύτηκαν τα «Προβλέπονται»' }); }}>Αποθήκευση<//></div>`}</div>`}
  <//>`;
}
// 5. ΑΙΤΗΣΕΙΣ: αιτήσεις στρατιωτών της μέρας, αριθμημένες όπως θα βγουν στην ΗΚΑΙ. Όλες οι αιτήσεις περιμένουν «Εγκρίθηκε» ή
// «Απορρίφθηκε» (1/11)· η αίτηση άδειας με την έγκριση γίνεται άδεια (στην ΗΚΑΙ μένει μόνο η αίτηση). Οι παλιές χωρίς απάντηση (old) δεν μετρούν.
export const reqWaiting = (rs: PersonRequest[]) => rs.filter(isWaiting);
function RequestsCard({ date }: { date: string }) {
  const { state, run, today, undoMark } = useStore(); const toast = useToast(); const nav = useNav();
  const [edit, setEdit] = useState<Partial<PersonRequest> | null>(null);
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const sorted = (rs: PersonRequest[]) => rs.filter(r => pm.has(r.pid)).sort((a, b) => byName(pm.get(a.pid)!, pm.get(b.pid)!) || a.id.localeCompare(b.id));
  const list = useMemo(() => sorted(state.requests.filter(r => r.date === date)), [state.requests, pm, date]);   // eslint-disable-line react-hooks/exhaustive-deps
  // αιτήσεις άλλων ημερών που ακόμα δεν απαντήθηκαν, και οι παλιές χωρίς απάντηση (old) από κάτω
  const other = useMemo(() => sorted(state.requests.filter(r => r.date !== date && !r.decision)), [state.requests, pm, date]);   // eslint-disable-line react-hooks/exhaustive-deps
  const waitN = other.filter(isWaiting).length;
  const [ask, setAsk] = useState<{ r: PersonRequest; plan: StatusPlan } | null>(null);
  const del = async (r: PersonRequest) => { if (await run({ t: 'deleteRequest', id: r.id }, false)) toast({ text: 'Διαγράφηκε η αίτηση του ' + rkShort(pm.get(r.pid)!), actions: [undoMark()] }); };
  const decide = async (r: PersonRequest, ok: boolean | null, top?: boolean) => {
    if (!(await run({ t: 'decideRequest', id: r.id, ok, ...(top ? { top: true } : {}) }, false))) return;
    const who = rkShort(pm.get(r.pid)!); const what = r.leave ? 'άδεια' : 'αίτηση';
    toast({ text: ok === null ? 'Αναιρέθηκε η απόφαση για την ' + what + ' του ' + who : ok ? (r.leave ? 'Εγκρίθηκε η άδεια του ' + who + ' και μπήκε στις Άδειες.' : 'Εγκρίθηκε η αίτηση του ' + who + '.') : 'Απορρίφθηκε η αίτηση ' + (r.leave ? 'άδειας ' : '') + 'του ' + who, actions: [undoMark()] });
  };
  // «Εγκρίθηκε» σε αίτηση άδειας (Λ1, Λ2): ίδιος έλεγχος με τη Δήλωση· επικάλυψη με άλλη άδεια, υπηρεσίες που αδειάζουν ή μέρες στο παρελθόν ρωτούν πρώτα
  const approve = (r: PersonRequest) => {
    const plan = approvalPlan(state, r, today);
    if (plan && planNeedsOk(plan)) setAsk({ r, plan }); else decide(r, true);
  };
  const item = (r: PersonRequest, showDate: boolean) => { const p = pm.get(r.pid)!; const gone = r.leave && r.decision === 'ok' && !(r.sid && state.statuses.some(x => x.id === r.sid)); return html`<li key=${r.id}><div className="hk-req__row">
    <span>${showDate && html`<span className="num">${dm(r.date)} </span>`}<button type="button" className="linkish" onClick=${() => nav.openPerson(p.id)}><${RkName} p=${p}/></button> αιτείται ${upper(reqWhat(r, state.settings.lists))}.
      ${r.decision === 'ok' && html` <${Badge} tone="ok" data-tip=${r.leave ? "Έγινε άδεια· στην " + HK() + " μένει μόνο η αίτηση" : 'Εγκρίθηκε από τον Διοικητή'}>Εγκρίθηκε ${dm(r.decided!)}<//>`}${gone && html` <${Badge} tone="bad" data-tip="Η άδεια ακυρώθηκε ή διαγράφηκε μετά την έγκριση· η αίτηση έμεινε εγκεκριμένη">η άδεια ακυρώθηκε<//>`}${r.decision === 'no' && html` <${Badge} tone="bad">Απορρίφθηκε ${dm(r.decided!)}<//>`}${!r.decision && (r.old ? html` <${Badge} tone="outline" data-tip="Από πριν την έγκριση σε όλες τις αιτήσεις· δεν μετρά στις αιτήσεις που περιμένουν">χωρίς απάντηση (παλιά)<//>` : html` <${Badge} tone="warn">Περιμένει απάντηση<//>`)}</span>
    <span className="hk-req__acts">${!r.decision && html`<${Button} size="sm" onClick=${() => (r.leave ? approve(r) : decide(r, true))} data-tip=${r.leave ? "Γίνεται άδεια· στην " + HK() + " μένει μόνο η αίτηση, δεν ξαναγράφεται" : 'Ο Διοικητής ενέκρινε την αίτηση'}>Εγκρίθηκε<//><${Button} size="sm" variant="outline" onClick=${() => decide(r, false)}>Απορρίφθηκε<//>`}
      ${r.decision ? html`<${Button} size="sm" variant="ghost" onClick=${() => decide(r, null)} data-tip=${r.decision === 'ok' && r.leave ? 'Η αίτηση ξαναπεριμένει απάντηση και η άδεια βγαίνει' : 'Η αίτηση ξαναπεριμένει απάντηση'}>Αναίρεση απόφασης<//>` : html`<${Button} size="sm" variant="ghost" onClick=${() => setEdit(r)}>Αλλαγή<//>`}<${Button} size="sm" variant="ghost" onClick=${() => del(r)}>Διαγραφή<//></span></div></li>`; };
  return html`<${Card} title=${'5. Αιτήσεις (' + (date === today ? 'σήμερα' : dm(date)) + ')'} actions=${html`<${Button} size="sm" variant="outline" onClick=${() => setEdit({ date, leave: { type: 'LEAVE', from: addDays(date, 1), to: addDays(date, 1) } })}>+ Αίτηση άδειας<//><${Button} size="sm" variant="ghost" onClick=${() => setEdit({ date })}>+ Άλλη αίτηση<//>`}>
    ${list.length ? html`<ol className="hk-req">${list.map(r => item(r, false))}</ol>`
      : html`<p className="note" style=${{ margin: 0 }}>Καμία αίτηση για ${dm(date)}. Γράφονται στην ${HK()} ως «1. ΣΤΡ (ΠΖ) … : ΑΙΤΕΙΤΑΙ …». Γράφονται μία φορά· με το «Εγκρίθηκε» η άδεια μπαίνει στις Άδειες χωρίς να ξαναγραφτεί.</p>`}
    ${other.length > 0 && html`<div className="field" style=${{ marginTop: '10px' }}><span className="field__label">Αιτήσεις άλλων ημερών που περιμένουν απάντηση${waitN < other.length ? (waitN ? ' και παλιές χωρίς απάντηση' : ': μόνο παλιές χωρίς απάντηση') : ''}</span><ul className="hk-req" style=${{ listStyle: 'none', paddingLeft: 0 }}>${other.map(r => item(r, true))}</ul></div>`}
    ${edit && html`<${RequestDialog} req=${edit} onClose=${() => setEdit(null)}/>`}
    ${ask && html`<${ApproveDialog} r=${ask.r} plan=${ask.plan} onClose=${() => setAsk(null)} onGo=${(top: boolean) => { const r = ask.r; setAsk(null); decide(r, true, top); }}/>`}
  <//>`;
}
// Έγκριση αίτησης άδειας που θέλει προσοχή (Λ1, Λ2): τα ίδια μηνύματα με τη Δήλωση, και «Έγκριση παρ' όλα αυτά» / «Άκυρο»
function ApproveDialog({ r, plan, onClose, onGo }: { r: PersonRequest; plan: StatusPlan; onClose: () => void; onGo: (top: boolean) => void }) {
  const { state } = useStore(); const pm = personMap(state.people); const lv = r.leave!;
  // επικάλυψη με άλλη άδεια: ποια φαίνεται στα πλέγματα (Michael, 28/11), προεπιλογή η νέα
  const ov = plan.overlaps.filter(o => isAbsence(o.status)); const [topNew, setTopNew] = useState(true);
  const lists = state.settings.lists, mine = lv.type === 'HON' ? 'Τιμητική' : lv.kind || 'Κανονική';
  const oFrom = ov.map(o => (o.status.from > lv.from ? o.status.from : lv.from)).sort()[0], oTo = ov.map(o => (o.status.to < lv.to ? o.status.to : lv.to)).sort().reverse()[0];
  const files = plan.files.filter(f => f.fn.startsWith('Υπηρεσίες'));
  return html`<${Dialog} role="alertdialog" title=${'Έγκριση: ' + rkShort(pm.get(r.pid)!) + ', άδεια ' + (lv.from === lv.to ? dm(lv.from) : dm(lv.from) + '–' + dm(lv.to))} onClose=${onClose}
    footer=${html`<${Button} variant="outline" data-autofocus="" onClick=${onClose}>Άκυρο<//><${Button} onClick=${() => onGo(ov.length > 0 && topNew)}>Έγκριση παρ' όλα αυτά<//>`}>
    ${plan.overlaps.length > 0 && html`<${Alert} tone="warn"><span>${plan.overlaps.map((o, i) => html`<span key=${i}>${i > 0 && html`<br/>`}<b><${RkName} p=${pm.get(o.pid)!}/></b> έχει ήδη ${statusLbl(o.status, state.settings.lists)} ${dm(o.status.from)}–${dm(o.status.to)}. Αν εγκριθεί, θα έχει δύο άδειες μαζί· στην ${HK()} θα μετρά μόνο η μία.</span>`)}</span><//>`}
    ${ov.length > 0 && html`<${OverlapPick} range=${oFrom === oTo ? dm(oFrom) : dm(oFrom) + '–' + dm(oTo)} value=${topNew ? 'new' : 'old'} onChange=${(k: string) => setTopNew(k === 'new')} opts=${[
      { key: 'new', title: 'Η νέα: ' + mine, sub: 'Ημερολόγιο κωλυομένων, Έλεγχος υπηρεσιών, Δυναμολόγιο αξιολόγησης, στήλη της ' + HK() + ', Δύναμη και Σήμερα' },
      { key: 'old', title: (ov.length > 1 ? 'Οι παλιές' : 'Η παλιά') + ': ' + [...new Set(ov.map(o => statusLbl(o.status, lists)))].join(', '), sub: 'Η νέα φαίνεται μόνο στις μέρες που δεν επικαλύπτονται' }]}/>`}
    ${files.length > 0 && html`<${ChangePlanList} plan=${{ files }}/>`}
    <span className="note">Με την έγκριση γίνεται άδεια· στην ${HK()} μένει μόνο η αίτηση.</span>
  <//>`;
}
// Νέα αίτηση ή αλλαγή: από την ΗΚΑΙ ή από την καρτέλα του ατόμου (req.pid). Άδεια: είδος και από πότε έως πότε, με αιτιολόγηση.
const HON = 'Τιμητική';
export function RequestDialog({ req, onClose }: { req: Partial<PersonRequest>; onClose: () => void }) {
  const { state, run, today, undoMark } = useStore(); const toast = useToast();
  const kinds = [...listOf(state.settings.lists, 'leaveKinds'), HON];
  const lv0 = req.leave; const next = addDays(req.date || today, 1);
  const pre0 = !!lv0?.leaveFrom && lv0.leaveFrom > lv0.from;   // αίτηση με προαναχώρηση: «Από» = η επίσημη μέρα
  const [f, setF] = useState({ pid: req.pid ?? null as number | null, date: req.date || today, text: req.text || '', isLeave: !!lv0, kind: lv0?.type === 'HON' ? HON : lv0?.kind || kinds[0], from: (pre0 ? lv0!.leaveFrom : lv0?.from) || next, to: lv0?.to || next, fromTime: pre0 ? '' : lv0?.fromTime || '', toTime: lv0?.toTime || '', dest: lv0?.dest || '', pre: pre0, preDate: (pre0 ? lv0!.from : '') as string, preTime: (pre0 ? lv0!.fromTime || '' : '') as string });
  const [f0] = useState(() => JSON.stringify(f)); const dirty = JSON.stringify(f) !== f0;
  const p = f.pid != null ? personMap(state.people).get(f.pid) : undefined;
  const text = reqText(f.text);
  // ώρες προαιρετικές: γράφονται στην αίτηση μόνο αν μπήκαν (και διαβάζονται)
  const preOn = f.isLeave && f.pre && !!f.preDate && f.preDate < f.from;
  const ft = normTime(f.pre && f.isLeave ? f.preTime : f.fromTime), tt = normTime(f.toTime);
  const tms = { ...(ft ? { fromTime: ft } : {}), ...(tt ? { toTime: tt } : {}) };
  const leave: LeaveAsk | undefined = f.isLeave ? { type: f.kind === HON ? 'HON' : 'LEAVE', ...(f.kind === HON ? {} : { kind: f.kind }), from: preOn ? f.preDate : f.from, to: f.to, ...tms, ...(preOn ? { leaveFrom: f.from } : {}), ...(f.dest.trim() ? { dest: f.dest.trim() } : {}) } : undefined;
  const preBad = f.isLeave && f.pre && (!f.preDate || f.preDate >= f.from || daysBetween(f.preDate, f.from) - 1 > 3);
  const ok = !!p && (f.isLeave || !!text) && (!f.isLeave || (ft != null && tt != null && !preBad));
  const miss = ok ? '' : !p ? 'Λείπει: Στρατιώτης' : !f.isLeave ? 'Λείπει: Τι αιτείται' : preBad ? 'Η προαναχώρηση πρέπει να είναι ως 3 μέρες πριν από την πρώτη μέρα' : 'Μια ώρα δεν είναι σωστή (π.χ. 14:00)';
  const save = async () => {
    if (!ok) return;
    const body = { pid: p!.id, date: f.date, text, ...(leave ? { leave } : {}) };
    const cmd = req.id ? { t: 'updateRequest' as const, req: { id: req.id, ...body } } : { t: 'addRequest' as const, req: body };
    if (await run(cmd, false)) { onClose(); toast({ text: (req.id ? 'Άλλαξε η αίτηση: ' : 'Αίτηση για την ' + HK() + ' ' + dm(f.date) + ': ') + rkShort(p!), actions: [undoMark()] }); }
  };
  const line = p && ok ? 'Στην ' + HK() + ': «' + upper(hkWho(p) + ': αιτείται ' + reqWhat({ id: '', pid: p.id, date: f.date, text, leave }, state.settings.lists)) + '.»' : '';
  return html`<${Dialog} title=${req.id ? 'Αλλαγή αίτησης' : f.isLeave ? 'Αίτηση άδειας' : 'Νέα αίτηση'} description="Γράφεται στην ${HK()} της ημέρας, στο «5. ΑΙΤΗΣΕΙΣ»." onClose=${onClose} dirty=${dirty && 'Η αίτηση δεν αποθηκεύτηκε. Αν κλείσεις, χάνεται.'}
    footer=${html`<${Why} text=${miss}/><${Button} variant="outline" onClick=${onClose}>Άκυρο<//><${Button} disabled=${!ok} why=${miss} onClick=${save}>Αποθήκευση<//>`}>
    <div className="field"><span className="field__label">Τι αιτείται</span><${Segmented} value=${f.isLeave ? 'leave' : 'other'} onChange=${(v: string) => setF({ ...f, isLeave: v === 'leave' })} items=${[{ value: 'leave', label: 'Άδεια' }, { value: 'other', label: 'Κάτι άλλο' }]}/></div>
    <div className="field"><label className="field__label" htmlFor="rq-p">Ποιος</label>
      ${p ? html`<div className="field-row"><b><${RkName} p=${p} fn=${fullName}/></b>${!req.pid && html`<${Button} size="sm" variant="ghost" onClick=${() => setF({ ...f, pid: null })}>Άλλος<//>`}</div>`
        : html`<${PersonPicker} id="rq-p" autoFocus=${true} onChange=${(pid: number) => setF({ ...f, pid })}/>`}</div>
    <div className="field"><label className="field__label" htmlFor="rq-d">Ημερομηνία ${HK()}</label><${DateField} id="rq-d" className="ui-input" value=${f.date} onChange=${(e: any) => e.target.value && setF({ ...f, date: e.target.value })}/></div>
    ${f.isLeave && html`<div className="field"><label className="field__label" htmlFor="rq-k">Είδος άδειας</label><${Select} id="rq-k" className="ui-input" value=${f.kind} onChange=${(e: any) => setF({ ...f, kind: e.target.value })}>${kinds.map(k => html`<option key=${k} value=${k}>${k}</option>`)}<//></div>
      <${DateRangeField} from=${f.from} to=${f.to} onChange=${(from: string, to: string) => setF({ ...f, from, to })}/>
      <div className="field"><div className="field-row">
        ${f.pre ? html`<div className="field"><span className="field__label">Ώρα αναχώρησης</span><span className="ui-input ui-input--static">—</span><span className="field__help">με προαναχώρηση: η ώρα μπαίνει κάτω</span></div>`
          : html`<${TimeField} id="rq-out" label="Ώρα αναχώρησης" value=${f.fromTime} onChange=${(v: string) => setF({ ...f, fromTime: v })} help=${'Προαιρετικό · ' + dow(f.from) + ' ' + dm(f.from)}/>`}
        <${TimeField} id="rq-in" label="Ώρα επιστροφής" value=${f.toTime} onChange=${(v: string) => setF({ ...f, toTime: v })} help=${'Προαιρετικό · ' + dow(f.to) + ' ' + dm(f.to)}/>
      </div><span className="field__help">Αν μπουν, γράφονται στην αίτηση της ${HK()} και περνούν στην άδεια με το «Εγκρίθηκε». Κενές = ολόκληρες μέρες.</span></div>
      <${PreField} id="rqpre" first=${f.from} to=${f.to} on=${f.pre} date=${f.preDate} time=${f.preTime} onChange=${(patch: P) => setF({ ...f, ...patch })}/>
      <div className="field"><label className="field__label" htmlFor="rq-dest">Κατεύθυνση (προαιρετικό)</label><input id="rq-dest" className="ui-input" placeholder="π.χ. Κόρινθος" value=${f.dest} onChange=${(e: any) => setF({ ...f, dest: e.target.value })}/><span className="field__help">${destNote({ type: f.kind === HON ? 'HON' : 'LEAVE', kind: f.kind === HON ? undefined : f.kind }, f.dest, state.settings.lists)}</span></div>`}
    <div className="field"><label className="field__label" htmlFor="rq-t">${f.isLeave ? 'Αιτιολόγηση (προαιρετικό)' : 'Αιτείται'}</label><input id="rq-t" className="ui-input" placeholder=${f.isLeave ? 'π.χ. για οικογενειακούς λόγους' : 'π.χ. μετάθεση στην 2η ΕΠΧΙΑ'} value=${f.text} data-autofocus=${p ? '' : undefined} onChange=${(e: any) => setF({ ...f, text: e.target.value })} onKeyDown=${(e: any) => { if (e.key === 'Enter') { e.preventDefault(); save(); } }}/>
      <span className="field__help">${line || (f.isLeave ? 'Γράφεται μία φορά, στις αιτήσεις. Όταν εγκριθεί, γίνεται άδεια χωρίς να ξαναγραφτεί στην ' + HK() + '.' : 'Γράψε μόνο το τι ζητά· το «αιτείται» και η τελεία μπαίνουν μόνα τους.')}</span></div>
  <//>`;
}

const SRC: Record<string, [string, string]> = { app: ['Εφαρμογή', 'outline'], excel: ['Excel', 'info'], import: ['Εισαγωγή', 'ey'], auto: ['Αυτόματα', 'ok'] };
const HISTORY_PAGE = 60;
export function HistoryScreen() {
  const { audit, today, undo } = useStore();
  const last = audit.find(x => x.undoable && !x.undone);
  // αναζήτηση σε ενέργειες και αρχεία (π.χ. ένα επώνυμο), και φίλτρο ανά πηγή
  const [q, setQ] = useState(''); const dq = useDeferredValue(q); const [src, setSrc] = useState('all');
  const list = useMemo(() => { const n = normGreek(dq.trim()); return audit.filter(e => (src === 'all' || e.source === src) && (!n || normGreek(e.text + ' ' + e.files.join(' ')).includes(n))); }, [audit, dq, src]);
  // 300 γραμμές είναι πάνω από 2.000 στοιχεία στη σελίδα: πρώτα οι 60 πιο πρόσφατες, οι άλλες με κουμπί
  const [more, setMore] = useState(0); useEffect(() => setMore(0), [dq, src]);
  const shown = list.slice(0, HISTORY_PAGE * (more + 1));
  return html`<div>
    <${PageHeader} title="Ιστορικό" sub="Κάθε ενέργεια, από πού έγινε και ποια έντυπα αφορά. Η αναίρεση γίνεται από την πιο πρόσφατη προς τα πίσω."/>
    ${audit.length > 0 && html`<div className="toolbar"><input type="search" className="ui-input" aria-label="Αναζήτηση στο ιστορικό" placeholder="Επώνυμο, ενέργεια ή αρχείο (χωρίς τόνους) · Ctrl+F" value=${q} onChange=${(e: any) => setQ(e.target.value)}/>
      <${Segmented} small=${true} value=${src} onChange=${setSrc} items=${[{ value: 'all', label: 'Όλα' }, ...Object.keys(SRC).filter(k => audit.some(e => e.source === k)).map(k => ({ value: k, label: SRC[k][0] }))]}/>
      <${ActiveFilter} parts=${[src !== 'all' && SRC[src][0], dq && '«' + dq + '»']} onClear=${() => { setQ(''); setSrc('all'); }}/><span className="toolbar__count">${list.length} από ${audit.length}</span></div>`}
    <div className="ui-card">${audit.length && !list.length ? html`<div className="empty">Καμία ενέργεια δεν ταιριάζει.</div>` : audit.length ? html`<ul className="log">${shown.map(e => html`<li key=${e.id} className=${e.undone ? 'is-undone' : ''}>
      <span className="log__time">${e.day === today ? 'Σήμερα' : dm(e.day)}<br/>${e.at}</span>
      <div><${FillText} text=${e.text} day=${e.day} bold=${true} after=${html`<${Badge} tone=${SRC[e.source][1]}>${SRC[e.source][0]}<//>${e.undone && html` <${Badge}>Αναιρέθηκε<//>`}`}/><div className="log__files">${e.files.join(' · ')}</div></div>
      ${e === last ? html`<${Button} size="sm" variant="outline" onClick=${() => undo(e.id)}>Αναίρεση<//>` : null}
    </li>`)}</ul>${shown.length < list.length && html`<div className="toolbar" style=${{ justifyContent: 'center', margin: '8px 0' }}><${Button} variant="outline" size="sm" onClick=${() => setMore(m => m + 1)}>Δείξε παλιότερες (${list.length - shown.length})<//></div>`}` : html`<div className="empty">Δεν έχει γίνει ακόμα καμία ενέργεια.</div>`}</div>
  </div>`;
}

export function CommandPalette({ onClose }: P) {
  const { state, today, tomorrow } = useStore(); const nav = useNav(); const usb = useUsbCopy();
  const [q, setQ] = useState(''); const [sel, setSel] = useState(0); const dq = useDeferredValue(q);
  const ACTIONS = [
    { t: 'Εξοδούχοι σήμερα', k: 'ΕΞΟΔΟΥΧΟΙ ΕΞΟΔΟΣ ΔΝ ΔΙΑΝΥΚΤΕΡΕΥΣΗ ΠΑΡΑΜΕΝΟΝΤΕΣ', v: 'outs', fn: () => nav.go('outs', { outDate: today }) },
    { t: 'Υπηρεσίες αύριο', k: 'ΥΠΗΡΕΣΙΕΣ ΦΡΟΥΡΑ ΘΑΛΑΜΟΦΥΛΑΚΕΣ ΜΑΓΕΙΡΕΙΑ ΛΥ', v: 'guard', fn: () => nav.go('guard', { guardDate: tomorrow }) },
    { t: HK() + ' σήμερα', k: HK() + ' ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΚΑΤΑΣΤΑΣΗ', v: 'hkai', fn: () => nav.go('hkai', { hkaiDate: today }) },
    { t: 'Δήλωσε ιατρικό (ΕΑ, ΕΑΡΒ, ΕΥ, ΕΟ, ΝΟΣ)', k: 'ΙΑΤΡΙΚΑ ΕΑ ΕΑΡΒ ΑΡΒΥΛΩΝ ΕΥ ΕΟ ΝΟΣ', fn: () => nav.declare({ cat: 'med', from: today, to: addDays(today, 2) }) },
    { t: 'Νέα ποινή (αίτηση στην ' + HK() + ')', k: 'ΠΟΙΝΗ ΤΙΜΩΡΗΜΕΝΟΣ ΚΡΑΤΗΣΗ ΠΕΡΙΟΡΙΣΜΟΣ', fn: () => nav.declare({ cat: 'pun', from: today, to: addDays(today, 4) }) },
    { t: 'Ιατρικά', k: 'ΙΑΤΡΙΚΑ ΕΥ ΕΑ ΕΟ ΣΤΕΠ ΛΗΞΗ', v: 'records', fn: () => nav.go('records', { recTab: 'med' }) },
    { t: HK() + ' › Ποινές', k: 'ΠΟΙΝΕΣ ΤΙΜΩΡΗΜΕΝΟΙ ΣΤΕΡΗΣΗ ΚΡΑΤΗΣΗ', v: 'hkai', tab: 'hkai.pun', fn: () => nav.go('hkai', { hkTab: 'pun' }) },
    { t: HK() + ' › Άδειες', k: 'ΑΔΕΙΕΣ ΤΙΜΗΤΙΚΗ ΑΝΑΡΡΩΤΙΚΗ ΕΠΙΣΤΡΟΦΗ', v: 'hkai', tab: 'hkai.leave', fn: () => nav.go('hkai', { hkTab: 'leave' }) },
    { t: HK() + ' › Αιτήσεις', k: 'ΑΙΤΗΣΕΙΣ ΑΙΤΗΣΗ ΑΔΕΙΑΣ ΕΓΚΡΙΣΗ', v: 'hkai', tab: 'hkai.req', fn: () => nav.go('hkai', { hkTab: 'req' }) },
    { t: 'Δώσε άδεια', k: 'ΑΔΕΙΑ', fn: () => nav.declare({ cat: 'abs' }) },
    { t: 'Δύναμη σήμερα', k: 'ΔΥΝΑΜΗ ΚΑΤΑΣΤΑΣΗ', v: 'strength', fn: () => nav.go('strength', { strengthDate: today }) },
    { t: 'Εισαγωγή Δυναμολογίου', k: 'ΕΙΣΑΓΩΓΗ ΔΥΝΑΜΟΛΟΓΙΟ ΕΣΣΟ EXCEL', fn: () => nav.go('templates', { tab: 'import' }) },
    { t: 'Αρχεία Excel (από πού διαβάζει, πού γράφει)', k: 'ΑΡΧΕΙΑ EXCEL ΦΥΛΛΟ ΣΤΗΛΕΣ ΑΝΤΙΣΤΟΙΧΙΣΗ ΠΗΓΕΣ', fn: () => nav.go('templates', { tab: 'files' }) },
    { t: 'Ιστορικό ενεργειών', k: 'ΙΣΤΟΡΙΚΟ ΑΝΑΙΡΕΣΗ', fn: () => nav.go('history') },
    { t: 'Νέα σημείωση (Ctrl+Shift+N)', k: 'ΝΕΑ ΣΗΜΕΙΩΣΗ ΣΗΜΕΙΩΣΕΙΣ ΧΑΡΤΑΚΙ ΥΠΕΝΘΥΜΙΣΗ ΘΥΜΗΣΟΥ', fn: () => nav.note({}) },
    { t: 'Σημειώσεις', k: 'ΣΗΜΕΙΩΣΕΙΣ ΧΑΡΤΑΚΙΑ ΥΠΕΝΘΥΜΙΣΕΙΣ', v: 'notes', fn: () => nav.go('notes') },
    { t: 'Σημειώσεις › Υπενθυμίσεις', k: 'ΣΗΜΕΙΩΣΕΙΣ ΥΠΕΝΘΥΜΙΣΕΙΣ ΥΠΕΝΘΥΜΙΣΗ ΣΗΜΕΡΑ', v: 'notes', fn: () => nav.go('notes', { nfilter: 'rem' }) },
    { t: 'Οδηγός χρήσης (πώς δουλεύει, τι επηρεάζει τι)', k: 'ΟΔΗΓΟΣ ΟΔΗΓΙΕΣ ΒΟΗΘΕΙΑ ΣΧΕΤΙΚΑ ΕΚΔΟΣΗ HELP ABOUT ΠΩΣ', fn: () => nav.go('guide') },
    { t: 'Έντυπα (δικά σου Excel)', k: 'ΕΝΤΥΠΑ ΕΝΤΥΠΟ ΠΡΟΤΥΠΑ ΠΡΟΤΥΠΟ ΚΑΤΑΣΤΑΣΗ ΟΝΟΜΑΣΤΙΚΗ ΠΑΡΟΥΣΙΟΛΟΓΙΟ ΤΥΧΑΙΑ ΑΓΓΑΡΕΙΑ EXCEL', v: 'reports', fn: () => nav.go('reports') },
    ...(state.settings.reports || []).map(r => ({ t: 'Βγάλε: ' + r.name, k: 'ΕΝΤΥΠΟ ΕΝΤΥΠΑ ΒΓΑΛΕ ' + norm(r.name), v: 'reports', fn: () => nav.go('reports', { repRun: r.id }) })),
    { t: 'Αντίγραφο σε USB', k: 'ΑΝΤΙΓΡΑΦΟ USB BACKUP ΑΣΦΑΛΕΙΑ', fn: () => usb() },
    { t: 'Νέα ΕΣΣΟ / Επαναφορά ΕΣΣΟ', k: 'ΝΕΑ ΕΣΣΟ ΣΕΙΡΑ ΑΡΧΕΙΟ ΕΠΑΝΑΦΟΡΑ RESTORE', fn: () => nav.go('templates', { tab: 'esso' }) },
    { t: 'Επαναφορά από αντίγραφο', k: 'ΕΠΑΝΑΦΟΡΑ ΑΝΤΙΓΡΑΦΟ BACKUP', fn: () => nav.go('templates', { tab: 'backup' }) },
    { t: 'Διάγνωση (μνήμη, ταχύτητα)', k: 'ΔΙΑΓΝΩΣΗ ΜΝΗΜΗ ΤΑΧΥΤΗΤΑ GPU', fn: () => nav.go('diag') },
    { t: 'Ρυθμίσεις', k: 'ΡΥΘΜΙΣΕΙΣ ΜΟΝΑΔΑ ΚΕΦΑΛΙΔΑ ΣΤΕΛΕΧΗ', fn: () => nav.go('templates', { tab: 'unit' }) },
    { t: 'Θάλαμοι και ουλαμοί', k: 'ΘΑΛΑΜΟΙ ΟΥΛΑΜΟΙ ΟΥΛΑΜΟΣ ΕΞΟΔΟΣ ΣΑΒΒΑΤΟ ΚΥΡΙΑΚΗ', fn: () => nav.go('templates', { tab: 'rooms' }) },
    { t: 'Τίτλος και λογότυπο', k: 'ΤΙΤΛΟΣ ΛΟΓΟΤΥΠΟ LOGO ΕΜΦΑΝΙΣΗ ΒΑΘΜΟΣ', fn: () => nav.go('templates', { tab: 'look' }) },
    { t: 'Ρυθμίσεις › Υπηρεσίες και αργίες', k: 'ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΕΣ ΑΡΓΙΕΣ ΒΑΡΔΙΕΣ ΣΙ Σ.Ι. ΠΟΙΟΣ ΚΑΝΕΙ ΤΙ', fn: () => nav.go('templates', { tab: 'duty' }) },
    { t: 'Ρυθμίσεις › Λίστες', k: 'ΛΙΣΤΕΣ ΒΑΘΜΟΙ ΙΑΤΡΙΚΑ ΠΟΙΝΕΣ ΑΔΕΙΕΣ', fn: () => nav.go('templates', { tab: 'lists' }) },
    { t: 'Οθόνες και καρτέλες', k: 'ΟΘΟΝΕΣ ΚΑΡΤΕΛΕΣ ΚΡΥΨΕ ΚΡΥΦΕΣ ΜΕΝΟΥ ΑΠΟΚΡΥΨΗ ΕΜΦΑΝΙΣΗ ΑΝΟΙΞΕ ΟΛΕΣ', fn: () => nav.go('templates', { tab: 'screens' }) },
    { t: 'Ρυθμίσεις › Εμφάνιση', k: 'ΕΜΦΑΝΙΣΗ ΘΕΜΑ ΣΚΟΤΕΙΝΟ ΠΥΚΝΟΤΗΤΑ', fn: () => nav.go('templates', { tab: 'look' }) },
    // όλες οι οθόνες, οι καρτέλες, τα «+ Νέο…» και οι ενότητες των Ρυθμίσεων (UX Μ8, 22/10: πριν, το «εκτ» δεν έβρισκε τίποτα)
    { t: 'Σήμερα', k: 'ΣΗΜΕΡΑ ΑΡΧΙΚΗ ΑΠΟΝΤΕΣ ΛΗΓΟΥΝ ΓΥΡΙΖΟΥΝ', v: 'home', fn: () => nav.go('home') },
    { t: 'Στρατιώτες', k: 'ΔΥΝΑΜΟΛΟΓΙΟ ΣΤΡΑΤΙΩΤΕΣ ΠΡΟΣΩΠΙΚΟ ΛΙΣΤΑ', v: 'people', fn: () => nav.go('people') },
    { t: 'Νέος στρατιώτης', k: 'ΝΕΟΣ ΣΤΡΑΤΙΩΤΗΣ ΠΡΟΣΘΗΚΗ ΚΑΤΑΤΑΞΗ', v: 'people', fn: () => nav.go('people', { quickAdd: 'one' }) },
    { t: 'Γρήγορη εισαγωγή στρατιωτών (πολλοί μαζί)', k: 'ΓΡΗΓΟΡΗ ΕΙΣΑΓΩΓΗ ΠΟΛΛΟΙ ΣΤΡΑΤΙΩΤΕΣ ΕΠΙΚΟΛΛΗΣΗ ΝΕΑ ΕΣΣΟ', v: 'people', fn: () => nav.go('people', { quickAdd: 'many' }) },
    { t: 'Εκτός δύναμης (Στρατιώτες)', k: 'ΕΚΤΟΣ ΔΥΝΑΜΗΣ ΔΙΑΓΡΑΦΕΣ ΑΠΟΛΥΣΗ ΜΕΤΑΘΕΣΗ ΜΕΤΑΚΙΝΗΣΗ', v: 'people', fn: () => nav.go('people', { filter: 'inactive' }) },
    { t: 'Στελέχη', k: 'ΣΤΕΛΕΧΗ ΥΠΑΞΙΩΜΑΤΙΚΟΙ ΑΞΙΩΜΑΤΙΚΟΙ ΕΠΟΠ ΟΒΑ ΔΥΝΑΜΙΚΟ', v: 'cadre', fn: () => nav.go('cadre') },
    { t: 'Υπηρεσίες › Έλεγχος υπηρεσιών', k: 'ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ ΣΕΙΡΑ ΔΙΚΑΙΟΣΥΝΗΣ ΜΗΝΙΑΙΟ ΠΛΕΓΜΑ', v: 'guard', tab: 'guard.check', fn: () => nav.go('guard', { gopen: 'check' }) },
    { t: 'Υπηρεσίες › Υπηρεσίες με το χέρι', k: 'ΥΠΗΡΕΣΙΕΣ ΜΕ ΤΟ ΧΕΡΙ ΜΗΝΑ ΑΡΙΘΜΟΣ ΣΥΝΟΛΟ ΓΡΑΨΕ ΕΛΕΓΧΟΣ ΥΠΗΡΕΣΙΩΝ', v: 'guard', tab: 'guard.check', fn: () => nav.go('guard', { gopen: 'hand' }) },
    { t: 'Υπηρεσίες › Εξαιρέσεις', k: 'ΕΞΑΙΡΕΣΕΙΣ ΕΞΑΙΡΕΣΗ ΥΠΗΡΕΣΙΑ ΕΦΑΠΑΞ ΜΗΝ ΜΠΕΙ ΣΚ ΑΠΟ ΕΩΣ ΑΙΤΙΟΛΟΓΙΑ', v: 'guard', tab: 'guard.skips', fn: () => nav.go('guard', { gopen: 'skips' }) },
    { t: 'Υπηρεσίες › Ποιος κάνει τι', k: 'ΠΟΙΟΣ ΚΑΝΕΙ ΤΙ ΠΙΝΑΚΑΣ ΥΠΗΡΕΣΙΕΣ ΑΝΑ ΑΤΟΜΟ', v: 'guard', tab: 'guard.who', fn: () => nav.go('guard', { gopen: 'who' }) },
    { t: 'Κανόνες υπηρεσιών', k: 'ΚΑΝΟΝΕΣ ΥΠΗΡΕΣΙΩΝ ΑΝΑΠΑΥΣΗ ΟΡΙΑ ΣΕΙΡΑ ΔΙΚΑΙΟΣΥΝΗΣ ΑΥΣΤΗΡΑ ΑΟΠΛΟΙ', v: 'guard', fn: () => nav.go('guard', { gopen: 'rules' }) },
    { t: 'Εξοδούχοι αύριο', k: 'ΕΞΟΔΟΥΧΟΙ ΑΥΡΙΟ ΕΞΟΔΟΣ', v: 'outs', fn: () => nav.go('outs', { outDate: tomorrow }) },
    { t: 'Ιατρικά που έληξαν', k: 'ΙΑΤΡΙΚΑ ΕΛΗΞΑΝ ΛΗΞΗ', v: 'records', fn: () => nav.go('records', { recTab: 'expired' }) },
    { t: HK() + ' (η αναφορά)', k: HK() + ' ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΕΚΤΥΠΩΣΗ ΜΠΡΟΣΤΙΝΟ ΠΙΣΩ', v: 'hkai', tab: 'hkai.hkai', fn: () => nav.go('hkai', { hkTab: 'hkai' }) },
    { t: 'Οχήματα', k: 'ΟΧΗΜΑΤΑ ΟΧΗΜΑ ΠΙΝΑΚΙΔΑ ΚΑΥΣΙΜΑ ΓΕΜΙΣΜΑ ΧΙΛΙΟΜΕΤΡΑ ΣΥΝΤΗΡΗΣΗ ΑΚΙΝΗΣΙΑ ΟΔΗΓΟΣ', v: 'vehicles', fn: () => nav.go('vehicles') },
    { t: 'Οπλισμός', k: 'ΟΠΛΙΣΜΟΣ ΟΠΛΑ ΟΠΛΟ ΟΠΛΟΣΤΑΣΙΟ ΤΥΦΕΚΙΟ', v: 'weapons', fn: () => nav.go('weapons') },
    { t: 'Οπλισμός › Μητρώο οπλισμού και υλικού', k: 'ΜΗΤΡΩΟ ΜΗΤΡΩΟΥ ΟΠΛΙΣΜΟΥ ΥΛΙΚΟΥ ΥΛΙΚΟ ΣΥΝΤΗΡΗΣΗ ΧΡΕΩΣΗ ΟΠΛΑ', v: 'weapons', tab: 'weapons.mitroo', fn: () => nav.go('weapons', { wtab: 'mitroo' }) },
    { t: 'Οπλισμός › Υλικό', k: 'ΥΛΙΚΟ ΔΙΟΠΤΡΕΣ ΑΣΥΡΜΑΤΟΙ ΙΜΑΤΙΣΜΟΣ ΧΡΕΩΣΗ ΠΟΣΟΤΗΤΑ ΣΕΙΡΙΑΚΟΣ', v: 'weapons', tab: 'weapons.yliko', fn: () => nav.go('weapons', { wtab: 'yliko' }) },
    { t: 'Στελέχη › Υπηρεσίες στελεχών (πρόγραμμα μήνα)', k: 'ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ ΠΡΟΓΡΑΜΜΑ ΜΗΝΑ ΑΥΔΜ ΠΥΛΗ ΦΥΛΑΚΙΟ ΟΜΑΔΕΣ ΟΡΙΑ', v: 'cadre', tab: 'cadre.duty', fn: () => nav.go('cadre', { cview: 'duty' }) },
    { t: 'Στελέχη › Πρόγραμμα αδειών', k: 'ΠΡΟΓΡΑΜΜΑ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ ΑΔΕΙΕΣ ΑΠΑΛΛΑΓΕΣ ΜΗΝΑΣ', v: 'cadre', tab: 'cadre.plan', fn: () => nav.go('cadre', { cview: 'plan' }) },
    { t: 'Ρυθμίσεις › Άδειες και απαλλαγές στελεχών', k: 'ΑΔΕΙΕΣ ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ ΥΠΟΛΟΙΠΟ ΚΑΝΟΝΙΚΗ ΑΜΔ ΚΑΡΤΕΛΑ', fn: () => nav.go('templates', { tab: 'unit' }) },
    { t: 'Ρυθμίσεις › Υπηρεσίες στελεχών', k: 'ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ ΟΜΑΔΕΣ ΑΥΔΜ ΟΡΙΑ ΑΝΑΠΑΥΣΗ ΠΡΟΓΡΑΜΜΑ', fn: () => nav.go('templates', { tab: 'cadreDuty' }) },
    { t: 'Ρυθμίσεις › Μητρώο οπλισμού και υλικού', k: 'ΜΗΤΡΩΟ ΚΑΤΗΓΟΡΙΕΣ ΤΥΠΟΙ ΟΠΛΙΣΜΟΥ ΥΛΙΚΟΥ ΟΧΗΜΑΤΩΝ ΟΧΗΜΑΤΑ ΟΧΗΜΑ ΚΑΥΣΙΜΑ ΘΕΣΕΙΣ ΛΕΞΕΙΣ', fn: () => nav.go('templates', { tab: 'assets' }) },
    { t: 'Ρυθμίσεις › Επικεφαλίδες εγγράφων', k: 'ΕΠΙΚΕΦΑΛΙΔΕΣ ΕΓΓΡΑΦΩΝ ΕΠΙΚΕΦΑΛΙΔΑ ΛΟΓΟΤΥΠΟ ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ΕΝΤΥΠΑ', fn: () => nav.go('templates', { tab: 'heads' }) },
    { t: 'Ρυθμίσεις › Ονόματα αρχείων', k: 'ΟΝΟΜΑΤΑ ΑΡΧΕΙΩΝ ΟΝΟΜΑ ΑΡΧΕΙΟΥ ΗΜΕΡΟΜΗΝΙΑ ΜΟΡΦΗ ΣΥΜΒΑΣΗ', fn: () => nav.go('templates', { tab: 'names' }) },
    { t: 'Ρυθμίσεις › Δικές μου στήλες ' + HK(), k: 'ΔΙΚΕΣ ΜΟΥ ΣΤΗΛΕΣ ΣΤΗΛΗ ' + HK() + ' ΚΩΛΥΟΜΕΝΟΙ ΑΠΟΝΤΕΣ ΝΕΑ ΣΤΗΛΗ', fn: () => nav.go('templates', { tab: 'unit' }) },
    { t: 'Αρχεία Excel › Αντιστοίχιση προτύπου', k: 'ΑΝΤΙΣΤΟΙΧΙΣΗ ΠΡΟΤΥΠΟΥ ΑΛΛΗΣ ΜΟΝΑΔΑΣ ΣΤΗΛΕΣ ΕΝΤΥΠΟ ' + HK() + ' ΠΡΟΣΑΡΜΟΓΗ', fn: () => nav.go('templates', { tab: 'files' }) },
    { t: 'Ρυθμίσεις › Κινήσεις δύναμης (ΕΣΣΟ και κινήσεις)', k: 'ΚΙΝΗΣΕΙΣ ΔΥΝΑΜΗΣ ΑΠΟΛΥΣΗ ΕΣΣΟ ΜΕΤΑΘΕΣΗ ΠΡΟΓΡΑΜΜΑΤΙΣΜΕΝΕΣ ΑΚΥΡΩΣΗ', fn: () => nav.go('templates', { tab: 'esso' }) },
    { t: 'Οπλισμός › Κινήσεις', k: 'ΚΙΝΗΣΕΙΣ ΟΠΛΩΝ ΕΝΤΟΣ ΕΚΤΟΣ ΧΡΕΩΣΗ', v: 'weapons', tab: 'weapons.moves', fn: () => nav.go('weapons', { wtab: 'moves' }) },
    { t: 'Έξοδος όπλων…', k: 'ΕΞΟΔΟΣ ΟΠΛΩΝ ΟΠΛΙΣΜΟΣ ΕΚΤΟΣ ΒΓΑΛΕ ΟΠΛΑ ΣΑΡΩΣΗ ΘΕΣΗ ΑΡΙΘΜΟΣ ΟΠΛΟΥ', v: 'weapons', tab: 'weapons.weapons', fn: () => nav.go('weapons', { wtab: 'weapons', wfocus: 'scan' }) },
    { t: 'Είσοδος όλων…', k: 'ΕΙΣΟΔΟΣ ΟΠΛΩΝ ΟΛΩΝ ΟΠΛΙΣΜΟΣ ΕΝΤΟΣ ΕΠΙΣΤΡΟΦΗ ΟΠΛΑ ΚΙΝΗΣΕΙΣ ΕΚΤΟΣ ΤΩΡΑ', v: 'weapons', tab: 'weapons.moves', fn: () => nav.go('weapons', { wtab: 'moves', wmoves: 'open', wmreason: undefined, wfocus: 'in' }) },
    { t: 'Εκτύπωση (ΦΡΟΥΡΑ, ' + HK() + ', Εξοδούχοι, Έντυπα)', k: 'ΕΚΤΥΠΩΣΗ ΕΚΤΥΠΩΣΕ ΤΥΠΩΣΕ ΧΑΡΤΙ ΕΚΤΥΠΩΤΗΣ PDF PRINT ΣΕΛΙΔΕΣ', v: 'reports', fn: () => nav.go('reports') },
    { t: 'Τα έντυπά μου', k: 'ΤΑ ΕΝΤΥΠΑ ΜΟΥ ΔΙΚΑ ΜΟΥ ΑΠΟΘΗΚΕΥΜΕΝΑ', v: 'reports', fn: () => nav.go('reports', { repTab: undefined }) },
    { t: 'Ρυθμίσεις › Μονάδα και έντυπα', k: 'ΜΟΝΑΔΑ ΚΕΦΑΛΙΔΑ ΙΛΗ ΛΟΧΟΣ ΔΙΟΙΚΗΤΗΣ ΣΕΙΡΕΣ ' + HK(), fn: () => nav.go('templates', { tab: 'unit' }) },
    { t: 'Ρυθμίσεις › Υπογραφές', k: 'ΥΠΟΓΡΑΦΕΣ ΥΠΟΓΡΑΦΗ ΘΕΩΡΗΘΗΚΕ ΔΙΟΙΚΗΤΗΣ', fn: () => nav.go('templates', { tab: 'unit' }) },
    { t: 'Ρυθμίσεις › Υπηρεσίες', k: 'ΘΕΣΕΙΣ ΥΠΗΡΕΣΙΩΝ ΒΑΡΔΙΕΣ ΩΡΕΣ ΕΝΕΡΓΗ ΝΕΑ ΥΠΗΡΕΣΙΑ', fn: () => nav.go('templates', { tab: 'duty', dsub: 'blocks' }) },
    { t: 'Ρυθμίσεις › Σ.Ι.', k: 'ΣΙ Σ.Ι. ΣΥΝΤΗΡΗΣΗ ΙΚΑΝΟΤΗΤΑ Ι1 Ι2 Ι3 Ι4', fn: () => nav.go('templates', { tab: 'duty', dsub: 'si' }) },
    { t: 'Ρυθμίσεις › Καταστάσεις και υπηρεσίες', k: 'ΚΑΤΑΣΤΑΣΕΙΣ ΙΑΤΡΙΚΑ ΠΟΙΝΕΣ ΠΟΙΟΣ ΚΑΝΕΙ ΤΙ ΕΞΑΙΡΕΣΕΙΣ', fn: () => nav.go('templates', { tab: 'duty', dsub: 'stat' }) },
    { t: 'Ρυθμίσεις › Αργίες', k: 'ΑΡΓΙΕΣ ΑΡΓΙΑ ΓΙΟΡΤΕΣ ΠΑΣΧΑ', fn: () => nav.go('templates', { tab: 'duty', dsub: 'hol' }) },
    { t: 'Ρυθμίσεις › Πρότυπα εφαρμογής', k: 'ΠΡΟΤΥΠΑ ΕΦΑΡΜΟΓΗΣ TEMPLATES ΦΑΚΕΛΟΣ ' + HK() + ' ΦΡΟΥΡΑ', fn: () => nav.go('templates', { tab: 'templates' }) },
    { t: 'Ρυθμίσεις › Γράμματα Excel', k: 'ΓΡΑΜΜΑΤΑ EXCEL ΓΡΑΜΜΑΤΟΣΕΙΡΑ ΜΕΓΕΘΟΣ ARIAL ΕΝΤΟΝΑ', fn: () => nav.go('templates', { tab: 'excel' }) },
    { t: 'Ρυθμίσεις › Αντίγραφα ασφαλείας', k: 'ΑΝΤΙΓΡΑΦΑ ΑΣΦΑΛΕΙΑΣ BACKUP', fn: () => nav.go('templates', { tab: 'backup' }) },
    { t: 'Υπόμνημα κωδικών', k: 'ΥΠΟΜΝΗΜΑ ΚΩΔΙΚΟΙ ΣΥΝΤΟΜΟΓΡΑΦΙΕΣ ΤΙ ΣΗΜΑΙΝΕΙ', fn: () => nav.go('guide', { topic: 'legend' }) },
    ...GUIDE_TITLES.map(([id, t]) => { const h = t.replace(/ΗΚΑΙ/g, HK()); return { t: 'Οδηγός: ' + h, k: 'ΟΔΗΓΟΣ ' + norm(h), fn: () => nav.go('guide', { topic: id }) }; })
  ];
  const n = norm(dq.trim());
  // εντολές που ανοίγουν κρυφή οθόνη ή καρτέλα δεν εμφανίζονται (Ρυθμίσεις › Οθόνες και καρτέλες)
  const acts = ACTIONS.filter(a => (!(a as any).v || isShown(state.settings, (a as any).v, (a as any).tab?.split('.')[1])) && (!n || a.k.includes(n) || norm(a.t).includes(n)));
  const ppl = n ? searchPeople(state.people, dq).slice(0, 6) : [];
  // στελέχη (πλήρης έλεγχος 4/12): με επώνυμο, όνομα ή ΑΜ, χωρίς τόνους, όπως οι στρατιώτες
  const cad = n ? state.cadreList.filter(c => c.active && isShown(state.settings, 'cadre') && n.split(/\s+/).every(t => normGreek(c.last + ' ' + c.first + ' ' + (c.am || '')).includes(t))).slice(0, 4) : [];
  const nts = n.length > 1 ? (state.notes || []).filter(x => !x.done && noteSearch(state, x, dq)).slice(0, 4) : [];
  // με άδειο πεδίο: πρώτα οι 5 τελευταίοι που άνοιξες
  const pm = personMap(state.people);
  const rec = useMemo(() => recentPeople().map(id => pm.get(id)).filter((p): p is Person => !!p && p.active), [pm]);
  const recent = n ? [] : rec;
  const items: P[] = [...recent.map(p => ({ p })), ...acts.map(a => ({ a })), ...ppl.map(p => ({ p })), ...cad.map(c => ({ c })), ...nts.map(x => ({ x }))];
  useEffect(() => setSel(0), [dq]);
  const runI = (i: number) => { const x = items[i]; if (!x) return; onClose(); if (x.a) x.a.fn(); else if (x.x) nav.go('notes', { nq: dq.trim(), nfilter: undefined, nwho: undefined }); else if (x.c) nav.openCadre(x.c.id); else nav.openPerson(x.p.id); };
  useEscape(onClose);
  let i = -1;
  return createPortal(html`<div className="ui-overlay" onMouseDown=${(e: any) => { if (e.target === e.currentTarget) onClose(); }}><div className="palette" role="dialog" aria-modal="true" aria-label="Αναζήτηση">
    <input className="ui-input" autoFocus=${true} placeholder="Γράψε επώνυμο ή τι θέλεις να κάνεις (π.χ. «δν», «ποινη»)" value=${q} onChange=${(e: any) => setQ(e.target.value)}
      onKeyDown=${(e: any) => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel(s => Math.min(items.length - 1, s + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setSel(s => Math.max(0, s - 1)); } else if (e.key === 'Enter') { e.preventDefault(); runI(sel); } }}/>
    <ul className="picker__list" role="listbox">
      ${recent.length > 0 && html`<li className="picker__hd">Πρόσφατα</li>`}
      ${recent.map(p => { i++; const j = i; return html`<li key=${'r' + p.id} role="option" aria-selected=${sel === j} className="picker__opt" onMouseDown=${(e: any) => { e.preventDefault(); runI(j); }} onMouseEnter=${() => setSel(j)}><div><b><${RkName} p=${p} fn=${fullName} keep=${true}/></b><small>του ${p.father} · ${rkOn() ? '' : rankTxt(p) + ' · '}${unitOf(p, state.settings)}</small></div><${StatusBadge} statuses=${state.statuses} pid=${p.id} date=${today} lists=${state.settings.lists}/></li>`; })}
      ${acts.length > 0 && html`<li className="picker__hd">Ενέργειες</li>`}
      ${acts.map(a => { i++; const j = i; return html`<li key=${a.t} role="option" aria-selected=${sel === j} className="picker__opt" onMouseDown=${(e: any) => { e.preventDefault(); runI(j); }} onMouseEnter=${() => setSel(j)}><div><b>${a.t}</b></div></li>`; })}
      ${ppl.length > 0 && html`<li className="picker__hd">Πρόσωπα</li>`}
      ${ppl.map(p => { i++; const j = i; return html`<li key=${p.id} role="option" aria-selected=${sel === j} className="picker__opt" onMouseDown=${(e: any) => { e.preventDefault(); runI(j); }} onMouseEnter=${() => setSel(j)}><div><b><${RkName} p=${p} fn=${fullName} keep=${true}/></b><small>του ${p.father} · ${rkOn() ? '' : rankTxt(p) + ' · '}${unitOf(p, state.settings)}</small></div><${StatusBadge} statuses=${state.statuses} pid=${p.id} date=${today} lists=${state.settings.lists}/></li>`; })}
      ${cad.length > 0 && html`<li className="picker__hd">Στελέχη</li>`}
      ${cad.map(c => { i++; const j = i; return html`<li key=${'c' + c.id} role="option" aria-selected=${sel === j} className="picker__opt" onMouseDown=${(e: any) => { e.preventDefault(); runI(j); }} onMouseEnter=${() => setSel(j)}><div><b>${rankTxt(c)} ${c.last} ${c.first}</b><small>Στέλεχος${c.role ? ' · ' + c.role : ''}</small></div></li>`; })}
      ${nts.length > 0 && html`<li className="picker__hd">Σημειώσεις</li>`}
      ${nts.map(x => { i++; const j = i; const w = noteWho(state, x); return html`<li key=${x.id} role="option" aria-selected=${sel === j} className="picker__opt" onMouseDown=${(e: any) => { e.preventDefault(); runI(j); }} onMouseEnter=${() => setSel(j)}><div><b>${noteHead(x.text, 70)}</b><small>${w.kind === 'gen' ? 'Γενική σημείωση' : w.label}${x.rem ? ' · υπενθύμιση ' + dm(x.rem) : ''}</small></div></li>`; })}
      ${!items.length && html`<li className="picker__hd">Δεν βρέθηκε τίποτα για «${q}».</li>`}
    </ul>
    <div className="note" style=${{ padding: '6px 4px 0' }}>↑↓ επιλογή · Enter άνοιγμα · Esc κλείσιμο · ψάχνει χωρίς τόνους και με λατινικά (π.χ. «papad»)</div>
  </div></div>`, document.body);
}

