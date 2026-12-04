// Η πλευρά του main για την οθόνη «Χάρτης…» των Υπηρεσιών (shared/cellMapEdit.ts): διαβάζει το αρχείο της μονάδας (ποτέ δεν το γράφει),
// δίνει στην οθόνη τα κείμενα των κελιών (μετά τις αλλαγές γραμμών του χάρτη, cellEdit.ts), τις προτάσεις της παλιάς ανίχνευσης και τον αποθηκευμένο χάρτη, και δοκιμάζει το πρόχειρο με μια πραγματική μέρα
// σε αντίγραφο στη μνήμη, με τον ίδιο κώδικα που γράφει η εξαγωγή (cellFill.ts fillWithMap).
import { modelOfBuffer } from './bookModel';
import { xlsxBuffer } from './tplAdapt';
import { fillWithMap, tplHash, type MapFilled } from './cellFill';
import { rowOpsBuffer } from './cellEdit';
import { pickProfile, profileSheet } from './tplLists';
import { buildLexicon } from '../shared/lexicon';
import { stateOn } from '../shared/rules';
import { asRowOps, cellMapFor, cellMapsOf, type CellMap, type RowOp } from '../shared/cellMap';
import { copiedRows, phasePosts, proposeSvc, rcRef, refRC, type MapModel, type MapSaveReq, type MapTryReq } from '../shared/cellMapEdit';
import { detectSvc, matchSvc, svcTargets, type SvcSheet } from '../shared/unitLists';
import { valueText, type SheetModel } from '../shared/sheetModel';
import type { AppState, Phase } from '../shared/domain';

const base = (file: string) => file.replace(/^.*[\\/]/, '').replace(/\.xls[xm]?$/i, '');
// ops: οι αλλαγές γραμμών του πρόχειρου (η οθόνη τις στέλνει μετά από κάθε αλλαγή)· χωρίς αυτές ισχύουν όσες έχει ο αποθηκευμένος χάρτης για το φύλλο.
// Τα κείμενα, οι προτάσεις και η εικόνα (buf) είναι του εντύπου ΜΕΤΑ τις αλλαγές γραμμών· το hash μένει του αρχείου της μονάδας.
export async function mapModelOf(file: string, s: AppState, phase: Phase, want?: string, ops?: RowOp[]): Promise<{ model: MapModel; buf: Buffer }> {
  const src = await xlsxBuffer(file); const hash = tplHash(src);
  const lex = buildLexicon({ lists: s.settings.lists });
  const saved = cellMapFor(s.settings, 'services', hash, phase);
  // η παλιά «Αντιστοίχιση…» αυτού του αρχείου (αν υπάρχει): οι απαντήσεις της γίνονται προτάσεις
  const prof = pickProfile(s, 'services')[0] ?? null;
  const read = async (data: Buffer, name?: string) => {
    const sheets = (await modelOfBuffer(data)).filter(x => x.state === 'visible');
    if (!sheets.length) throw new Error('Το αρχείο δεν έχει φύλλο που φαίνεται');
    const hit = prof ? profileSheet(sheets, prof, 'services', s) : null;
    const pick = (name && sheets.find(x => x.name === name)) || (saved && sheets.find(x => x.name === saved.sheet)) || hit?.sheet || sheets.find(x => detectSvc(x, { lex })) || sheets[0];
    return { sheets, hit, pick };
  };
  const first = await read(src, want);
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
  return { model: { ok: true, file, name: base(file), hash, sheets: sheets.map(x => x.name), sheet: pick.name, phase, texts, fx, props, saved, ...(asked.length ? { ops: asked } : {}) }, buf };
}
function cellTexts(sh: SheetModel): { texts: Record<string, string>; fx: string[] } {
  const texts: Record<string, string> = {};
  sh.rows.forEach((row, r) => (row || []).forEach((v, c) => { const t = valueText(v).trim(); if (t) texts[rcRef(r + 1, c + 1)] = t.slice(0, 120); }));
  return { texts, fx: [...sh.fx].map(k => { const [r, c] = k.split(':').map(Number); return rcRef(r + 1, c + 1); }) };
}
// Ο χάρτης από το πρόχειρο της οθόνης, ελεγμένος όπως θα διαβαστεί από τις ρυθμίσεις (χαλασμένο κελί = δεν γίνεται χάρτης)
export function draftMap(req: MapTryReq | MapSaveReq, hash: string, o: { id: string; name: string; done: boolean }): CellMap {
  const m = cellMapsOf({ cellMaps: [{ id: o.id, kind: 'services', phase: req.phase, name: o.name, sheet: req.sheet, hash, done: o.done, slots: req.slots, skip: req.skip, ops: req.ops }] as CellMap[] })[0];
  if (!m || m.slots.length !== (req.slots || []).length) throw new Error('Ο χάρτης του προτύπου έχει κελί με λάθος μορφή');
  return m;
}
// Η δοκιμή: το έντυπο γεμάτο για τη μέρα (στη μνήμη) με το πρόχειρο
export async function mapTry(buf: Buffer, s: AppState, req: MapTryReq): Promise<MapFilled> {
  const m = draftMap(req, tplHash(buf), { id: 'δοκιμή', name: '', done: true });
  return fillWithMap(buf, stateOn(s, req.phase, req.date), req.date, m);
}
