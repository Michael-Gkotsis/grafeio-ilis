// Η φόρμα μιας υπηρεσίας (Michael, 4/11): ίδια για «Νέα υπηρεσία» και «Επεξεργασία». Πέντε τμήματα (Michael, 3/12): Βασικά · Ώρες · Όπλο ·
// Πότε ισχύει · ΗΚΑΙ και κωδικοί, με σύνοψη «Με μια ματιά» από πάνω. Το σχήμα (νούμερα × άτομα) βγαίνει από την reshapeBlock, όπως θα αποθηκευτεί.
import { Children, useMemo, useState } from 'react';
import { html, Alert, Badge, Segmented, cx } from './ui';
import { Select } from './select';
import { useStore } from './store';
import { DateField, HoursField, RangeField, TimeField, shiftForm, shiftOf, shiftWhy, GoLink, type HoursMode, type ShiftForm } from './common';
import { codeErrors } from '../shared/codes';
import { dutyCfgOf, personOf } from '../shared/cadreDuty';
import { normTime } from '../shared/hours';
import { capsOrd } from '../shared/text';
import { dmy } from '../shared/dates';
import { isUnarmed } from '../shared/rules';
import { HK_A, OWN_COL_TAG, SVC_KOL_COLS, hkColsOf, svcColOk, svcDefault } from '../shared/ranks';
import { MAX_NUMS, MAX_PER, blockGroups, blockShape, blocksOf, dutyStartOf, everyBlock, reshapeBlock, withBlocks, type BlockDef, type Phase, type ShiftDef } from '../shared/domain';

type P = any;
const GR = [...'αβγδεζηθικ'];
// Κουτιά του template ΦΡΟΥΡΑ ανά είδος: πέρα από αυτά ο πίνακας μεγαλώνει προς τα κάτω (exports.ts extendFroura)
export const TPL_BOXES: Record<string, number> = { th: 4, op: 4, mg: 5, sk: 2, tae: 1 };
export interface BlockF { name: string; nums: number; per: number; armed: boolean; only: boolean; weapon: 'own' | 'post'; hkCol: string; who: 'soldiers' | 'cadre'; cadreGroup: string; cadreAs: string; active: boolean; mode: HoursMode; sh: ShiftForm; hrs: string[]; codes: Record<string, string>; unarmed: string[]; when: 'always' | 'dates'; from: string; to: string; stay: boolean; stayDays: number; stayFrom: string; stayAt: string }
const real = (h?: string) => (h && h !== 'ημέρα' ? h : '');
const clamp = (v: number, max: number) => Math.max(1, Math.min(max, Math.floor(v) || 1));
const isSk = (b?: BlockDef) => !!b && b.kind === 'sk' && !b.custom;

