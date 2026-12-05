// Η πλευρά του main για την οθόνη «Χάρτης…» των Υπηρεσιών (shared/cellMapEdit.ts): διαβάζει το αρχείο της μονάδας (ποτέ δεν το γράφει),
// δίνει στην οθόνη τα κείμενα των κελιών (μετά τις αλλαγές γραμμών του χάρτη, cellEdit.ts), τις προτάσεις της παλιάς ανίχνευσης και τον αποθηκευμένο χάρτη, και δοκιμάζει το πρόχειρο με μια πραγματική μέρα
// σε αντίγραφο στη μνήμη, με τον ίδιο κώδικα που γράφει η εξαγωγή (cellFill.ts fillWithMap).
// ΗΚΑΙ (βήμα 3, shared/cellMapHk.ts): hkModelOf δίνει τα κείμενα, τα κελιά μέσα σε ενώσεις και τις επικεφαλίδες που η εφαρμογή αναγνωρίζει, μετά τις νέες γραμμές και
// στήλες του χάρτη («Πρόσθεσε στο έντυπο…», βήμα 4β, cellGrow.ts)· mapCopy = το έντυπο με τις αλλαγές του χάρτη, για το «Αποθήκευση αντιγράφου ως…».
// «Το αρχείο άλλαξε» (βήμα 4α, shared/cellMapMove.ts): όταν το αρχείο δεν έχει έτοιμο χάρτη αλλά μια προηγούμενη μορφή του είχε (ίδιο όνομα αρχείου, και η εφαρμογή
// έχει το αντίγραφό της, cellMapKeep.ts), το μοντέλο δίνει ως saved τον παλιό χάρτη μεταφερμένο στο νέο αρχείο και στο moved τι βρέθηκε· mapSource λέει στην εξαγωγή
// με ποιο αρχείο και ποιον χάρτη γεμίζει: το νέο αρχείο όταν είναι το ίδιο έντυπο, αλλιώς το αντίγραφο ώσπου ο χρήστης να αποθηκεύσει τον νέο χάρτη.
// Κελιά σε άλλα φύλλα του αρχείου (βήμα 5, λίστες ονομάτων, Θάλαμοι): sideModelOf δίνει στην οθόνη ένα άλλο φύλλο όπως είναι· στο «Το αρχείο άλλαξε» ένα άλλο φύλλο
// μετρά ως ίδιο μόνο όταν υπάρχει με το ίδιο όνομα και είναι το ίδιο έντυπο (sidesGone): αλλιώς τα κελιά του δεν μεταφέρονται και ο χρήστης τα λέει ξανά.
import { proposeBack } from './cellBack';
import { modelOfBuffer } from './bookModel';
import { xlsxBuffer } from './tplAdapt';
import { fillWithMap, tplHash, type MapFilled } from './cellFill';
import { RowOpError, rowOpsBuffer, rowOpsRun } from './cellEdit';
import { keepCopy, keptCopy } from './cellMapKeep';
import { outsSheet, proposeOuts } from './cellMapOuts';
import { pickProfile, profileSheet } from './tplLists';
import { buildLexicon } from '../shared/lexicon';
import { stateOn } from '../shared/rules';
import { asRowOps, cellMapFor, cellMapsOf, type CellMap, type MapSlot, type RowOp } from '../shared/cellMap';
import { copiedRows, mapServices, phasePosts, proposeSvc, rcRef, refRC, slotLabel, type MapModel, type MapMoved, type MapSaveReq, type MapTryReq } from '../shared/cellMapEdit';
import { colText, crossCells, proposeHeads, rowText } from '../shared/cellMapHk';
import { moveMap, movePlan, priorMaps, sameForm, type MoveSheet } from '../shared/cellMapMove';
import { detectSvc, matchSvc, svcTargets, type SvcSheet } from '../shared/unitLists';
import { valueText, type SheetModel } from '../shared/sheetModel';
import type { AppState, Phase } from '../shared/domain';

