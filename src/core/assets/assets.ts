// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The register of weapons, material and vehicles: categories, holders, places, maintenance dates, filters and the rows.
//
// Purpose: `registry` (the real records plus one «virtual» row for the main weapon of every person), the user's settings
//   with defaults (`assetCfgOf`), holders, place words, maintenance dates, the table filters and `cleanAsset`.
// Does NOT: draw anything (renderer/pages/weapons, renderer/pages/vehicles), write Excel (assetSheets.ts) or change
//   the state (core/commands/handlers/assets.ts).
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: @decision Michael 17/11 (sergeant proposal, phase 4): the main weapon of a person stays in Person.weapon/wtype/
//   rack/wpos (and in Cadre); the register shows it as a virtual row and it becomes a real record (same number) the first
//   time it is changed. The link is `weaponKey`. Nothing is blocked: bad values are cleaned when written.
//   Categories, types, fields and place words are data of the user. The «template of other units» engine reads and writes
//   the unit's own files inside this shape (fileWord, extra, matching by weaponKey).
// Covering test: test/assets.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import { normGreek } from '../lib/text';
import type { Asset, AssetCat, AssetCfg, AssetEvent, AssetHolder, PlaceWord } from '../model/assets';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { listOf, rankTxt } from '../people/ranks';
import { normPos, normRack, normWeapon, seatTxt, weaponKey } from '../weapons/weaponKeys';
import { WT_CAT, weaponInfo } from '../weapons/weaponInfo';
import { armMap } from '../weapons/weaponSheets';
import { hasSvcAway } from '../duty/svcCol';
export const ASSET_WARN_DAYS = 30;
/** The default categories. The ids stay fixed: the records use them. */
const CAT_RIFLE = 'tyfekia';
const cat = (id: string, name: string, kind: AssetCat['kind'], types: string[] = [], fields: AssetCat['fields'] = []): AssetCat => ({ id, name, kind, types, fields });
export function defaultCats(lists?: Settings['lists']): AssetCat[] {
  const rifles = [...new Set([...listOf(lists, 'weaponTypes'), 'G3A3', 'G3A4'])];
  return [
    cat(CAT_RIFLE, 'Τυφέκια', 'weapon', rifles), cat('pistolia', 'Πιστόλια', 'weapon', ['Μ1911 Α1']),
    cat('polyvola', 'Πολυβόλα', 'weapon', ['MG3A1', 'ΠΟΛ 0,50'], [{ id: 'barrel', name: 'Αριθμός κάνης' }, { id: 'spare', name: 'Εφεδρική κάνη' }]),
    cat('antiarm', 'Αντιαρματικά', 'weapon'), cat('pyrovola', 'Πυροβόλα', 'weapon'),
    cat('diopt', 'Διόπτρες', 'material'), cat('asyrm', 'Ασύρματοι', 'material'), cat('imatismos', 'Ιματισμός', 'material'), cat('loipo', 'Λοιπό υλικό', 'material'),
    // vehicles (phase 5): every 6 months or 5,000 km; tracked vehicles may count engine hours (`hours`)
    { ...cat('troxofora', 'Τροχοφόρα', 'vehicle', ['1/4 τόνου', 'ΜΑΝ 6t', 'HUMMER', 'Φορτηγό', 'Ρυμουλκούμενο']), every: 6, everyKm: 5000 },
    { ...cat('erpystr', 'Ερπυστριοφόρα', 'vehicle', ['M113', 'M577', 'M48']), every: 6, everyKm: 5000, hours: true },
    { ...cat('politikou', 'Πολιτικού τύπου', 'vehicle', ['Nissan', 'Fiat', 'Λεωφορείο']), every: 6, everyKm: 5000 }
  ];
}
export const DEFAULT_PLACES: PlaceWord[] = [
  { word: 'ΟΠΛΟΒΑΣΤΟ', means: 'rack' }, { word: 'ΚΙΒΩΤΙΟ', means: 'box' }, { word: 'Α.Ο', means: 'duty' }, { word: 'Α.Ο (ΑΔΕΙΑ)', means: 'leave' },
  { word: 'Φ.Γ', means: 'guard' }, { word: 'Φ.Μ', means: 'guard' }, { word: 'ΑΠΟΘΗΚΗ', means: 'store' }
];
export const PLACE_MEANS: [PlaceWord['means'], string][] = [['rack', 'Οπλοβαστός'], ['box', 'Κιβώτιο'], ['duty', 'Σε υπηρεσία'], ['leave', 'Σε άδεια'], ['guard', 'Φρουρά'], ['store', 'Αποθήκη'], ['other', 'Άλλο']];
/** The category made on its own for a weapon type that is in no category (a fixed id from the type; not saved in the settings). */
export const typeCatId = (t: string) => WT_CAT + normGreek(t);
const typeCat = (t: string): AssetCat => ({ id: typeCatId(t), name: t, kind: 'weapon', types: [t], fields: [] });
/**
 * The settings with the defaults in the gaps (whatever is missing from `settings.assets`). Every weapon type of the lists
 * (and, with `data`, every type of a main weapon) that is in no weapon category gets its own at the end, so it is not
 * written under «Τυφέκια» (Michael 18/11): the saved categories, their order and names stay as they are.
 */