export function useBlockForm(b: BlockDef | undefined, phase: Phase) {
  const { state, today } = useStore(); const st = state.settings; const start = dutyStartOf(st);
  const rotB = !!b && b.posts.some(p => p.rot != null);
  const [f, setF] = useState<BlockF>(() => {
    if (!b) return { name: '', nums: 1, per: 1, armed: false, only: false, weapon: 'own', hkCol: '', who: 'soldiers', cadreGroup: '', cadreAs: '', active: true, mode: 'day', sh: shiftForm(), hrs: [''], codes: {}, unarmed: [], when: 'always', from: '', to: '', stay: false, stayDays: 7, stayFrom: today, stayAt: '' };
    const sh = blockShape(b); const hrs = blockGroups(b.posts).map(g => (g[0].rot == null ? real(g[0].hrs) : ''));
    return { name: b.name, nums: sh.nums, per: sh.per, armed: b.armed, only: b.only === 'unarmed' && !b.armed && b.who !== 'cadre', weapon: b.armWeapon === 'post' ? 'post' : 'own', hkCol: svcColOk(b.hkCol, st.lists) && svcColOk(b.hkCol, st.lists) !== svcDefault(b.kind) ? b.hkCol! : '', who: b.who === 'cadre' ? 'cadre' : 'soldiers', cadreGroup: b.cadreGroup || '', cadreAs: b.cadreAs || '', active: !b.hidden, mode: rotB || b.shift ? 'shift' : hrs.some(Boolean) ? 'fixed' : 'day', sh: shiftForm(b), hrs, codes: Object.fromEntries(b.posts.map(x => [x.k, x.code || ''])), unarmed: b.posts.filter(x => x.unarmed).map(x => x.k), when: b.from || b.to ? 'dates' : 'always', from: b.from || '', to: b.to || '', stay: !!b.stay, stayDays: b.stay?.days || 7, stayFrom: b.stay?.from || today, stayAt: b.stay?.at || '' };
  });
  const set = (patch: Partial<BlockF>) => setF(x => ({ ...x, ...patch }));
  const used = useMemo(() => new Set(everyBlock(st).flatMap(x => x.posts.map(p => p.k))), [st]);
  const seed: BlockDef = b || { id: 'new', kind: 'other', name: '', armed: false, custom: true, posts: [{ k: 'new_1', label: '', short: '', hrs: 'ημέρα' }] };
  const posts = useMemo(() => reshapeBlock(seed, f.nums, f.per, f.name.trim() || seed.name || 'Νέα', used), [b, f.nums, f.per, f.name, used]);
  const shown = posts.filter(p => !p.hidden);
  // λάθη στους κωδικούς αυτής της υπηρεσίας όπως θα ήταν μετά την αποθήκευση (ίδιος κωδικός αλλού, σκέτο γράμμα…): εμποδίζουν την
  // αποθήκευση. Λάθη σε άλλες υπηρεσίες μόνο φαίνονται. Νέα μέλη χωρίς κωδικό παίρνουν μόνα τους (προσωρινός κωδικός στον έλεγχο).
  const [errs, others] = useMemo(() => {
    if (!b) return [[] as string[], [] as string[]];
    const ps = posts.map((p, i) => ({ ...p, code: (f.codes[p.k] || '').trim() || p.code || 'ΧΧ' + (i + 1) }));
    const list = blocksOf(st, phase).map(x => (x.id === b.id ? { ...x, posts: ps } : x));
    const t = withBlocks(st, phase, list); const mine = codeErrors(t, { phase, id: b.id });
    return [mine, codeErrors(t).filter(x => !mine.includes(x))];
  }, [f.codes, posts, st, phase, b]);
  const sk = isSk(b); const first = sk ? +(/\d+/.exec(b!.posts[0]?.short || '')?.[0] || 3) : 1;
  // νούμερα: 1ος, 2ος… (σκοποί: 3η, 4η σκοπιά)
  const nums = Array.from({ length: f.nums }, (_, i) => (sk ? first + i + 'η' : i + 1 + 'ος'));
  const labels = nums.map(x => x + (f.per > 1 ? ' (' + GR.slice(0, f.per).join(' + ') + ')' : ''));
  const shiftOut = (): ShiftDef | null => (f.mode !== 'shift' ? null : rotB && !f.sh.own && f.sh.every === 120 && !normTime(f.sh.from) && !normTime(f.sh.to) ? null : shiftOf(f.sh));
  const why = !f.name.trim() ? 'Λείπει: Όνομα' : f.who === 'cadre' && !f.cadreGroup ? 'Λείπει: Ομάδα στελεχών' : f.when === 'dates' && !f.from && !f.to ? 'Λείπει: Από ή Έως (ή διάλεξε «Πάντα»)' : f.when === 'dates' && f.from && f.to && f.from > f.to ? 'Το «Από» είναι μετά το «Έως»' : f.stay && !f.stayFrom ? 'Λείπει: Από (ίδια άτομα)' : f.stay && normTime(f.stayAt) == null ? 'Η ώρα «Αλλαγή στις» δεν διαβάζεται' : errs[0] || (f.mode === 'shift' ? shiftWhy(f.sh) : '');
  // οι ώρες ανά νούμερο: όσα νούμερα δεν έχουν δικές τους παίρνουν του 1ου
  const hrsNum = f.mode === 'day' ? Array.from({ length: MAX_NUMS }, () => '') : f.mode === 'fixed' ? Array.from({ length: f.nums }, (_, i) => f.hrs[i] ?? f.hrs[0] ?? '') : undefined;
  const cadreCmd = f.who === 'cadre' ? { who: 'cadre' as const, cadreGroup: f.cadreGroup, ...(f.cadreAs ? { cadreAs: f.cadreAs } : {}) } : { who: 'soldiers' as const };
  const onlyOut = f.only && !f.armed && f.who !== 'cadre' ? ('unarmed' as const) : null;
  const cmd = () => (b
    ? { t: 'editBlock' as const, phase, id: b.id, name: f.name, nums: f.nums, per: f.per, hrs: {}, ...(hrsNum ? { hrsNum } : {}), codes: f.codes, unarmed: f.unarmed, shift: shiftOut(), armed: f.armed, only: onlyOut, armWeapon: f.weapon, hkCol: f.hkCol, hidden: !f.active, ...cadreCmd, from: f.when === 'dates' && f.from ? f.from : null, to: f.when === 'dates' && f.to ? f.to : null, stay: f.stay && f.stayFrom ? { days: clamp(f.stayDays, 31) < 2 ? 2 : clamp(f.stayDays, 31), from: f.stayFrom, ...(normTime(f.stayAt) ? { at: normTime(f.stayAt)! } : {}) } : null }
    : { t: 'addBlock' as const, phase, name: f.name, kind: 'other' as const, armed: f.armed, n: f.nums, per: f.per, hrs: f.mode === 'fixed' ? f.hrs[0] || '' : '', off: !f.active, shift: f.mode === 'shift' ? shiftOf(f.sh) : null, armWeapon: f.weapon, ...(onlyOut ? { only: onlyOut } : {}), ...(f.hkCol ? { hkCol: f.hkCol } : {}), ...(f.who === 'cadre' ? cadreCmd : {}) });
  // ποιο τμήμα έχει λάθος (κόκκινη κουκκίδα στην επικεφαλίδα του)
  const bad: Record<'basic' | 'hours' | 'arms' | 'when' | 'codes', boolean> = {
    basic: !f.name.trim() || (f.who === 'cadre' && !f.cadreGroup), hours: f.mode === 'shift' && !!shiftWhy(f.sh), arms: false,
    when: (f.when === 'dates' && ((!f.from && !f.to) || (!!f.from && !!f.to && f.from > f.to))) || (f.stay && (!f.stayFrom || normTime(f.stayAt) == null)), codes: errs.length > 0 };
  return { b, phase, f, set, posts, shown, errs, others, labels, nums, rotB, start, why, cmd, bad };
}

