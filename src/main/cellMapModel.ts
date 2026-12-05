// Η πλευρά του main για την οθόνη «Χάρτης…» των Υπηρεσιών (shared/cellMapEdit.ts): διαβάζει το αρχείο της μονάδας (ποτέ δεν το γράφει),
// δίνει στην οθόνη τα κείμενα των κελιών (μετά τις αλλαγές γραμμών του χάρτη, cellEdit.ts), τις προτάσεις της παλιάς ανίχνευσης και τον αποθηκευμένο χάρτη, και δοκιμάζει το πρόχειρο με μια πραγματική μέρα
// σε αντίγραφο στη μνήμη, με τον ίδιο κώδικα που γράφει η εξαγωγή (cellFill.ts fillWithMap).
// ΗΚΑΙ (βήμα 3, shared/cellMapHk.ts): hkModelOf δίνει τα κείμενα, τα κελιά μέσα σε ενώσεις και τις επικεφαλίδες που η εφαρμογή αναγνωρίζει· χωρίς αλλαγές γραμμών.
// «Το αρχείο άλλαξε» (βήμα 4α, shared/cellMapMove.ts): όταν το αρχείο δεν έχει έτοιμο χάρτη αλλά μια προηγούμενη μορφή του είχε (ίδιο όνομα αρχείου, και η εφαρμογή
// έχει το αντίγραφό της, cellMapKeep.ts), το μοντέλο δίνει ως saved τον παλιό χάρτη μεταφερμένο στο νέο αρχείο και στο moved τι βρέθηκε· mapSource λέει στην εξαγωγή
// με ποιο αρχείο και ποιον χάρτη γεμίζει: το νέο αρχείο όταν είναι το ίδιο έντυπο, αλλιώς το αντίγραφο ώσπου ο χρήστης να αποθηκεύσει τον νέο χάρτη.
import { modelOfBuffer } from './bookModel';
import { xlsxBuffer } from './tplAdapt';
import { fillWithMap, tplHash, type MapFilled } from './cellFill';
import { RowOpError, rowOpsBuffer } from './cellEdit';
import { keepCopy, keptCopy } from './cellMapKeep';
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
  const oldSh = (await visible(p.copy)).find(x => x.name === m.sheet); const sh = sheetFor(sheets, oldSh, m, want);
  let old = p.copy; try { old = await rowOpsBuffer(p.copy, m.sheet, m.ops || []); } catch (e) { if (!(e instanceof RowOpError)) throw e; }
  const at = { old, oldSheet: m.sheet, was: mine.map(x => x.ref) };
  if (!oldSh || !sh) return { saved: null, moved: { same: 0, moved: [], lost: mine.map(x => ({ ref: x.ref, what: what(x) })), heads: [], opsLost: (m.ops || []).length, rows: [], cols: [], was: at.was, gone: m.sheet }, old, oldSheet: m.sheet };
  const a = sheetText(oldSh), b = sheetText(sh);
  if (sameForm(a, b, m)) return { saved: { ...m, hash, sheet: sh.name } };
  let plan = movePlan(a, b, m); let after = sh;
  if (plan.ops.length) {
    // το νέο αρχείο δεν δέχεται τις αλλαγές γραμμών (π.χ. η γραμμή έχει πια τύπο): μεταφέρονται μόνο τα κελιά, τις γραμμές τις ξανακάνει ο χρήστης
    try { after = (await visible(await rowOpsBuffer(src, sh.name, plan.ops))).find(x => x.name === sh.name) || sh; }
    catch (e) { if (!(e instanceof RowOpError)) throw e; plan = movePlan(a, b, m, 0); }
  }
  const r = moveMap(m, plan, a, sheetText(after), hash);
  const moved: MapMoved = { same: r.same, moved: r.moved, lost: r.lost.map(x => ({ ref: x.ref, what: what(x.slot) })), heads: r.heads, opsLost: plan.opsLost, rows: plan.rows, cols: plan.cols.map(c => rcRef(1, c).replace(/\d+$/, '')), was: at.was };
  return { saved: { ...r.map, sheet: sh.name }, moved, old, oldSheet: m.sheet };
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
const sameSeen = new Map<string, string>();   // το φύλλο του νέου αρχείου που είναι το ίδιο έντυπο· '' = κανένα
export async function mapSource(dir: string, name: string, buf: Buffer, s: AppState, kind: CellMap['kind'], phase?: Phase): Promise<MapSource> {
  const hash = tplHash(buf); const own = cellMapFor(s.settings, kind, hash, phase);
  if (own?.done) { try { await keepCopy(dir, hash, buf); } catch { /* χωρίς αντίγραφο ο χάρτης γεμίζει όπως πάντα */ } return {}; }
  const p = await priorKept(dir, s, kind, name, hash, phase); if (!p) return {};
  if (!own) {
    const key = [p.map.id, p.map.hash, p.map.slots.length, (p.map.ops || []).length, hash].join(':'); let same = sameSeen.get(key);
    if (same == null) {
      const a = (await visible(p.copy)).find(x => x.name === p.map.sheet), b = a && sheetFor(await visible(buf), a, p.map);
      same = a && b && sameForm(sheetText(a), sheetText(b), p.map) ? b.name : ''; if (sameSeen.size > 50) sameSeen.clear(); sameSeen.set(key, same);
    }
    if (same) return { map: { ...p.map, hash, sheet: same } };
  }
  return { copy: p.copy, warn: 'Το αρχείο «' + name + '» άλλαξε. Η εφαρμογή έβγαλε το έντυπο όπως ήταν πριν από την αλλαγή. Για να δεις τι άλλαξε, πάτα «Χάρτης…» στις Ρυθμίσεις › Αρχεία Excel.' };
}
// ops: οι αλλαγές γραμμών του πρόχειρου (η οθόνη τις στέλνει μετά από κάθε αλλαγή)· χωρίς αυτές ισχύουν όσες έχει ο αποθηκευμένος χάρτης για το φύλλο.
// Τα κείμενα, οι προτάσεις και η εικόνα (buf) είναι του εντύπου ΜΕΤΑ τις αλλαγές γραμμών· το hash μένει του αρχείου της μονάδας.
// moveTo: ο χρήστης ζήτησε «Μετάφερε τον χάρτη σε αυτό το φύλλο» (το φύλλο του χάρτη δεν υπάρχει πια)· αλλιώς η εφαρμογή βρίσκει μόνη της το φύλλο του χάρτη
export async function mapModelOf(file: string, s: AppState, phase: Phase, want?: string, ops?: RowOp[], keepDir?: string, moveTo?: boolean): Promise<{ model: MapModel; buf: Buffer; old?: Buffer; oldSheet?: string }> {
  const src = await xlsxBuffer(file); const hash = tplHash(src);
  const lex = buildLexicon({ lists: s.settings.lists });
  const own = cellMapFor(s.settings, 'services', hash, phase);
  const all = await visible(src); if (!all.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  // «Το αρχείο άλλαξε»: μόνο στο πρώτο άνοιγμα (με ops η οθόνη έχει ήδη το πρόχειρό της)
  const prior = !ops && !own?.done ? await priorKept(keepDir, s, 'services', base(file), hash, phase) : null;
  const car = prior ? await carry(prior, src, all, s, hash, moveTo ? want : undefined) : null;
  const saved = own || car?.saved || null;
  // η παλιά «Αντιστοίχιση…» αυτού του αρχείου (αν υπάρχει): οι απαντήσεις της γίνονται προτάσεις
  const prof = pickProfile(s, 'services')[0] ?? null;
  const read = async (data: Buffer | null, name?: string) => {
    const sheets = data ? await visible(data) : all;
    if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
    const hit = prof ? profileSheet(sheets, prof, 'services', s) : null;
    const pick = (name && sheets.find(x => x.name === name)) || (saved && sheets.find(x => x.name === saved.sheet)) || hit?.sheet || sheets.find(x => detectSvc(x, { lex })) || sheets[0];
    return { sheets, hit, pick };
  };
  const first = await read(null, want);
  const asked = ops ? asRowOps(ops) : first.pick.name === saved?.sheet ? saved.ops || [] : [];
  if (!asked) throw new Error('Οι αλλαγές γραμμών του χάρτη έχουν λάθος μορφή');
  const buf = await rowOpsBuffer(src, first.pick.name, asked);
  const { sheets, hit, pick } = asked.length ? await read(buf, first.pick.name) : first;
  const det: SvcSheet | null = hit && hit.sheet === pick ? hit.det as SvcSheet : detectSvc(pick, { lex });
  const targets = svcTargets(s, phasePosts(s, phase), phase);
  // γραμμές που είναι αντίγραφα (νέα υπηρεσία, νέα λίστα) έχουν ακόμα τη λέξη του μπλοκ που αντιγράφηκε: εκεί δεν προτείνεται τίποτα, τα λέει ο χρήστης
  const copies = copiedRows(asked);
  const props = (det ? proposeSvc(pick, det, matchSvc(det, targets, hit && hit.sheet === pick ? prof?.lst : null), targets) : []).filter(x => !copies.has(refRC(x.ref).r));
  const { texts, fx } = cellTexts(pick);
  const model: MapModel = { ok: true, file, name: base(file), hash, sheets: sheets.map(x => x.name), sheet: pick.name, phase, texts, fx, props, saved, ...(asked.length ? { ops: asked } : {}) };
  return { ...withMoved(model, car, !!own), buf };
}
function cellTexts(sh: SheetModel): { texts: Record<string, string>; fx: string[] } {
  const texts: Record<string, string> = {};
  sh.rows.forEach((row, r) => (row || []).forEach((v, c) => { const t = valueText(v).trim(); if (t) texts[rcRef(r + 1, c + 1)] = t.slice(0, 120); }));
  return { texts, fx: [...sh.fx].map(k => { const [r, c] = k.split(':').map(Number); return rcRef(r + 1, c + 1); }) };
}
// Η ΗΚΑΙ: το φύλλο (αυτό που ζητήθηκε, αλλιώς του αποθηκευμένου χάρτη, αλλιώς εκείνο όπου οι επικεφαλίδες που αναγνωρίζονται δίνουν τα περισσότερα κελιά)
export async function hkModelOf(file: string, s: AppState, want?: string, keepDir?: string, moveTo?: boolean): Promise<{ model: MapModel; buf: Buffer; old?: Buffer; oldSheet?: string }> {
  const buf = await xlsxBuffer(file); const hash = tplHash(buf);
  const own = cellMapFor(s.settings, 'hkai', hash);
  const sheets = await visible(buf);
  if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
  const prior = !own?.done ? await priorKept(keepDir, s, 'hkai', base(file), hash) : null;
  const car = prior ? await carry(prior, buf, sheets, s, hash, moveTo ? want : undefined) : null;
  const saved = own || car?.saved || null;
  const read = (sh: SheetModel) => { const t = sheetText(sh); const heads = proposeHeads(t, s.settings); return { ...t, heads, n: crossCells(heads, t).length }; };
  let pick = (want && sheets.find(x => x.name === want)) || (saved && sheets.find(x => x.name === saved.sheet)) || null; let got = pick ? read(pick) : null;
  // ordered: το πρώτο φύλλο κερδίζει στην ισοπαλία
  if (!pick || !got) for (const sh of sheets) { const r = read(sh); if (!got || r.n > got.n) { pick = sh; got = r; } }
  const { texts, fx, kids, heads } = got!;
  const model: MapModel = { ok: true, kind: 'hkai', file, name: base(file), hash, sheets: sheets.map(x => x.name), sheet: pick!.name, phase: s.settings.phase || 'sven', texts, fx, kids, heads, props: [], saved };
  return { ...withMoved(model, car, !!own), buf };
}
// τα κελιά μέσα σε ενώσεις, εκτός από το πρώτο κάθε ένωσης (μόνο όσα πέφτουν μέσα στο φύλλο που διαβάστηκε)
function mergeKids(sh: SheetModel): string[] {
  const out: string[] = []; const nR = sh.rows.length; const nC = sh.rows.reduce((a, row) => Math.max(a, row ? row.length : 0), 0);
  for (const m of sh.merges) for (let r = m.r1; r <= Math.min(m.r2, nR - 1); r++) for (let c = m.c1; c <= Math.min(m.c2, nC - 1); c++) if (r !== m.r1 || c !== m.c1) out.push(rcRef(r + 1, c + 1));
  return out;
}
// Ο χάρτης από το πρόχειρο της οθόνης, ελεγμένος όπως θα διαβαστεί από τις ρυθμίσεις (χαλασμένο κελί = δεν γίνεται χάρτης)
export function draftMap(req: MapTryReq | MapSaveReq, hash: string, o: { id: string; name: string; done: boolean }): CellMap {
  const hk = req.kind === 'hkai';
  const m = cellMapsOf({ cellMaps: [{ id: o.id, kind: hk ? 'hkai' : 'services', ...(hk ? {} : { phase: req.phase }), name: o.name, sheet: req.sheet, hash, done: o.done, slots: req.slots, skip: req.skip, ...(hk ? { heads: req.heads } : { ops: req.ops }) }] as CellMap[] })[0];
  if (!m || m.slots.length !== (req.slots || []).length) throw new Error('Ο χάρτης του προτύπου έχει κελί με λάθος μορφή');
  return m;
}
// Η δοκιμή: το έντυπο γεμάτο για τη μέρα (στη μνήμη) με το πρόχειρο
export async function mapTry(buf: Buffer, s: AppState, req: MapTryReq): Promise<MapFilled> {
  const m = draftMap(req, tplHash(buf), { id: 'δοκιμή', name: '', done: true });
  return fillWithMap(buf, m.kind === 'hkai' ? s : stateOn(s, req.phase, req.date), req.date, m);
}