export function assetCfgOf(st: Pick<Settings, 'assets' | 'lists'> | undefined, data?: Pick<AppState, 'people'> & Partial<Pick<AppState, 'cadreList'>>): AssetCfg {
  const a = st?.assets || {};
  const warn = Math.floor(Number(a.warnDays));
  const cats = a.cats?.length ? a.cats.map(c => ({ ...c, types: c.types || [], fields: c.fields || [] })) : defaultCats(st?.lists);
  const known = new Set<string>(); for (const c of cats) if (c.kind === 'weapon') for (const t of c.types) known.add(normGreek(t));
  const add = (t: string | undefined) => { const n = normGreek(t); if (n && !known.has(n)) { known.add(n); cats.push(typeCat(String(t).replace(/\s+/g, ' ').trim())); } };
  if (a.cats?.length) for (const t of listOf(st?.lists, 'weaponTypes')) add(t);
  if (data) for (const x of primaryWeapons({ people: data.people, cadreList: data.cadreList || [] })) add(x.type);
  return {
    cats,
    places: a.places ? a.places : DEFAULT_PLACES.map(p => ({ ...p })),
    warnDays: warn >= 0 && isFinite(warn) && a.warnDays != null ? warn : ASSET_WARN_DAYS
  };
}
export const catOf = (cfg: AssetCfg, id: string): AssetCat | undefined => cfg.cats.find(c => c.id === id);
/** Weapon type → category: the one that lists it, else its own category; with no type, «Τυφέκια» (the first weapon category if that was deleted). */
export function catOfType(cfg: AssetCfg, type: string | undefined): AssetCat {
  const t = normGreek(type);
  const hit = t ? cfg.cats.find(c => c.kind === 'weapon' && c.types.some(x => normGreek(x) === t)) : undefined;
  return hit || (t ? typeCat(String(type).replace(/\s+/g, ' ').trim()) : catOf(cfg, CAT_RIFLE) || cfg.cats.find(c => c.kind === 'weapon') || cfg.cats[0]);
}
export const newAssetCatId = (cats: AssetCat[]): string => { let n = cats.length + 1; while (cats.some(c => c.id === 'c' + n)) n++; return 'c' + n; };