const base = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.xls[xm]?$/i, '');
const visible = async (data: Buffer): Promise<SheetModel[]> => (await modelOfBuffer(data)).filter(x => x.state === 'visible');
const sheetText = (sh: SheetModel): MoveSheet => ({ ...cellTexts(sh), kids: mergeKids(sh) });
// τα άλλα φύλλα του χάρτη m που στο νέο αρχείο λείπουν ή δεν είναι πια το ίδιο έντυπο
function sidesGone(m: CellMap, old: SheetModel[], now: SheetModel[]): Set<string> {
  const out = new Set<string>();
  for (const name of new Set(m.slots.map(x => x.sheet || '').filter(Boolean))) {
    const a = old.find(x => x.name === name), b = now.find(x => x.name === name);
    const slots = m.slots.filter(x => x.sheet === name).map(({ sheet: _s, ...x }) => x as MapSlot);
    if (!a || !b || !sameForm(sheetText(a), sheetText(b), { slots, ops: [] })) out.add(name);
  }
  return out;
}

// ---- «Το αρχείο άλλαξε»
// ο πιο πρόσφατος έτοιμος χάρτης του ίδιου εντύπου (ίδιο όνομα αρχείου, άλλη μορφή του) που η εφαρμογή έχει το αντίγραφό του· dir: ο φάκελος «Πρότυπα εντύπων»
interface Prior { map: CellMap; copy: Buffer }
async function priorKept(dir: string | undefined, s: AppState, kind: CellMap['kind'], name: string, hash: string, phase?: Phase): Promise<Prior | null> {
  if (!dir) return null;
  // ordered: ο πιο πρόσφατος χάρτης πρώτος
  for (const m of priorMaps(s.settings, kind, name, hash, phase)) { const copy = await keptCopy(dir, m.hash); if (copy) return { map: m, copy }; }
  return null;
}
// τι έγραφε η εφαρμογή σε ένα κελί του χάρτη, για τη λίστα «δεν βρέθηκαν»
function whatOf(s: AppState, m: CellMap): (x: MapSlot) => string {
  const svcs = m.kind === 'services' ? mapServices(s, m.phase || s.settings.phase || 'sven') : [];
  return x => (x.t === 'count' ? rowText(x.row, s.settings) + ' × ' + colText(x.col, s.settings) : slotLabel(x, svcs, m.slots));
}
// saved: ο χάρτης για το νέο αρχείο (ο ίδιος όταν το έντυπο είναι το ίδιο, αλλιώς ο μεταφερμένος, ποτέ done)· old: το παλιό έντυπο όπως έβγαινε, για την εικόνα «Όπως ήταν»
interface Carried { saved: CellMap | null; moved?: MapMoved; old?: Buffer; oldSheet?: string }
// Το φύλλο του νέου αρχείου για τον χάρτη m: αυτό που ζήτησε ο χρήστης, αλλιώς το φύλλο με το όνομα του χάρτη, αλλιώς (το φύλλο άλλαξε όνομα)
// το μόνο φύλλο ή εκείνο που είναι το ίδιο έντυπο. Η εξαγωγή και η οθόνη διαλέγουν με τον ίδιο τρόπο.
function sheetFor(sheets: SheetModel[], oldSh: SheetModel | undefined, m: CellMap, want?: string): SheetModel | undefined {
  return sheets.find(x => x.name === (want || m.sheet)) || (want ? undefined : sheets.length === 1 ? sheets[0] : oldSh && sheets.find(x => sameForm(sheetText(oldSh), sheetText(x), m)));
}
async function carry(p: Prior, src: Buffer, sheets: SheetModel[], s: AppState, hash: string, want?: string): Promise<Carried> {
  const m = p.map; const what = whatOf(s, m); const mine = m.slots.filter(x => !x.sheet);
  const olds = await visible(p.copy); const oldSh = olds.find(x => x.name === m.sheet); const sh = sheetFor(sheets, oldSh, m, want);
  let old = p.copy; let ran = false; try { old = await rowOpsBuffer(p.copy, m.sheet, m.ops || []); ran = true; } catch (e) { if (!(e instanceof RowOpError)) throw e; }
  const at = { old, oldSheet: m.sheet, was: mine.map(x => x.ref) };
  if (!oldSh || !sh) return { saved: null, moved: { same: 0, moved: [], lost: mine.map(x => ({ ref: x.ref, what: what(x) })), heads: [], opsLost: (m.ops || []).length, rows: [], cols: [], was: at.was, gone: m.sheet }, old, oldSheet: m.sheet };
  const a = sheetText(oldSh), b = sheetText(sh); const gone = sidesGone(m, olds, sheets);
  if (!gone.size && sameForm(a, b, m)) return { saved: { ...m, hash, sheet: sh.name } };
  if (!gone.size && ran && (await opsInside(old, m, sh))) return { saved: { ...flat(m), hash, sheet: sh.name } };
  let plan = movePlan(a, b, m); let after = sh;
  if (plan.ops.length) {
    // το νέο αρχείο δεν δέχεται τις αλλαγές γραμμών (π.χ. η γραμμή έχει πια τύπο): μεταφέρονται μόνο τα κελιά, τις γραμμές τις ξανακάνει ο χρήστης
    try { after = (await visible(await rowOpsBuffer(src, sh.name, plan.ops))).find(x => x.name === sh.name) || sh; }
    catch (e) { if (!(e instanceof RowOpError)) throw e; plan = movePlan(a, b, m, 0); }
  }
  const oldAfter = ran && m.ops?.length ? (await visible(old)).find(x => x.name === m.sheet) : undefined;
  const r = moveMap(m, plan, a, sheetText(after), hash, oldAfter ? sheetText(oldAfter) : a, gone);
  const moved: MapMoved = { same: r.same, moved: r.moved, lost: r.lost.map(x => ({ ref: x.ref, what: what(x.slot) })), heads: r.heads, opsLost: plan.opsLost, rows: plan.rows, cols: plan.cols.map(c => rcRef(1, c).replace(/\d+$/, '')), was: at.was };
  return { saved: { ...r.map, sheet: sh.name }, moved, old, oldSheet: m.sheet };
}
// Ο χάρτης χωρίς αλλαγές γραμμών: τα κελιά του μένουν εκεί που είναι (μετρούν ήδη τις γραμμές μετά τις αλλαγές)
function flat(m: CellMap): CellMap { const { ops: _ops, ...rest } = m; return rest; }
// Το νέο αρχείο είναι το παλιό έντυπο ΜΕ τις αλλαγές γραμμών του χάρτη μέσα του (η μονάδα κράτησε το «Αποθήκευση αντιγράφου ως…» ως δικό της αρχείο):
// ο χάρτης ισχύει όπως είναι, χωρίς τις αλλαγές. after = το αντίγραφο της εφαρμογής μετά τις αλλαγές του χάρτη
async function opsInside(after: Buffer, m: CellMap, now: SheetModel): Promise<boolean> {
  if (!m.ops?.length) return false;
  const a = (await visible(after)).find(x => x.name === m.sheet);
  return !!a && sameForm(sheetText(a), sheetText(now), { slots: m.slots, ops: [] });
}
// Τι λέει η οθόνη για τη μεταφορά: μόνο στο φύλλο του χάρτη (σε άλλο φύλλο του αρχείου δεν έχει νόημα)· όταν το φύλλο του χάρτη δεν βρέθηκε (gone), σε κάθε
// φύλλο, ώσπου ο χρήστης να πει πού πάει ο χάρτης. seen: το αρχείο έχει ήδη πρόχειρο του χρήστη, οπότε τις νέες θέσεις τις έχει δει.
function withMoved(model: MapModel, car: Carried | null, own: boolean): { model: MapModel; old?: Buffer; oldSheet?: string } {
  const mv = car?.moved; if (!mv || (mv.gone ? own : model.sheet !== model.saved?.sheet)) return { model };
  return { model: { ...model, moved: own ? { ...mv, seen: true } : mv }, ...(car.old ? { old: car.old, oldSheet: car.oldSheet } : {}) };
}
// Με ποιο αρχείο και ποιον χάρτη γεμίζει η εξαγωγή το έντυπο της μονάδας (buf = το αρχείο της όπως είναι τώρα):
//   {}             = όπως πάντα (το αρχείο έχει έτοιμο χάρτη, ή δεν υπάρχει προηγούμενη μορφή του με χάρτη)
//   { map }        = το ίδιο έντυπο αποθηκευμένο ξανά (ίδια κείμενα, τύποι, ενώσεις): γεμίζει το νέο αρχείο με τον χάρτη που είχε
//   { copy, warn } = το έντυπο άλλαξε: γεμίζει το αντίγραφο που κρατά η εφαρμογή και η εξαγωγή το λέει, ώσπου ο χρήστης να αποθηκεύσει τον χάρτη του νέου αρχείου
export interface MapSource { map?: CellMap; copy?: Buffer; warn?: string }
const sameSeen = new Map<string, { sheet: string; flat: boolean }>();   // το φύλλο του νέου αρχείου που είναι το ίδιο έντυπο ('' = κανένα)· flat: έχει μέσα του τις αλλαγές γραμμών του χάρτη
export async function mapSource(dir: string, name: string, buf: Buffer, s: AppState, kind: CellMap['kind'], phase?: Phase): Promise<MapSource> {
  const hash = tplHash(buf); const own = cellMapFor(s.settings, kind, hash, phase);
  if (own?.done) { try { await keepCopy(dir, hash, buf); } catch { /* χωρίς αντίγραφο ο χάρτης γεμίζει όπως πάντα */ } return {}; }
  const p = await priorKept(dir, s, kind, name, hash, phase); if (!p) return {};
  if (!own) {
    const key = [p.map.id, p.map.hash, p.map.slots.length, (p.map.ops || []).length, hash].join(':'); let same = sameSeen.get(key);
    if (same == null) {
      const now = await visible(buf); const olds = await visible(p.copy); const a = olds.find(x => x.name === p.map.sheet), b = a && sheetFor(now, a, p.map);
      const sides = !sidesGone(p.map, olds, now).size;   // τα άλλα φύλλα με κελιά του χάρτη είναι κι αυτά τα ίδια
      same = { sheet: sides && a && b && sameForm(sheetText(a), sheetText(b), p.map) ? b.name : '', flat: false };
      if (sides && !same.sheet && p.map.ops?.length) {
        const b2 = now.find(x => x.name === p.map.sheet) || (now.length === 1 ? now[0] : undefined); let after: Buffer | null = null;
        try { after = await rowOpsBuffer(p.copy, p.map.sheet, p.map.ops); } catch (e) { if (!(e instanceof RowOpError)) throw e; }
        if (b2 && after && (await opsInside(after, p.map, b2))) same = { sheet: b2.name, flat: true };
      }
      if (sameSeen.size > 50) sameSeen.clear(); sameSeen.set(key, same);
    }
    if (same.sheet) return { map: { ...(same.flat ? flat(p.map) : p.map), hash, sheet: same.sheet } };
  }
  return { copy: p.copy, warn: 'Το αρχείο «' + name + '» άλλαξε. Η εφαρμογή έβγαλε το έντυπο όπως ήταν πριν από την αλλαγή. Για να δεις τι άλλαξε, πάτα «Χάρτης…» στις Ρυθμίσεις › Αρχεία Excel.' };
}
// ops: οι αλλαγές γραμμών του πρόχειρου (η οθόνη τις στέλνει μετά από κάθε αλλαγή)· χωρίς αυτές ισχύουν όσες έχει ο αποθηκευμένος χάρτης για το φύλλο.
// Τα κείμενα, οι προτάσεις και η εικόνα (buf) είναι του εντύπου ΜΕΤΑ τις αλλαγές γραμμών· το hash μένει του αρχείου της μονάδας.
// moveTo: ο χρήστης ζήτησε «Μετάφερε τον χάρτη σε αυτό το φύλλο» (το φύλλο του χάρτη δεν υπάρχει πια)· αλλιώς η εφαρμογή βρίσκει μόνη της το φύλλο του χάρτη
// kind 'outs' (βήμα 5β): το αρχείο Εξοδούχων της μονάδας. Ίδια οθόνη χωρίς θέσεις υπηρεσιών και χωρίς φάση· οι προτάσεις είναι οι λίστες που βρίσκει η ανίχνευση (cellMapOuts.ts).
export async function mapModelOf(file: string, s: AppState, phase: Phase, want?: string, ops?: RowOp[], keepDir?: string, moveTo?: boolean, kind: 'services' | 'outs' = 'services'): Promise<{ model: MapModel; buf: Buffer; old?: Buffer; oldSheet?: string }> {
  const src = await xlsxBuffer(file); const hash = tplHash(src); const svc = kind === 'services'; const ph = svc ? phase : undefined; const place = s.settings.place;
  const lex = buildLexicon({ lists: s.settings.lists });
  const own = cellMapFor(s.settings, kind, hash, ph);
  const all = await visible(src); if (!all.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  // «Το αρχείο άλλαξε»: μόνο στο πρώτο άνοιγμα (με ops η οθόνη έχει ήδη το πρόχειρό της)
  const prior = !ops && !own?.done ? await priorKept(keepDir, s, kind, base(file), hash, ph) : null;
  const car = prior ? await carry(prior, src, all, s, hash, moveTo ? want : undefined) : null;
  const saved = own || car?.saved || null;
  // η παλιά «Αντιστοίχιση…» αυτού του αρχείου (αν υπάρχει): οι απαντήσεις της γίνονται προτάσεις
  const prof = svc ? pickProfile(s, 'services')[0] ?? null : null;
  const outsAt = svc || want || saved ? null : await outsSheet(src, all.map(x => x.name), place);   // Εξοδούχοι: το φύλλο όπου η ανίχνευση βρίσκει τη λίστα
  const read = async (data: Buffer | null, name?: string) => {
    const sheets = data ? await visible(data) : all;
    if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
    const hit = prof ? profileSheet(sheets, prof, 'services', s) : null;
    const pick = (name && sheets.find(x => x.name === name)) || (saved && sheets.find(x => x.name === saved.sheet)) || hit?.sheet || (svc ? sheets.find(x => detectSvc(x, { lex })) : sheets.find(x => x.name === outsAt)) || sheets[0];
    return { sheets, hit, pick };
  };
  const first = await read(null, want);
  const asked = ops ? asRowOps(ops) : first.pick.name === saved?.sheet ? saved.ops || [] : [];
  if (!asked) throw new Error('Οι αλλαγές γραμμών του χάρτη έχουν λάθος μορφή');
  const buf = await rowOpsBuffer(src, first.pick.name, asked);
  const { sheets, hit, pick } = asked.length ? await read(buf, first.pick.name) : first;
  const det: SvcSheet | null = !svc ? null : hit && hit.sheet === pick ? hit.det as SvcSheet : detectSvc(pick, { lex });
  const targets = svc ? svcTargets(s, phasePosts(s, phase), phase) : [];
  // γραμμές που είναι αντίγραφα (νέα υπηρεσία, νέα λίστα) έχουν ακόμα τη λέξη του μπλοκ που αντιγράφηκε: εκεί δεν προτείνεται τίποτα, τα λέει ο χρήστης
  const copies = copiedRows(asked);
  const found = svc ? (det ? proposeSvc(pick, det, matchSvc(det, targets, hit && hit.sheet === pick ? prof?.lst : null), targets) : []) : await proposeOuts(buf, pick.name, place, 'out:OUT');
  const props = found.filter(x => !copies.has(refRC(x.ref).r));
  const { texts, fx } = cellTexts(pick);
  const model: MapModel = { ok: true, ...(svc ? {} : { kind }), file, name: base(file), hash, sheets: sheets.map(x => x.name), sheet: pick.name, phase, texts, fx, props, saved, ...(asked.length ? { ops: asked } : {}) };
  return { ...withMoved(model, car, !!own), buf };
}
// Ένα ΑΛΛΟ φύλλο του αρχείου (βήμα 5): τα κείμενα και οι τύποι του όπως είναι στο αρχείο της μονάδας (οι αλλαγές γραμμών του χάρτη αφορούν μόνο το φύλλο του χάρτη).
// Δεν έχει saved: τα κελιά του τα κρατά το πρόχειρο της οθόνης, με το όνομα του φύλλου. Προτάσεις: μια λίστα εξοδούχων ή παραμενόντων, όταν η ανίχνευση τη βρίσκει εκεί
// (cellMapOuts.ts· όχι στην ΗΚΑΙ): π.χ. το φύλλο «ΠΑΡΑΜΕΝΟΝΤΕΣ» του αρχείου Εξοδούχων, ή ένα φύλλο «ΕΞΟΔΟΥΧΟΙ» μέσα στο αρχείο υπηρεσιών.
export async function sideModelOf(file: string, s: AppState, phase: Phase, sheet: string, kind: CellMap['kind'] = 'services'): Promise<{ model: MapModel; buf: Buffer }> {
  const src = await xlsxBuffer(file); const sheets = await visible(src); const sh = sheets.find(x => x.name === sheet);
  if (!sh) throw new Error('Το αρχείο δεν έχει φύλλο «' + sheet + '»');
  const t = sheetText(sh); const props = kind === 'hkai' ? await proposeBack(src, sh, s) : await proposeOuts(src, sh.name, s.settings.place);
  return { model: { ok: true, ...(kind === 'services' ? {} : { kind }), file, name: base(file), hash: tplHash(src), sheets: sheets.map(x => x.name), sheet: sh.name, phase, texts: t.texts, fx: t.fx, kids: t.kids, props, saved: null, side: true }, buf: src };
}
function cellTexts(sh: SheetModel): { texts: Record<string, string>; fx: string[] } {
  const texts: Record<string, string> = {};
  sh.rows.forEach((row, r) => (row || []).forEach((v, c) => { const t = valueText(v).trim(); if (t) texts[rcRef(r + 1, c + 1)] = t.slice(0, 120); }));
  return { texts, fx: [...sh.fx].map(k => { const [r, c] = k.split(':').map(Number); return rcRef(r + 1, c + 1); }) };
}
// Η ΗΚΑΙ: το φύλλο (αυτό που ζητήθηκε, αλλιώς του αποθηκευμένου χάρτη, αλλιώς εκείνο όπου οι επικεφαλίδες που αναγνωρίζονται δίνουν τα περισσότερα κελιά).
// ops: οι νέες γραμμές και στήλες του πρόχειρου («Πρόσθεσε στο έντυπο…»)· χωρίς αυτές ισχύουν όσες έχει ο αποθηκευμένος χάρτης. Τα κείμενα και η εικόνα (buf) είναι ΜΕΤΑ από αυτές.
export async function hkModelOf(file: string, s: AppState, want?: string, keepDir?: string, moveTo?: boolean, ops?: RowOp[]): Promise<{ model: MapModel; buf: Buffer; old?: Buffer; oldSheet?: string }> {
  const src = await xlsxBuffer(file); const hash = tplHash(src);
  const own = cellMapFor(s.settings, 'hkai', hash);
  const sheets = await visible(src);
  if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  const prior = !ops && !own?.done ? await priorKept(keepDir, s, 'hkai', base(file), hash) : null;
  const car = prior ? await carry(prior, src, sheets, s, hash, moveTo ? want : undefined) : null;
  const saved = own || car?.saved || null;
  const read = (sh: SheetModel) => { const t = sheetText(sh); const heads = proposeHeads(t, s.settings); return { ...t, heads, n: crossCells(heads, t).length }; };
  let pick = (want && sheets.find(x => x.name === want)) || (saved && sheets.find(x => x.name === saved.sheet)) || null; let got = pick ? read(pick) : null;
  // ordered: το πρώτο φύλλο κερδίζει στην ισοπαλία
  if (!pick || !got) for (const sh of sheets) { const r = read(sh); if (!got || r.n > got.n) { pick = sh; got = r; } }
  const asked = ops ? asRowOps(ops) : pick!.name === saved?.sheet ? saved.ops || [] : [];
  if (!asked) throw new Error('Οι αλλαγές του εντύπου έχουν λάθος μορφή');
  const run = await rowOpsRun(src, pick!.name, asked);
  if (asked.length) { const sh = (await visible(run.buf)).find(x => x.name === pick!.name); if (!sh) throw new Error('Το αρχείο δεν έχει φύλλο «' + pick!.name + '»'); pick = sh; got = read(sh); }
  const { texts, fx, kids, heads } = got!;
  const model: MapModel = { ok: true, kind: 'hkai', file, name: base(file), hash, sheets: sheets.map(x => x.name), sheet: pick!.name, phase: s.settings.phase || 'sven', texts, fx, kids, heads, props: await proposeBack(run.buf, pick!, s), saved,
    spans: spansOf(pick!), ...(asked.length ? { ops: asked } : {}), ...(run.notes.length ? { opNotes: run.notes } : {}) };
  return { ...withMoved(model, car, !!own), buf: run.buf };
}
// το πρώτο κελί κάθε ένωσης → [γραμμές, στήλες] που πιάνει
function spansOf(sh: SheetModel): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {}; for (const m of sh.merges) out[rcRef(m.r1 + 1, m.c1 + 1)] = [m.r2 - m.r1 + 1, m.c2 - m.c1 + 1];
  return out;
}
/**
 * «Αποθήκευση αντιγράφου ως…»: το έντυπο της μονάδας με τις αλλαγές γραμμών και στηλών του πρόχειρου, χωρίς τους αριθμούς και τα ονόματα μιας μέρας.
 * @throws RowOpError όταν μια αλλαγή δεν γίνεται· Error όταν οι αλλαγές δεν διαβάζονται
 */