// Τμήματα της φόρμας (Michael, 3/12): πάντα με αυτή τη σειρά, ανοιχτό ένα τη φορά· το κλειστό δείχνει τις τιμές του σε μία γραμμή.
// Το περιεχόμενο των κλειστών μένει στη σελίδα (κρυμμένο), ώστε να μη χάνονται τα πεδία και η εστίαση.
type SecId = 'basic' | 'hours' | 'arms' | 'when' | 'codes';
function Sec({ id, title, sum, open, onOpen, bad, children }: { id: string; title: string; sum: string; open: boolean; onOpen: () => void; bad?: boolean; children: any }) {
  return html`<section className=${cx('bfsec', open && 'is-open')}>
    <h3 className="bfsec__h"><button type="button" id=${id + '-sh'} aria-expanded=${open} aria-controls=${id + '-sb'} onClick=${onOpen}><span className="bfsec__c" aria-hidden="true">${open ? '▾' : '▸'}</span><span className="bfsec__t">${title}</span>${bad && html`<span className="bfsec__dot" role="img" aria-label="Έχει λάθος" data-tip="Έχει λάθος"></span>`}<span className="bfsec__s">${open ? '' : sum}</span></button></h3>
    <div id=${id + '-sb'} className="bfsec__b" hidden=${!open}>${Children.toArray(children)}</div></section>`;
}
// Πόσοι είναι άοπλοι σήμερα (ίδιος κανόνας με την αυτόματη συμπλήρωση)· μετράει μόνο όταν ανοίξει το τμήμα «Όπλο»
function UnarmedNow() {
  const { state, today } = useStore();
  const n = useMemo(() => state.people.filter(p => p.active && isUnarmed(state, today, p.id)).length, [state, today]);
  return html`<span className="bfarms__now">Τώρα: ${n} ${n === 1 ? 'άοπλος' : 'άοπλοι'}</span>`;
}