// ---------- maintenance dates ----------
export function addMonths(d: ISODate, n: number): ISODate {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n, day = +d.slice(8, 10);
  const yy = y + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
  const last = new Date(yy, mm + 1, 0).getDate();
  return yy + '-' + String(mm + 1).padStart(2, '0') + '-' + String(Math.min(day, last)).padStart(2, '0');
}
export type MaintState = 'none' | 'ok' | 'soon' | 'overdue';
export function maintState(a: Pick<Asset, 'maint'>, today: ISODate, warn: number): MaintState {
  const n = a.maint?.next; if (!n) return 'none';
  return n < today ? 'overdue' : n <= addDays(today, warn) ? 'soon' : 'ok';
}
/** Days to the next maintenance (negative: overdue). */
export const maintDays = (a: Pick<Asset, 'maint'>, today: ISODate): number | null => {
  const n = a.maint?.next; if (!n) return null;
  return Math.round((new Date(n + 'T12:00:00').getTime() - new Date(today + 'T12:00:00').getTime()) / 864e5);
};
export const maintTxt = (a: Pick<Asset, 'maint'>, today: ISODate): string => {
  const d = maintDays(a, today); if (d == null) return '';
  return d < 0 ? 'καθυστέρηση ' + -d + (d === -1 ? ' μέρα' : ' μέρες') : d === 0 ? 'σήμερα' : 'σε ' + d + (d === 1 ? ' μέρα' : ' μέρες');
};
/** The maintenance just done: last = date, next = date + `every` months (of the item, else of the category). */
export function doMaint(a: Asset, c: AssetCat | undefined, date: ISODate): NonNullable<Asset['maint']> {
  const every = a.maint?.every ?? c?.every;
  return { ...(a.maint || {}), last: date, ...(every ? { every, next: addMonths(date, every) } : { next: undefined }) };
}

// ---------- holders ----------
const holderKey = (h?: AssetHolder): string => (!h ? '' : h.k === 'person' ? 'p' + h.pid : h.k === 'cadre' ? 'c' + h.cid : h.k + ':' + normGreek(h.name));
export const sameHolder = (a?: AssetHolder, b?: AssetHolder) => holderKey(a) === holderKey(b);
const personOf = (s: Pick<AppState, 'people'>, pid: number) => s.people.find(p => p.id === pid);
const cadreById = (s: Pick<AppState, 'cadreList'>, cid: string) => (s.cadreList || []).find(c => c.id === cid);
const nameOf = (x: { last: string; first: string }) => (x.last + ' ' + x.first).trim();
export function holderParts(s: Pick<AppState, 'people' | 'cadreList'>, h?: AssetHolder): { rank: string; name: string } {
  if (!h) return { rank: '', name: '' };
  if (h.k === 'person') { const p = personOf(s, h.pid); return p ? { rank: rankTxt(p), name: nameOf(p) } : { rank: '', name: '(άγνωστος)' }; }
  if (h.k === 'cadre') { const c = cadreById(s, h.cid); return c ? { rank: rankTxt(c), name: nameOf(c) } : { rank: '', name: '(άγνωστο στέλεχος)' }; }
  return { rank: '', name: h.name };
}
export function holderText(s: Pick<AppState, 'people' | 'cadreList'>, h?: AssetHolder): string {
  if (!h) return 'αχρέωτο';
  const x = holderParts(s, h); const t = (x.rank + ' ' + x.name).trim();
  return h.k === 'cadre' ? t + ' (στέλεχος)' : h.k === 'unit' ? t + ' (άλλη μονάδα)' : h.k === 'ext' ? t + ' (φυσικό πρόσωπο)' : t;
}
/** Is the holder out of the unit's strength (a person or cadre member who is not active)? */
export function holderOut(s: Pick<AppState, 'people' | 'cadreList'>, h?: AssetHolder): boolean {
  if (h?.k === 'person') { const p = personOf(s, h.pid); return !!p && !p.active; }
  if (h?.k === 'cadre') { const c = cadreById(s, h.cid); return !!c && !c.active; }
  return false;
}