export async function mapCopy(file: string, sheet: string, ops: unknown): Promise<Buffer> {
  const asked = asRowOps(ops); if (!asked) throw new Error('Οι αλλαγές του εντύπου έχουν λάθος μορφή');
  return rowOpsBuffer(await xlsxBuffer(file), sheet, asked);
}
// τα κελιά μέσα σε ενώσεις, εκτός από το πρώτο κάθε ένωσης (μόνο όσα πέφτουν μέσα στο φύλλο που διαβάστηκε)
function mergeKids(sh: SheetModel): string[] {
  const out: string[] = []; const nR = sh.rows.length; const nC = sh.rows.reduce((a, row) => Math.max(a, row ? row.length : 0), 0);
  for (const m of sh.merges) for (let r = m.r1; r <= Math.min(m.r2, nR - 1); r++) for (let c = m.c1; c <= Math.min(m.c2, nC - 1); c++) if (r !== m.r1 || c !== m.c1) out.push(rcRef(r + 1, c + 1));
  return out;
}
// Ο χάρτης από το πρόχειρο της οθόνης, ελεγμένος όπως θα διαβαστεί από τις ρυθμίσεις (χαλασμένο κελί = δεν γίνεται χάρτης)
export function draftMap(req: MapTryReq | MapSaveReq, hash: string, o: { id: string; name: string; done: boolean }): CellMap {
  const hk = req.kind === 'hkai'; const kind: CellMap['kind'] = hk ? 'hkai' : req.kind === 'outs' ? 'outs' : 'services';
  const m = cellMapsOf({ cellMaps: [{ id: o.id, kind, ...(kind === 'services' ? { phase: req.phase } : {}), name: o.name, sheet: req.sheet, hash, done: o.done, slots: req.slots, skip: req.skip, ...(hk ? { heads: req.heads } : {}), ops: req.ops, grow: req.grow }] as CellMap[] })[0];
  if (!m || m.slots.length !== (req.slots || []).length) throw new Error('Ο χάρτης του προτύπου έχει κελί με λάθος μορφή');
  return m;
}
// Η δοκιμή: το έντυπο γεμάτο για τη μέρα (στη μνήμη) με το πρόχειρο
export async function mapTry(buf: Buffer, s: AppState, req: MapTryReq): Promise<MapFilled> {
  const m = draftMap(req, tplHash(buf), { id: 'δοκιμή', name: '', done: true });
  return fillWithMap(buf, m.kind === 'services' ? stateOn(s, req.phase, req.date) : s, req.date, m);
}