export function BlockForm({ form, id }: { form: ReturnType<typeof useBlockForm>; id: string }) {
  const { b, f, set, shown, errs, others, labels, nums, rotB, start, bad } = form;
  const own = hkColsOf(useStore().state.settings.lists);   // δικές σου στήλες ΗΚΑΙ (Ρυθμίσεις › Μονάδα και έντυπα)
  const { state } = useStore(); const cfg = dutyCfgOf(state.settings); const grp = cfg.groups.find(x => x.id === f.cadreGroup);
  const members = (id: string) => state.cadreList.filter(c => c.active && personOf(state, c.id).group === id).length;
  const [sec, setSec] = useState<SecId>('basic');   // «Νέα υπηρεσία» και «Επεξεργασία» ανοίγουν στα «Βασικά»
  // «Ποιοι την κάνουν» (Michael, 24/11): με «Μόνο στελέχη» η υπηρεσία γεμίζει μόνη της με στελέχη της ομάδας (Υπηρεσίες στελεχών) και τυπώνεται στη ΦΡΟΥΡΑ
  const who = html`<div className="field" style=${{ marginBottom: "12px" }}><span className="field__label">Ποιοι την κάνουν</span>
    <${Segmented} label="Ποιοι την κάνουν" value=${f.who} onChange=${(v: 'soldiers' | 'cadre') => set(v === 'cadre' ? { who: v, only: false, cadreGroup: f.cadreGroup || (cfg.groups.length === 1 ? cfg.groups[0].id : '') } : { who: v })} items=${[{ value: 'soldiers', label: 'Στρατιώτες' }, { value: 'cadre', label: 'Μόνο στελέχη' }]}/>
    ${f.who === 'cadre' && html`<div className="field-row" style=${{ alignItems: 'flex-end', marginTop: '8px' }}>
      <div className="field" style=${{ flex: '1 1 220px' }}><label className="field__label" htmlFor=${id + '-g'}>Ομάδα στελεχών</label><${Select} id=${id + '-g'} className="ui-input" value=${f.cadreGroup} onChange=${(e: any) => set({ cadreGroup: e.target.value, cadreAs: '' })}>
        <option value="">Διάλεξε ομάδα…</option>${cfg.groups.map(g => html`<option key=${g.id} value=${g.id}>${g.name + ' (' + members(g.id) + ')'}</option>`)}<//></div>
      <div className="field" style=${{ flex: '1 1 220px' }}><label className="field__label" htmlFor=${id + '-a'}>Αντιστοιχεί στην υπηρεσία στελεχών</label><${Select} id=${id + '-a'} className="ui-input" value=${f.cadreAs} onChange=${(e: any) => set({ cadreAs: e.target.value })}>
        ${(grp?.services || []).map((v, i) => html`<option key=${v.id} value=${i === 0 && !f.cadreAs ? '' : v.id}>${v.name + (v.h24 ? ' (24ωρη, ανάπαυση μετά)' : '')}</option>`)}<//></div></div>
      <span className="field__help" data-tip="Η «Αυτόματη συμπλήρωση» βάζει εδώ μόνο στελέχη της ομάδας, με τα όρια, την ανάπαυση, τις άδειες και τους περιορισμούς τους από τις «Υπηρεσίες στελεχών». Η σχέση είναι αμφίδρομη: όποιον βάλεις εδώ μπαίνει στο πρόγραμμα στελεχών με αυτή την υπηρεσία, και όποιον βάλεις στην υπηρεσία στο πρόγραμμα στελεχών γεμίζει εδώ τη θέση. Αν σβήσεις από τη μία πλευρά, σβήνει και από την άλλη.">Βάζει μόνο στελέχη της ομάδας, με τους περιορισμούς των «Υπηρεσιών στελεχών». Η σχέση είναι αμφίδρομη: αν σβήσεις από τη μία πλευρά, σβήνει και από την άλλη.</span>
      ${cfg.groups.length === 0 && html`<${Alert} tone="warn"><span>Δεν υπάρχουν ομάδες στελεχών. Φτιάξε μία στις <${GoLink} view="templates" params=${{ tab: 'cadreDuty' }}>Ρυθμίσεις › Υπηρεσίες στελεχών<//>.</span><//>`}`}</div>`;
  const ly = b?.kind === 'ly';
  const total = f.nums * f.per; const boxes = b && !b.custom ? TPL_BOXES[b.kind] : undefined;
  const th = b ? capsOrd(b.name) : '';
  const codes = html`<div className="field"><span className="field__label">Κωδικός στον έλεγχο υπηρεσιών</span><div className="settings-grid">${shown.map((x: P) => html`<label key=${x.k} className="field"><span className="field__help">${x.label}</span><input className="ui-input" maxLength="8" value=${f.codes[x.k] ?? ''} placeholder="αυτόματα" onChange=${(e: any) => set({ codes: { ...f.codes, [x.k]: e.target.value } })}/></label>`)}</div>
      <span className="field__help">Αυτό γράφεται στο κελί της μέρας (π.χ. Θ1α) και έτσι διαβάζεται πίσω. Το σκέτο γράμμα (Θ, Μ, Σ) σημαίνει υπηρεσία χωρίς θέση. Νέες θέσεις παίρνουν μόνες τους κωδικό.</span>
      ${errs.map((t: string) => html`<${Alert} key=${t} tone="bad"><span>${t}</span><//>`)}
      ${others.length > 0 && html`<${Alert} tone="warn"><span>Σε άλλες υπηρεσίες (δεν εμποδίζει την αποθήκευση): ${others.join(' · ')}</span><//>`}</div>`;
  if (ly) return codes;
  // οι γραμμές «Με μια ματιά» και οι σύνοψες των κλειστών τμημάτων
  const col = f.hkCol ? ([...SVC_KOL_COLS, ...HK_A].find(x => x[0] === f.hkCol)?.[2] || own.find(x => x.key === f.hkCol)?.name || f.hkCol) : '';
  const away = !!f.hkCol && (HK_A.some(x => x[0] === f.hkCol) || own.some(x => x.key === f.hkCol && x.grp === 'abs'));
  const colTxt = !f.hkCol ? 'ΗΚΑΙ: εντός στρατοπέδου' : 'ΗΚΑΙ: ' + col + (away ? ' (εκτός στρατοπέδου)' : '');
  const hrsTxt = f.mode === 'day' ? 'Όλη μέρα' : f.mode === 'fixed' ? [...new Set(f.hrs.slice(0, f.nums).filter(Boolean))].join(' · ') || 'Ίδιες ώρες' : f.sh.own ? 'Βάρδιες (δικές σου)' : 'Βάρδιες κάθε ' + Math.round(((+f.sh.every || 0) / 60) * 10) / 10 + ' ώρες';
  const armTxt = f.armed ? 'Ένοπλη' + (f.weapon === 'post' ? ', όπλο της θέσης' : '') + (b && f.unarmed.length ? ', ' + f.unarmed.length + (f.unarmed.length === 1 ? ' άοπλη θέση' : ' άοπλες θέσεις') : '') : f.only ? 'Αυστηρά άοπλη' : 'Άοπλη';
  const whenTxt = !b ? '' : (f.when === 'dates' ? 'Από ' + (f.from ? dmy(f.from) : '…') + ' έως ' + (f.to ? dmy(f.to) : '…') : 'Πάντα') + (f.stay ? ' · ίδια άτομα ' + f.stayDays + ' μέρες' + (normTime(f.stayAt) ? ' · αλλαγή ' + normTime(f.stayAt) : '') : '');
  const seatTxt = total + (total === 1 ? ' θέση' : ' θέσεις') + ' (' + f.nums + (f.per > 1 ? ' × ' + f.per : '') + ')';
  const open = (s: SecId) => () => setSec(s);
  return html`<div className="bf">
    <div className="bfsum" aria-live="polite"><b>Με μια ματιά:</b>
      <${Badge} tone="outline">${seatTxt}<//><${Badge} tone=${f.armed ? 'info' : 'outline'}>${armTxt}<//><${Badge} tone="outline">${hrsTxt}<//><${Badge} tone=${away ? 'warn' : 'outline'}>${colTxt}<//>
      ${b && html`<${Badge} tone="outline">${f.when === 'dates' ? 'Από–έως' : 'Πάντα'}<//>`}${b && f.stay && html`<${Badge} tone="info">${'ίδια άτομα ' + f.stayDays + ' μέρες' + (normTime(f.stayAt) ? ' · αλλαγή ' + normTime(f.stayAt) : '')}<//>`}
      ${f.who === 'cadre' && html`<${Badge} tone="info">μόνο στελέχη<//>`}<${Badge} tone=${f.active ? 'ok' : 'warn'}>${f.active ? 'ενεργή' : 'ανενεργή'}<//></div>

    <${Sec} id=${id + '-s1'} title="Βασικά" sum=${(f.name.trim() || 'χωρίς όνομα') + ' · ' + seatTxt + ' · ' + (f.who === 'cadre' ? 'μόνο στελέχη' : 'στρατιώτες') + ' · ' + (f.active ? 'ενεργή' : 'ανενεργή')} open=${sec === 'basic'} onOpen=${open('basic')} bad=${bad.basic}>
      <div className="field-row" style=${{ alignItems: 'flex-start' }}>
        <div className="field" style=${{ flex: '2 1 180px', minWidth: 0 }}><label className="field__label" htmlFor=${id + '-n'}>Όνομα *</label><input id=${id + '-n'} className="ui-input" data-autofocus="" placeholder="π.χ. Πύλη, Σκοπιά ΤΑΕ" value=${f.name} onChange=${(e: any) => set({ name: e.target.value })}/></div>
        <div className="field" style=${{ flex: '1 1 100px', minWidth: 0 }}><label className="field__label nw" htmlFor=${id + '-c'} data-tip=${'Από 1 ως ' + MAX_NUMS}>Νούμερα</label><input id=${id + '-c'} type="number" min="1" max=${MAX_NUMS} className="ui-input" value=${f.nums} onChange=${(e: any) => set({ nums: clamp(+e.target.value, MAX_NUMS) })}/></div>
        <div className="field" style=${{ flex: '1 1 190px', minWidth: 0 }}><label className="field__label nw" htmlFor=${id + '-p'} data-tip=${'1 = ένας, 2 = ζεύγος… ως ' + MAX_PER}>Άτομα σε κάθε νούμερο</label><input id=${id + '-p'} type="number" min="1" max=${MAX_PER} className="ui-input" value=${f.per} onChange=${(e: any) => set({ per: clamp(+e.target.value, MAX_PER) })}/></div></div>
      <div className="bfshape" aria-live="polite"><b>Θέσεις: ${f.nums} ${f.nums === 1 ? 'νούμερο' : 'νούμερα'} × ${f.per} ${f.per === 1 ? 'άτομο' : 'άτομα'} = ${total}</b>
        <div className="bfchips">${nums.map((x: string) => html`<span key=${x} className="bfchip"><b>${x}</b>${f.per > 1 ? ' ' + GR.slice(0, f.per).join(' · ') : ''}</span>`)}</div>
        ${f.per > 1 && html`<small>Τα άτομα του ίδιου νούμερου φυλάνε μαζί τις ίδιες ώρες (όπως οι σκοποί της ίδιας σκοπιάς). Ο καθένας μετρά μία υπηρεσία.</small>`}
        ${b && total < b.posts.filter((p: P) => !p.hidden).length ? html`<small>Όσες θέσεις φύγουν κρατούν το ιστορικό τους και δεν μπαίνουν πια στις Θέσεις.</small>` : null}</div>
      ${boxes != null && f.nums > boxes && html`<${Alert} tone="info"><span>Το έντυπο έχει κουτιά για <b>${boxes}</b> ${boxes === 1 ? 'νούμερο' : 'νούμερα'}. Ο πίνακας «${th}» στο Excel μεγαλώνει προς τα κάτω: το <b>${boxes + 1}ο</b>${f.nums > boxes + 1 ? ' και τα επόμενα μπαίνουν' : ' μπαίνει'} στον ίδιο πίνακα, με την ίδια διάταξη και αρίθμηση.</span><//>`}
      ${b && !b.custom && f.nums < (boxes || 0) && html`<${Alert} tone="info"><span>Με λιγότερα νούμερα τα τελευταία κουτιά του εντύπου μένουν κενά.</span><//>`}
      ${who}
      <label className="rule"><input type="checkbox" className="ui-check" checked=${f.active} onChange=${(e: any) => set({ active: e.target.checked })}/><span><b>Ενεργή</b><small>Ανενεργή δεν μπαίνει στις θέσεις, στην αυτόματη συμπλήρωση και στο έντυπο, ώσπου να την ενεργοποιήσεις στις <${GoLink} view="templates" params=${{ tab: 'duty', dsub: 'blocks' }}>Ρυθμίσεις › Υπηρεσίες<//>.</small></span></label>
    <//>

    <${Sec} id=${id + '-s2'} title="Ώρες" sum=${hrsTxt} open=${sec === 'hours'} onOpen=${open('hours')} bad=${bad.hours}>
      <${HoursField} id=${id} mode=${f.mode} setMode=${(mode: HoursMode) => set({ mode })} sh=${f.sh} setSh=${(sh: ShiftForm) => set({ sh })} labels=${labels} rot=${rotB} start=${start}
        fixed=${b ? html`<div className="settings-grid">${nums.map((x: string, i: number) => html`<div key=${i} className="field"><label className="field__help" htmlFor=${id + '-h' + i}>${labels[i]}</label><${RangeField} id=${id + '-h' + i} placeholder="π.χ. 07:30-08:00" value=${f.hrs[i] ?? f.hrs[0] ?? ''} onChange=${(e: any) => set({ hrs: Array.from({ length: Math.max(f.hrs.length, i + 1) }, (_, j) => (j === i ? e.target.value : f.hrs[j] ?? f.hrs[0] ?? '')) })}/></div>`)}</div>`
          : html`<${RangeField} id=${id + '-h'} aria-label="Ώρες" placeholder="π.χ. 08:00-20:00" value=${f.hrs[0] || ''} onChange=${(e: any) => set({ hrs: [e.target.value] })}/>`}/>
    <//>

    <${Sec} id=${id + '-s3'} title="Όπλο" sum=${armTxt} open=${sec === 'arms'} onOpen=${open('arms')} bad=${bad.arms}>
      <div className="field"><span className="field__label">Όπλο της υπηρεσίας</span>
        <div className="bfopts" role="group" aria-label="Όπλο της υπηρεσίας">${([
          ['armed', 'Ένοπλη', 'Δεν μπαίνουν ΕΑ, ΕΥ, ΕΟ, ΝΟΣ, ΣΤΕΠ, ούτε οι άοπλοι (Σ.Ι.).'],
          ['unarmed', 'Άοπλη', 'Χωρίς όπλο: μπαίνει όποιος επιτρέπεται σε άοπλη υπηρεσία, ένοπλος ή άοπλος.'],
          ...(f.who === 'cadre' ? [] : [['only', 'Αυστηρά άοπλη', 'Χωρίς όπλο. Μπαίνουν πρώτα οι άοπλοι· ένοπλος μόνο αν δεν υπάρχει ελεύθερος άοπλος, με προειδοποίηση.']])
        ] as string[][]).map(([v, t, h]) => html`<button key=${v} type="button" className="bfopt" aria-pressed=${(f.armed ? 'armed' : f.only ? 'only' : 'unarmed') === v} onClick=${() => set({ armed: v === 'armed', only: v === 'only' })}><b>${t}</b><small>${h}</small></button>`)}</div></div>
      <div className="bfarms"><span>Ποιοι είναι άοπλοι: Σ.Ι. με «Όχι» στις ένοπλες υπηρεσίες, ΕΑ/ΕΟ εκείνη τη μέρα, ή «Δεν κάνει» σε όλες τις ένοπλες. Το ρυθμίζεις στις <${GoLink} view="templates" params=${{ tab: 'duty', dsub: 'si' }}>Ρυθμίσεις › Σ.Ι.<//></span>${sec === 'arms' && html`<${UnarmedNow}/>`}</div>
      ${f.armed && html`<div className="field" style=${{ maxWidth: '260px' }}><label className="field__label" htmlFor=${id + '-w'}>Όπλο</label><${Select} id=${id + '-w'} className="ui-input" value=${f.weapon} data-tip="Δικό του: κάθε άτομο βγάζει το δικό του όπλο στο νούμερό του. Της θέσης: βγαίνει το όπλο του 1ου νούμερου και περνά από χέρι σε χέρι στις αλλαγές· τα όπλα των άλλων μένουν ΕΝΤΟΣ." onChange=${(e: any) => set({ weapon: e.target.value })}><option value="own">Δικό του</option><option value="post">Της θέσης</option><//></div>`}
      ${b && f.armed && html`<div className="field"><span className="field__label">Άοπλες θέσεις</span><div className="bfchips">${shown.map((x: P) => html`<button key=${x.k} type="button" className="ui-chip ui-chip--sm" aria-pressed=${f.unarmed.includes(x.k)} onClick=${() => set({ unarmed: f.unarmed.includes(x.k) ? f.unarmed.filter((k: string) => k !== x.k) : [...f.unarmed, x.k] })}>${x.short || x.label}</button>`)}</div>
        <span className="field__help">Άοπλη θέση μέσα σε ένοπλη υπηρεσία: μπαίνει όποιος επιτρέπεται σε άοπλη θέση (Σ.Ι., ΕΑ, ΕΟ) και δεν βγαίνει όπλο. Με «Αυστηρά Άοπλοι» μπαίνουν πρώτα οι άοπλοι. Οι υπηρεσίες που έχουν ήδη μπει μένουν· ισχύει από την επόμενη αυτόματη συμπλήρωση.</span></div>`}
    <//>

    ${b && html`<${Sec} id=${id + '-s4'} title="Πότε ισχύει" sum=${whenTxt} open=${sec === 'when'} onOpen=${open('when')} bad=${bad.when}>
      <div className="field" style=${{ marginBottom: '12px' }}><span className="field__label">Πότε ισχύει</span>
        <${Segmented} label="Πότε ισχύει" value=${f.when} onChange=${(v: 'always' | 'dates') => set({ when: v })} items=${[{ value: 'always', label: 'Πάντα' }, { value: 'dates', label: 'Από–έως' }]}/>
        ${f.when === 'dates' && html`<div className="field-row" style=${{ alignItems: 'flex-end', marginTop: '8px' }}>
          <div className="field"><label className="field__label" htmlFor=${id + '-vf'}>Από</label><${DateField} id=${id + '-vf'} className="ui-input" clearable value=${f.from} onChange=${(e: any) => set({ from: e.target.value || '' })}/></div>
          <div className="field"><label className="field__label" htmlFor=${id + '-vt'}>Έως</label><${DateField} id=${id + '-vt'} className="ui-input" clearable min=${f.from || undefined} value=${f.to} onChange=${(e: any) => set({ to: e.target.value || '' })}/></div></div>
        <span className="field__help">Έξω από αυτές τις μέρες η υπηρεσία δεν υπάρχει: δεν μπαίνει στις Θέσεις, στην αυτόματη συμπλήρωση και στη ΦΡΟΥΡΑ. Οι περασμένες μένουν στον Έλεγχο και στη δικαιοσύνη· όσες έχουν μπει για μέρες έξω από αυτές (από αύριο και μετά) βγαίνουν.</span>`}</div>
      <div className="field">
        <label className="rule"><input type="checkbox" className="ui-check" checked=${f.stay} onChange=${(e: any) => set({ stay: e.target.checked })}/><span><b>Ίδια άτομα για Χ μέρες</b><small>Η πρώτη μέρα κάθε περιόδου γεμίζει με τη σειρά δικαιοσύνης· τις επόμενες μέρες της περιόδου κάθε θέση κρατά το ίδιο άτομο.</small></span></label>
        ${f.stay && html`<div className="field-row" style=${{ alignItems: 'flex-end', marginTop: '8px' }}>
          <div className="field"><label className="field__label" htmlFor=${id + '-sd'}>Μέρες (2–31)</label><input id=${id + '-sd'} type="number" min="2" max="31" className="ui-input" value=${f.stayDays} onChange=${(e: any) => set({ stayDays: Math.max(2, Math.min(31, Math.floor(+e.target.value) || 2)) })}/></div>
          <div className="field"><label className="field__label" htmlFor=${id + '-sf'}>Από</label><${DateField} id=${id + '-sf'} className="ui-input" value=${f.stayFrom} onChange=${(e: any) => set({ stayFrom: e.target.value || '' })}/></div>
          <${TimeField} id=${id + '-sa'} label="Αλλαγή στις" value=${f.stayAt} onChange=${(v: string) => set({ stayAt: v })} help="Κενό = όπως σήμερα (οι ώρες κάθε θέσης)"/></div>
        ${f.stay && normTime(f.stayAt) && html`<span className="field__help">Η ομάδα αναλαμβάνει την 1η μέρα στις ${normTime(f.stayAt)} και παραδίδει στις ${normTime(f.stayAt)} τη μέρα μετά την τελευταία. Για άδειες και εξόδους η εφαρμογή μετρά αυτή την ώρα σε όλη την περίοδο και για όλες τις θέσεις: την 1η μέρα μπαίνει όποιος γυρίζει ως τότε, την τελευταία μένει όποιος φεύγει μετά την ώρα αλλαγής, τις ενδιάμεσες πρέπει να είναι όλη μέρα. Η 1η μέρα βάζει πρώτα όσους είναι ελεύθεροι όλες τις μέρες. Η ΦΡΟΥΡΑ και ο Οπλισμός κρατούν τις ώρες των θέσεων.</span>`}
        <span className="field__help">Οι περίοδοι μετριούνται από αυτή τη μέρα (π.χ. κάθε Δευτέρα για 7 μέρες). Αν κάποιος δεν μπορεί μια μέρα (άδεια, έξοδος, ΕΥ…), μπαίνει άλλος μόνο για εκείνη τη μέρα και την επόμενη γυρίζει. Κάθε μέρα μετρά μία υπηρεσία. Μέσα στην περίοδο δεν ισχύει η ανάπαυση για τον ίδιο άνθρωπο· ο «Μόνιμος» της θέσης προηγείται.</span>`}</div>
    <//>`}

    <${Sec} id=${id + '-s5'} title="ΗΚΑΙ και κωδικοί" sum=${colTxt + (b ? ' · κωδικοί ' + shown.map((x: P) => f.codes[x.k] || x.code || '?').join(', ') : '')} open=${sec === 'codes'} onOpen=${open('codes')} bad=${bad.codes}>
      <div className="field" style=${{ maxWidth: '360px' }}><label className="field__label" htmlFor=${id + '-k'}>Στήλη ΗΚΑΙ</label><${Select} id=${id + '-k'} className="ui-input" value=${f.hkCol} onChange=${(e: any) => set({ hkCol: e.target.value })}>
        <option value="">Υπηρεσία εντός στρατοπέδου (όπως σήμερα)</option>
        <optgroup label="Κωλυόμενοι · εντός στρατοπέδου">${SVC_KOL_COLS.filter(([k]) => k !== svcDefault(b?.kind || 'other')).map(([k, , full]) => html`<option key=${k} value=${k}>${full}</option>`)}${own.filter(x => x.grp === 'kol').map(x => html`<option key=${x.key} value=${x.key}>${x.name + OWN_COL_TAG}</option>`)}</optgroup>
        <optgroup label="Απόντες · εκτός στρατοπέδου">${HK_A.map(([k, , full]) => html`<option key=${k} value=${k}>${full}</option>`)}${own.filter(x => x.grp === 'abs').map(x => html`<option key=${x.key} value=${x.key}>${x.name + OWN_COL_TAG}</option>`)}</optgroup><//>
        <span className="field__help" data-tip="Με στήλη απόντων η υπηρεσία είναι εκτός στρατοπέδου: όσοι είναι σε αυτήν μετρούν απόντες στην ΗΚΑΙ (στη στήλη που διάλεξες), στη Δύναμη και στο Σήμερα, και το όπλο που παίρνουν μαζί τους γράφεται ΑΠΩΝ στην Κατάσταση οπλισμού.">Με στήλη απόντων η υπηρεσία είναι εκτός στρατοπέδου: μετρούν απόντες στην ΗΚΑΙ, στη Δύναμη και στο Σήμερα, και το όπλο γράφεται ΑΠΩΝ.</span></div>
      ${b && codes}
    <//>
  </div>`;
}