// ---------- place words ----------
const pk = (v: unknown) => normGreek(v).replace(/[\s.\-/()]/g, '');
/** The place word that fits a text («ΚΙΒΩΤΙΟ 53» → ΚΙΒΩΤΙΟ): the longest that starts the text (accents, dots and spaces ignored). */
export function placeWord(cfg: Pick<AssetCfg, 'places'>, text: string | undefined): PlaceWord | undefined {
  const t = pk(text); if (!t) return undefined;
  let best: PlaceWord | undefined; let bl = 0;
  for (const w of cfg.places) { const k = pk(w.word); if (k && t.startsWith(k) && k.length > bl) { best = w; bl = k.length; } }
  return best;
}
const rackWord = (cfg: Pick<AssetCfg, 'places'>) => cfg.places.find(p => p.means === 'rack')?.word || 'ΟΠΛΟΒΑΣΤΟ';
/** The place as shown: rack + position, else the free text. */
export const placeText = (cfg: Pick<AssetCfg, 'places'>, a: Pick<Asset, 'rack' | 'wpos' | 'place'>): string =>
  a.rack || a.wpos ? (rackWord(cfg) + ' ' + seatTxt(a.rack, a.wpos)).trim() : a.place || '';
/** What the place means (rack, box, duty, leave…): from the word of the unit's own file (`fileWord`) or the place. */
export const placeMeans = (cfg: Pick<AssetCfg, 'places'>, a: Pick<Asset, 'rack' | 'wpos' | 'place' | 'fileWord'>): PlaceWord['means'] | '' =>
  (a.rack ? 'rack' : (placeWord(cfg, a.fileWord) || placeWord(cfg, a.place))?.means || '');

