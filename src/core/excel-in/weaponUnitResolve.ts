// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The weapons file of ANOTHER unit: what each item of the file means (category, seat or place word, holder).
// Purpose: `resolveWeapons` (raw items -> `Resolved` per item, plus the lists of words the user may answer: types, place
//   words and holder words) and the types of the result.
// Does NOT: read the sheets (weaponUnit.ts), plan the import (weaponUnitPlan.ts) or change anything.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/weaponUnit.ts, #373). `resolveWeapons` was one function of 115 lines; it is split in helpers
//   for the size limit of rule 6, with the same order of steps (the words are counted in the same order).
// Covering test: test/weapon-unit.test.ts.
import { normGreek } from '../lib/text';
import { buildLexicon, normText, phraseKey, type Lexicon } from './lexicon';
import { baseRank, type State } from './rosterUnit';
import { assetCfgOf, placeWord } from '../assets/assets';
import { normPos, normRack, normWeapon } from '../weapons/weaponKeys';
import type { WeaponProfile } from '../model/tplStore';
import type { AppState } from '../model/state';
import type { AssetCat, AssetCfg, PlaceWord } from '../model/assets';
import type { Settings } from '../model/settings';
import type { RawSheet } from './roster';
import {
  MEANS_HINT, MEANS_SET, STATUS_WORD, blankWord, catRef, meansLabel, placeKey, placeParts, readWeaponBook, setKey, titleCat, toks, typeCat,
  type RawItem, type WSheetView, type WeaponRead,
} from './weaponUnit';

export interface WWord { key: string; text: string; n: number; state: State; value: string; suggest?: string; suggestText?: string; why: string }
export interface Cand { k: 'person' | 'cadre'; id: number | string; rank: string; active: boolean; label: string; room?: number | null }

export interface Resolved {
  holder: { t: 'free' } | { t: 'person'; k: 'person' | 'cadre'; id: number | string; label: string } | { t: 'absent'; text: string } | { t: 'ambiguous'; text: string; n: number } | { t: 'rankdiff'; text: string } | { t: 'wait'; text: string } | { t: 'skip' };
  cat: AssetCat | null; catWait: string; type: string;
  seat: { rack: string; wpos: string } | null; word: string; wordMeans: PlaceWord['means'] | ''; wordIgnored: boolean;
  note: string; markedHeld: boolean; markedFree: boolean;
}
export interface WResolved { read: WeaponRead; items: { it: RawItem; res: Resolved }[]; typeWords: WWord[]; placeWords: WWord[]; holderWords: WWord[]; sheets: WSheetView[]; cfg: AssetCfg }
export interface WIn { settings: Settings; people: AppState['people']; cadreList: AppState['cadreList']; sheets: RawSheet[]; prof: WeaponProfile }

type SheetCat = { cat: AssetCat | null; state: State; why: string };
type TypeWord = WWord & { sheets: Set<string> };
/** What the resolve of one item needs: the settings, the profile, the holders by name and the words counted so far. */
interface Rx {
  cfg: AssetCfg; prof: WeaponProfile; lex: Lexicon;
  idx: Map<string, Cand[]>; byInitial: Map<string, Cand[]>; sheetCat: Map<string, SheetCat>;
  typeW: Map<string, TypeWord>; placeW: Map<string, WWord>; holdW: Map<string, WWord>;
}

const lcName = (c: { last: string; first: string }) => c.last + ' ' + c.first;
/** The holders by the words of the full name (the order does not count), with the father's name or without it, and by surname and initial. */
function holderIndex(o: WIn): Pick<Rx, 'idx' | 'byInitial'> {
  const idx = new Map<string, Cand[]>(); const byInitial = new Map<string, Cand[]>();
  const add = (m: Map<string, Cand[]>, k: string, c: Cand) => { const l = m.get(k); if (l) l.push(c); else m.set(k, [c]); };
  const cand = (k: 'person' | 'cadre', x: { id: number | string; rank: string; active?: boolean; last: string; first: string; room?: number | null }): Cand => ({ k, id: x.id, rank: x.rank, active: !!x.active, label: lcName(x), room: x.room });
  for (const p of o.people) { const c = cand('person', p); add(idx, setKey(toks(p.last + ' ' + p.first)), c); if (p.father) add(idx, setKey(toks(p.last + ' ' + p.first + ' ' + p.father)), c); }
  for (const c of o.cadreList) add(idx, setKey(toks(c.last + ' ' + c.first)), cand('cadre', c));
  for (const p of o.people) add(byInitial, setKey(toks(p.last)) + '|' + normGreek(p.first).charAt(0), cand('person', p));
  for (const c of o.cadreList) add(byInitial, setKey(toks(c.last)) + '|' + normGreek(c.first).charAt(0), cand('cadre', c));
  return { idx, byInitial };
}