// ---------- the register: real records + «virtual» rows from the main weapons ----------
export interface AssetRow {
  key: string; // id of the record, or «v:p:NUMBER» / «v:c:ID» for a virtual row
  a: Asset; // what is shown (holder, type, rack from the people list when it is a main weapon)
  stored: boolean; // exists as a record in s.assets
  link?: Extract<AssetHolder, { k: 'person' | 'cadre' }>; // it is the main weapon of this person/member (from the people list)
  cat: AssetCat | undefined;
  away?: string; // ΑΠΩΝ: the name of the duty outside the camp that has it now (main weapon, registry with `live`)
}
interface Primary { h: Extract<AssetHolder, { k: 'person' | 'cadre' }>; no: string; type: string; rack: string; wpos: string; active: boolean }
/** The main weapons of everyone with a number (also of those who left the strength and did not hand it in). */
export function primaryWeapons(s: Pick<AppState, 'people' | 'cadreList'>): Primary[] {
  const out: Primary[] = [];
  for (const p of s.people) if (weaponKey(p.weapon)) out.push({ h: { k: 'person', pid: p.id }, no: normWeapon(p.weapon), type: p.wtype || '', rack: p.rack || '', wpos: p.wpos || '', active: !!p.active });
  for (const c of s.cadreList || []) if (weaponKey(c.weapon)) out.push({ h: { k: 'cadre', cid: c.id }, no: normWeapon(c.weapon), type: c.wtype || '', rack: c.rack || '', wpos: c.wpos || '', active: !!c.active });
  return out;
}
const clean = <T extends object>(o: T): T => { for (const k of Object.keys(o) as (keyof T)[]) if (o[k] === undefined) delete o[k]; return o; };
/** The place as the register shows it: «ΑΠΩΝ (ΦΥΛΑΚΙΟ ΠΟΤΑΜΟΥ)» while the weapon is with a duty outside the camp, else rack/position. */
export const rowPlace = (cfg: Pick<AssetCfg, 'places'>, r: Pick<AssetRow, 'a' | 'away'>): string => (r.away ? 'ΑΠΩΝ (' + r.away + ')' : placeText(cfg, r.a));
/** What `registry` reads: the people, the assets and, for `live`, the armed duties of the day. */
export type RegistryState = Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'> & Partial<Pick<AppState, 'guards' | 'dutyLog' | 'weaponLog' | 'rules' | 'dutyFix'>>;
/** `live`: the day and the hour the armed duties are judged (today, now); without it no «ΑΠΩΝ» is set anywhere. */
export function registry(s: RegistryState, live?: { day: ISODate; hm: string }): AssetRow[] {
  const cfg = assetCfgOf(s.settings, s); const prim = primaryWeapons(s);
  const byKey = new Map<string, Primary>();
  for (const x of prim) { const k = weaponKey(x.no); const o = byKey.get(k); if (!o || (!o.active && x.active)) byKey.set(k, x); }
  const rows: AssetRow[] = []; const seen = new Set<string>();
  for (const a of s.assets || []) {
    // διαγραμμένη: δεν φαίνεται. Δεν κρύβει πια το κύριο όπλο κάποιου με τον ίδιο αριθμό (sweep 17/11: ο Οπλισμός το έδειχνε, το μητρώο όχι)·
    // η διαγραφή κύριου όπλου το βγάζει και από το Δυναμολόγιο (commands.ts assetGone)
    if (a.gone) continue;
    // only a weapon (or an unknown category) joins the main weapon with the same number: material with the same number no longer hides a person's weapon (check P2, 25/11)
    const k = weaponKey(a.no); const w = cfg.cats.find(c => c.id === a.cat)?.kind === 'weapon' || !catOf(cfg, a.cat); if (w) seen.add(k);
    const pr = w ? byKey.get(k) : undefined;
    // main weapon of someone: holder, type, rack and position come from the people list, not from the record
    rows.push(pr && k ? { key: a.id, a: clean({ ...a, holder: pr.h, type: pr.type || a.type, rack: pr.rack || undefined, wpos: pr.wpos || undefined }), stored: true, link: pr.h, cat: catOf(cfg, a.cat) } : { key: a.id, a, stored: true, cat: catOf(cfg, a.cat) });
  }
  for (const x of prim) {
    if (seen.has(weaponKey(x.no))) continue;
    const c = catOfType(cfg, x.type); const id = x.h.k === 'person' ? 'v:p:' + x.h.pid : 'v:c:' + x.h.cid;
    rows.push({ key: id, a: clean({ id, cat: c.id, type: x.type, no: x.no, holder: x.h, rack: x.rack || undefined, wpos: x.wpos || undefined, state: 'ok' as const }), stored: false, link: x.h, cat: c });
  }
  if (live && hasSvcAway(s.settings)) markAway(s, rows, live);
  const order = new Map(cfg.cats.map((c, i) => [c.id, i]));
  return rows.sort((x, y) => (order.get(x.a.cat) ?? 99) - (order.get(y.a.cat) ?? 99));   // in the order of the categories (stable sort)
}
// Sets `away` on the main weapons whose holder is on a duty outside the camp now.
function markAway(s: RegistryState, rows: AssetRow[], live: { day: ISODate; hm: string }): void {
  const info = weaponInfo(s, live.day, live.hm); const seat = new Map<string, number>(); for (const [id, p] of armMap(s as AppState)) if (p.cid) seat.set(p.cid, id);
  for (const r of rows) {
    // also the second weapon of a person (as in the weapons list, secondText); not a weapon for repair, idle or deleted (P2, 25/11)
    if (r.a.state && r.a.state !== 'ok') continue;
    const h = r.link || (r.cat?.kind === 'weapon' && r.a.holder?.k === 'person' ? r.a.holder : undefined); const pid = h ? (h.k === 'person' ? h.pid : seat.get(h.cid)) : undefined;
    const nm = pid != null ? info.awayName.get(pid) : undefined; if (nm) r.away = nm;
  }
}
/** The record saved when a virtual row is changed (same number, holder, type, rack). */
export const materialise = (row: AssetRow, id: string): Asset => ({ ...row.a, id });