/** The category of each sheet of items: the user's pick, the one category its types belong to, the one its title says, or none. */
function sheetCategories(read: WeaponRead, prof: WeaponProfile, cfg: AssetCfg): Map<string, SheetCat> {
  const bySheet = new Map<string, RawItem[]>(); for (const it of read.items) { const l = bySheet.get(it.sheet); if (l) l.push(it); else bySheet.set(it.sheet, [it]); }
  const sheetCat = new Map<string, SheetCat>();
  for (const v of read.sheets) {
    if (v.role !== 'items') continue;
    const given = prof.cats[v.name]; const mineCat = catRef(cfg, given || '');
    if (mineCat) { sheetCat.set(v.name, { cat: mineCat, state: 'mine', why: 'το όρισες εσύ' }); continue; }
    const items = bySheet.get(v.name) || []; const known = new Set(items.map(i => typeCat(cfg, i.type)?.id).filter(Boolean) as string[]);
    if (known.size === 1) { sheetCat.set(v.name, { cat: cfg.cats.find(c => c.id === [...known][0])!, state: 'sure', why: 'οι τύποι του φύλλου ανήκουν σε αυτή την κατηγορία' }); continue; }
    if (known.size > 1) { sheetCat.set(v.name, { cat: null, state: 'unknown', why: 'οι τύποι του φύλλου ανήκουν σε διαφορετικές κατηγορίες· κάθε τύπος αντιστοιχίζεται μόνος του' }); continue; }
    const t = titleCat(cfg, v.title + ' ' + v.name);
    sheetCat.set(v.name, t ? { cat: t, state: 'suggest', why: 'ο τίτλος του φύλλου μιλά για «' + t.name + '»' } : { cat: null, state: 'unknown', why: 'ο τίτλος και ο τύπος δεν λένε κατηγορία' });
  }
  for (const v of read.sheets) { const c = sheetCat.get(v.name); if (c) { v.cat = c.cat?.id || ''; v.catState = c.state; v.catWhy = c.why; } }
  return sheetCat;
}

/** What a place word means: the user's pick, the word of the Ρυθμίσεις, a proposal from its look, or unknown. */
function placeState(rx: Rx, text: string): { means: PlaceWord['means'] | 'ignore' | ''; state: State; suggest?: PlaceWord['means']; why: string } {
  const k = placeKey(text); const pick = rx.prof.places[k];
  if (pick !== undefined) return { means: pick === 'ignore' ? 'ignore' : MEANS_SET.has(pick as never) ? (pick as PlaceWord['means']) : '', state: pick === 'ignore' ? 'ignored' : 'mine', why: '' };
  const w = placeWord(rx.cfg, text); if (w) return { means: w.means, state: 'sure', why: 'λέξη θέσης των Ρυθμίσεων' };
  const h = MEANS_HINT.find(x => x[0].test(normText(text)));
  return h ? { means: '', state: 'suggest', suggest: h[1], why: 'μοιάζει με «' + meansLabel(h[1]) + '»' } : { means: '', state: 'unknown', why: 'άγνωστη λέξη' };
}

/** The category of an item (and the count of its type word): from the type, else from the sheet; `skip` when the user ignored the type. */
function itemCategory(rx: Rx, it: RawItem): { cat: AssetCat | null; catWait: string; skip: boolean } {
  const sc = rx.sheetCat.get(it.sheet); const tk = phraseKey(it.type);
  if (!tk) {
    if (sc?.cat && (sc.state === 'mine' || sc.state === 'sure')) return { cat: sc.cat, catWait: '', skip: false };
    return { cat: null, catWait: 'το φύλλο «' + it.sheet + '» δεν έχει κατηγορία', skip: false };
  }
  const pick = rx.prof.types[tk]; const known = typeCat(rx.cfg, it.type);
  let cat: AssetCat | null = null; let catWait = ''; let skip = false;
  if (pick === 'ignore') skip = true;
  else if (pick) { cat = catRef(rx.cfg, pick) || null; if (!cat) catWait = 'ο τύπος «' + it.type + '» περιμένει κατηγορία'; }
  else if (known) cat = known;
  else if (sc?.cat && sc.state === 'mine') cat = sc.cat;
  else catWait = 'ο τύπος «' + it.type + '» δεν είναι σε κατηγορία';
  const w = rx.typeW.get(tk) ?? { key: tk, text: it.type, n: 0, state: 'unknown' as State, value: '', why: '', sheets: new Set<string>() }; w.n++; w.sheets.add(it.sheet); rx.typeW.set(tk, w);
  return { cat, catWait, skip };
}

/** The room of a cell of the file: «Θ9», «9», «ΘΑΛ. 9» -> 9; nothing when there is no number. */
const roomNo = (t: string): number | null => { const m = /(\d+)/.exec(t || ''); return m ? +m[1] : null; };