// ---------- filters and search ----------
export type AssetFilter = 'all' | 'held' | 'free' | 'other' | 'repair' | 'writeoff' | 'war' | 'due' | 'out';
export const ASSET_FILTER_IDS: string[] = ['all', 'held', 'free', 'other', 'repair', 'writeoff', 'war', 'due', 'out'];
export const ASSET_FILTERS = (warn: number): [AssetFilter, string, string][] => [
  ['all', 'Όλα', 'Όλα τα είδη'], ['held', 'Χρεωμένα', 'Χρεωμένα σε στρατιώτη ή στέλεχος'], ['free', 'Αχρέωτα', 'Χωρίς κάτοχο'],
  ['other', 'Σε άλλον', 'Σε άλλη μονάδα ή φυσικό πρόσωπο'], ['repair', 'Προς επισκευή', 'Προς επισκευή'], ['writeoff', 'Προς διαγραφή', 'Προς διαγραφή ή καταστροφή'],
  ['war', 'Μόνο εμπόλεμη', 'Χρησιμοποιούνται μόνο σε εμπόλεμη περίοδο'], ['due', 'Συντήρηση σε ' + warn + ' μέρες', 'Η επόμενη συντήρηση είναι μέσα σε ' + warn + ' μέρες ή έχει περάσει'],
  ['out', 'Σε εκτός δύναμης', 'Ο κάτοχος είναι εκτός δύναμης και δεν έχει παραδώσει']
];
export function assetMatch(f: AssetFilter, r: AssetRow, s: Pick<AppState, 'people' | 'cadreList'>, today: ISODate, warn: number): boolean {
  const a = r.a; const k = a.holder?.k;
  switch (f) {
    case 'all': return true;
    case 'held': return k === 'person' || k === 'cadre';
    case 'free': return !a.holder;
    case 'other': return k === 'unit' || k === 'ext';
    case 'repair': return a.state === 'repair' || a.state === 'immobile';
    case 'writeoff': return a.state === 'writeoff';
    case 'war': return !!a.warOnly;
    case 'due': { const m = maintState(a, today, warn); return m === 'soon' || m === 'overdue'; }
    case 'out': return holderOut(s, a.holder);
  }
}
export const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });
export interface AssetQuery { cat?: string; filter?: AssetFilter; q?: string; kinds?: AssetCat['kind'][] }
/** The table rows: weapon and material categories (vehicles have their own screen), sorted by category, type, number. */
export function assetView(s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'>, o: AssetQuery, today: ISODate, all?: AssetRow[]): AssetRow[] {
  const cfg = assetCfgOf(s.settings, s); const kinds = o.kinds || ['weapon', 'material'];
  const order = new Map(cfg.cats.map((c, i) => [c.id, i])); const q = normGreek(o.q || '').replace(/\s+/g, ' ');
  const rows = (all || registry(s)).filter(r => (!r.cat || kinds.includes(r.cat.kind)) && (!o.cat || r.a.cat === o.cat) && assetMatch(o.filter || 'all', r, s, today, cfg.warnDays)
    && (!q || normGreek([r.a.no, r.a.type, holderText(s, r.a.holder), placeText(cfg, r.a), r.a.place, r.a.fileWord, r.a.note, r.cat?.name].join(' ')).includes(q)));
  return rows.sort((x, y) => (order.get(x.a.cat) ?? 99) - (order.get(y.a.cat) ?? 99) || collator.compare(x.a.type, y.a.type) || collator.compare(x.a.no, y.a.no));
}
/** How many per category (with the filter and the search, but not the category). */
export function catCounts(s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'>, o: AssetQuery, today: ISODate, all?: AssetRow[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of assetView(s, { ...o, cat: undefined }, today, all)) m.set(r.a.cat, (m.get(r.a.cat) || 0) + 1);
  return m;
}
/** Everything charged to a person or member (main and second weapon, material), from the whole register. */
export function heldBy(rows: AssetRow[], h: AssetHolder): AssetRow[] { return rows.filter(r => !r.a.gone && sameHolder(r.a.holder, h)); }
/** What each of the `pids` has charged (main and second weapon, material, vehicles), for the warning before they leave the strength (Michael 18/11): it is not discharged by itself. */
export function heldOf(s: RegistryState, pids: number[]): { pid: number; rows: AssetRow[] }[] {
  const all = registry(s);
  return pids.map(pid => ({ pid, rows: heldBy(all, { k: 'person', pid }) })).filter(x => x.rows.length);
}
const itemTxt = (r: AssetRow) => [r.a.type, r.a.no].filter(Boolean).join(' ') + ((r.a.qty || 0) > 1 ? ' ×' + r.a.qty : '');
/** «G3A3 123456, …»: the items, at most `max`, then «και N ακόμα». */
export const itemsTxt = (rows: AssetRow[], max = 5): string => { const l = rows.map(itemTxt); return l.slice(0, max).join(', ') + (l.length > max ? ' και ' + (l.length - max) + ' ακόμα' : ''); };
/** «ΠΡΟΣΟΧΗ: μένουν χρεωμένα σε άτομο εκτός δύναμης: ΣΤΡ Χ Ψ (G3A3 123456, …)». Empty when nobody has anything charged. */
export function heldWarn(s: RegistryState, pids: number[], max = 6): string {
  const h = heldOf(s, pids); if (!h.length) return '';
  const who = h.slice(0, max).map(x => holderText(s, { k: 'person', pid: x.pid }) + ' (' + itemsTxt(x.rows) + ')');
  return 'ΠΡΟΣΟΧΗ: μένουν χρεωμένα σε άτομο εκτός δύναμης: ' + who.join('; ') + (h.length > max ? ' και ' + (h.length - max) + ' ακόμα' : '') + '. Δεν παραδίδονται μόνα τους: ξεχρέωσέ τα από τον Οπλισμό ή το Μητρώο';
}
export const heldGroups = (rows: AssetRow[], h: AssetHolder): [string, AssetRow[]][] => {
  const m = new Map<string, AssetRow[]>(); for (const r of heldBy(rows, h)) { const n = r.cat?.name || 'Άλλο'; const l = m.get(n); if (l) l.push(r); else m.set(n, [r]); }
  return [...m];
};
/** The same number on another row (a warning). */
export const sameNo = (rows: AssetRow[], r: Pick<AssetRow, 'key' | 'a'>, no = r.a.no): AssetRow[] => { const k = weaponKey(no); return k ? rows.filter(x => x.key !== r.key && weaponKey(x.a.no) === k && x.a.cat === r.a.cat) : []; };
export const assetHistory = (log: AssetEvent[] | undefined, aid: string): AssetEvent[] =>
  (log || []).filter(e => e.aid === aid).map((e, i) => [e, i] as const).sort((x, y) => y[0].date.localeCompare(x[0].date) || y[1] - x[1]).map(x => x[0]);