/** The people (or cadre) the name of the file can mean: the whole name, or surname and initial; then only the active, then the same rank. */
function candidates(rx: Rx, nameTxt: string, rank: string, room: string, rankDiff: (file: string, app: string) => boolean): Cand[] {
  let l = rx.idx.get(setKey(toks(nameTxt))) || [];
  if (toks(nameTxt).length < 2) l = [];
  else if (!l.length) {   // «ΕΠΩΝΥΜΟ Γ.»: surname and initial, only if it points to one
    const t = toks(nameTxt); const ini = t.filter(x => x.length === 1);
    if (t.length >= 2 && ini.length === 1) l = rx.byInitial.get(setKey(t.filter(x => x.length > 1)) + '|' + ini[0]) || [];
    if (l.length > 1) { const act = l.filter(c => c.active); if (act.length === 1) l = act; else l = []; }
  }
  if (l.length > 1) { const act = l.filter(c => c.active); if (act.length) l = act; }
  if (l.length > 1) { const same = l.filter(c => !rankDiff(rank, c.rank)); if (same.length) l = same; }
  // P-049: the ΘΑΛΑΜΟΣ column of the file tells namesakes apart (only when it points to ONE of them)
  const rm = roomNo(room);
  if (l.length > 1 && rm != null) { const there = l.filter(c => c.room === rm); if (there.length === 1) l = there; }
  return l;
}

/** A name that is no person: a place word, a text the user answered (free, skip) or a word that waits for an answer; counts the holder word. */
function unknownHolder(rx: Rx, nameTxt: string, word: string): { holder: Resolved['holder']; word: string } {
  const hk = phraseKey(nameTxt); const pick = rx.prof.holders[hk]; let holder: Resolved['holder'];
  const isPlace = pick === 'place' || (pick === undefined && !!placeWord(rx.cfg, nameTxt));
  if (pick === 'skip') holder = { t: 'skip' };
  else if (isPlace) { holder = { t: 'free' }; if (!word) word = nameTxt; }
  else if (pick === 'free') holder = { t: 'absent', text: nameTxt };
  else if (toks(nameTxt).length >= 2 && !/\d/.test(nameTxt)) holder = { t: 'absent', text: nameTxt };
  else {
    holder = { t: 'wait', text: nameTxt };
    const x = rx.holdW.get(hk) ?? { key: hk, text: nameTxt, n: 0, state: 'unknown' as State, value: '', why: 'δεν είναι άτομο του Δυναμολογίου ούτε λέξη θέσης' }; x.n++; rx.holdW.set(hk, x);
  }
  if (isPlace && pick !== undefined) { const x = rx.holdW.get(hk) ?? { key: hk, text: nameTxt, n: 0, state: 'mine' as State, value: 'place', why: '' }; x.n++; rx.holdW.set(hk, x); }
  if (pick === 'free' || pick === 'skip') { const x = rx.holdW.get(hk) ?? { key: hk, text: nameTxt, n: 0, state: (pick === 'skip' ? 'ignored' : 'mine') as State, value: pick, why: '' }; x.n++; rx.holdW.set(hk, x); }
  return { holder, word };
}

/** The holder of an item from the name column. The place word may come from the name column too (it is returned). */
function itemHolder(rx: Rx, it: RawItem, word: string, rankDiff: (file: string, app: string) => boolean): { holder: Resolved['holder']; word: string } {
  const nameTxt = blankWord(it.name) ? '' : it.name;
  if (!nameTxt) return { holder: { t: 'free' }, word };
  const l = candidates(rx, nameTxt, it.rank, it.room, rankDiff);
  if (l.length === 1) return { holder: rankDiff(it.rank, l[0].rank) ? { t: 'rankdiff', text: nameTxt } : { t: 'person', k: l[0].k, id: l[0].id, label: l[0].label }, word };
  if (l.length > 1) return { holder: { t: 'ambiguous', text: nameTxt, n: l.length }, word };
  return unknownHolder(rx, nameTxt, word);
}

/** The words of the types: known, the user's, or a proposal from the sheet. */
function typeWordsOf(rx: Rx): WWord[] {
  const out: WWord[] = [];
  for (const w of rx.typeW.values()) {
    const pick = rx.prof.types[w.key]; const known = typeCat(rx.cfg, w.text);
    if (pick !== undefined) out.push({ ...w, state: pick === 'ignore' ? 'ignored' : 'mine', value: pick, why: '' });
    else if (known) out.push({ ...w, state: 'sure', value: known.id, why: 'τύπος της κατηγορίας «' + known.name + '»' });
    else {
      const cs = [...w.sheets].map(n => rx.sheetCat.get(n)).filter(c => c?.cat) as { cat: AssetCat; state: State }[];
      const ids = new Set(cs.map(c => c.cat.id));
      out.push(ids.size === 1 ? { ...w, state: 'suggest', value: '', suggest: cs[0].cat.id, suggestText: cs[0].cat.name, why: 'το φύλλο είναι «' + cs[0].cat.name + '»' } : { ...w, state: 'unknown', value: '', why: 'άγνωστος τύπος' });
    }
  }
  return out;
}

/** The seat, the place word, the note and the marks «ΧΡΕΩΜΕΝΟ» / «ΑΧΡΕΩΤΟ» of an item from its place and remarks columns. */
function itemPlace(rx: Rx, it: RawItem) {
  const pp = placeParts(it.place); let word = pp.word || '';
  // P-048: rack in one column, seat in another («ΟΠΛΟΒΑΣΤΟΣ» 6 and «ΘΕΣΗ» 12): both go to the fields «Οπλοβαστός» / «Θέση οπλοβαστού»
  const pos = it.pos.trim();
  if (pos && !blankWord(pos) && !word) { const rk = it.place.trim(); if (!blankWord(rk) && /^[Α-ΩA-Za-zα-ω0-9]{1,3}$/.test(rk)) pp.seat = { rack: normRack(rk), wpos: normPos(pos) }; else if (blankWord(rk)) pp.seat = { rack: '', wpos: normPos(pos) }; } let note = blankWord(it.note) ? '' : it.note;
  // the remarks column may hold the place word (when the place is only a number or empty)
  if (!word && note && !STATUS_WORD.has(phraseKey(note)) && (placeWord(rx.cfg, note) || rx.prof.places[placeKey(note)] !== undefined)) { word = note; note = ''; }
  const status = phraseKey(note); const stWord = STATUS_WORD.has(status); if (stWord) note = '';
  return { seat: pp.seat || null, extra: pp.extra || '', word, note, markedHeld: stWord && /^ΧΡΕΩ(ΜΕΝΟ|ΜΕΝΑ|ΣΗ)$/.test(status), markedFree: stWord && /^ΑΧΡΕΩΤ/.test(status) };
}

/** The place word of an item counted once (first time: its state; later: only the count). */
function countPlaceWord(rx: Rx, word: string) {
  const pk = placeKey(word); const st = placeState(rx, word);
  const x = rx.placeW.get(pk) ?? { key: pk, text: word.replace(/\s+\d[\d\s/]*$/, '').trim() || word, n: 0, state: st.state, value: st.means === 'ignore' ? 'ignore' : st.means, ...(st.suggest ? { suggest: st.suggest, suggestText: meansLabel(st.suggest) } : {}), why: st.why };
  x.n++; rx.placeW.set(pk, x);
}

/**
 * Raw items -> what each one means, with the words that wait for an answer. The same order as before: category (and type word),
 * place, holder, place word, then the meaning of the place word of every item.
 */
export function resolveWeapons(o: WIn): WResolved {
  const lex = buildLexicon({ lists: o.settings.lists }); const prof = o.prof;
  const read = readWeaponBook(o.sheets, { prof, lex });
  const cfg = assetCfgOf(o.settings, { people: o.people, cadreList: o.cadreList });
  const rx: Rx = { cfg, prof, lex, ...holderIndex(o), sheetCat: sheetCategories(read, prof, cfg), typeW: new Map(), placeW: new Map(), holdW: new Map() };
  const rankOf = (t: string) => lex.match(baseRank(t), { kinds: ['rank'] });
  const rankDiff = (file: string, app: string): boolean => { if (!file || blankWord(file)) return false; const a = rankOf(file), b = rankOf(app); return !!a.concept && !!b.concept && a.confidence !== 'unknown' && b.confidence !== 'unknown' && a.concept !== b.concept; };
  const items: WResolved['items'] = [];
  for (const it of read.items) {
    const { cat, catWait, skip } = itemCategory(rx, it);
    const pl = itemPlace(rx, it);
    const h = itemHolder(rx, it, pl.word, rankDiff);
    if (h.word) countPlaceWord(rx, h.word);
    const note = pl.extra ? [pl.note, 'Θέση: ' + pl.extra].filter(Boolean).join(' · ') : pl.note;
    items.push({ it, res: { holder: skip ? { t: 'skip' } : h.holder, cat, catWait, type: normWeapon(it.type), seat: pl.seat, word: h.word, wordMeans: '', wordIgnored: false, note, markedHeld: pl.markedHeld, markedFree: pl.markedFree } });
  }
  for (const x of items) { if (x.res.word) { const st = placeState(rx, x.res.word); x.res.wordMeans = st.means === 'ignore' || st.means === '' ? '' : st.means; x.res.wordIgnored = st.means === 'ignore'; } }
  return { read, items, typeWords: typeWordsOf(rx), placeWords: [...rx.placeW.values()], holderWords: [...rx.holdW.values()], sheets: read.sheets, cfg };
}