export const STATE_TXT: Record<Asset['state'], string> = { ok: 'Λειτουργικό', repair: 'Προς επισκευή', writeoff: 'Προς διαγραφή', immobile: 'Ακινησία' };
export const EVENT_TXT: Record<AssetEvent['what'], string> = { maint: 'συντήρηση', assign: 'χρέωση', repair: 'προς επισκευή', back: 'επέστρεψε από επισκευή', writeoff: 'προς διαγραφή', immobile: 'ακινησία', fuel: 'καύσιμα', km: 'χιλιόμετρα', note: 'αλλαγή' };


/** Normalizes a record. Invalid parts are cleaned when written, never blocked. */
export function cleanAsset(a: Omit<Asset, 'id'> & { id?: string }, id: string): Asset {
  const t = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
  const x: Asset = { id, cat: a.cat, type: t(a.type), no: normWeapon(a.no), state: a.state || 'ok' };
  const q = Math.floor(Number(a.qty)); if (q > 1) x.qty = q;
  if (a.holder) x.holder = a.holder.k === 'unit' || a.holder.k === 'ext' ? { k: a.holder.k, name: t(a.holder.name) } : a.holder;
  if (x.holder && (x.holder.k === 'unit' || x.holder.k === 'ext') && !x.holder.name) delete x.holder;
  if (normRack(a.rack)) x.rack = normRack(a.rack); if (normPos(a.wpos)) x.wpos = normPos(a.wpos);
  if (t(a.place)) x.place = normPos(a.place); if (t(a.fileWord)) x.fileWord = normPos(a.fileWord);
  if (t(a.why)) x.why = t(a.why); if (a.warOnly) x.warOnly = true;
  if (a.maint) { const m = clean({ last: a.maint.last || undefined, next: a.maint.next || undefined, every: a.maint.every && a.maint.every > 0 ? Math.floor(a.maint.every) : undefined, lastKm: a.maint.lastKm, nextKm: a.maint.nextKm }); if (Object.keys(m).length) x.maint = m; }
  if (a.extra) { const e: Record<string, string> = {}; for (const [k, v] of Object.entries(a.extra)) if (t(v)) e[k] = t(v); if (Object.keys(e).length) x.extra = e; }
  if (t(a.acc)) x.acc = t(a.acc);
  // the accessories as a list: the text `acc` (that Excel reads) always follows the list
  const accs = cleanAccs(a.accs); if (accs.length) { x.accs = accs.map(y => ({ name: y.name, qty: y.qty || 1 })); x.acc = accsToText(x.accs); }
  if (t(a.note)) x.note = t(a.note);
  if (t(a.plate)) x.plate = t(a.plate); if (a.driver) x.driver = a.driver;
  if (a.km != null) x.km = a.km; if (a.kmOn) x.kmOn = a.kmOn; if (a.gone) x.gone = a.gone;
  return x;
}

// ---------- accessories: list <-> text ----------
// Excel writes `acc` (text); the list `accs` is its source when it exists: «2 Γεμιστήρας, Λόγχη» (the quantity in front only above 1)
const sp = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
/** Cleans a list of accessories: names in one line, no doubles (case and accents do not matter), a quantity only above 1 (up to 999). */
export function cleanAccs(l: { name?: unknown; qty?: unknown }[] | undefined): { name: string; qty?: number }[] {
  const o: { name: string; qty?: number }[] = [];
  for (const x of l || []) {
    const name = sp(x?.name); if (!name || o.some(y => normGreek(y.name) === normGreek(name))) continue;
    const q = Math.floor(Number(x.qty)); o.push(q > 1 ? { name, qty: Math.min(q, 999) } : { name });
  }
  return o;
}
/** The list as the text Excel writes: «2 Γεμιστήρας, Λόγχη». */
export function accsToText(l: { name: string; qty?: number }[] | undefined): string {
  return cleanAccs(l).map(x => (x.qty && x.qty > 1 ? x.qty + ' ' : '') + x.name).join(', ');
}
/**
 * The reverse, as far as free text allows: splits at comma, semicolon or line, and finds a quantity at the start («2 γεμιστήρες»,
 * «2x γεμιστήρες») or at the end with a mark («γεμιστήρας x2», «γεμιστήρας · 2»); what is not recognised stays a name with quantity 1.
 */
export function parseAccText(text: string | undefined): { name: string; qty: number }[] {
  const o: { name: string; qty: number }[] = [];
  for (const part of String(text ?? '').split(/[,;\n]+/)) {
    const t = sp(part); if (!t) continue;
    const a = /^(\d{1,3})\s*[x×*]?\s+(\D.*)$/i.exec(t) || /^(\d{1,3})\s*[x×*]\s*(\D.*)$/i.exec(t); const b = a ? null : /^(.*\D)\s*[x×*·]\s*(\d{1,3})$/i.exec(t);
    const name = sp(a ? a[2] : b ? b[1] : t); const qty = a ? Number(a[1]) : b ? Number(b[2]) : 1;
    if (!name) continue;
    const q = qty >= 1 ? qty : 1; const have = o.find(y => normGreek(y.name) === normGreek(name)); if (have) have.qty += q; else o.push({ name, qty: q });
  }
  return o;
}
