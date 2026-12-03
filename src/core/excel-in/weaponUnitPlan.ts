// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The weapons file of ANOTHER unit: the plan of the import into the register, the screen model and the profile.
// Purpose: `planWeapons` (resolved items -> what goes in: main weapons of people and cadre, new records, and the lines of the
//   preview with the same / conflict / waiting ones), `buildWeaponModel` (the model of the screen), `weaponProfileFrom`.
// Does NOT: read the sheets (weaponUnit.ts), resolve an item (weaponUnitResolve.ts) or change the state (the command `importWeapons`).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/weaponUnit.ts, #373). Nothing that exists already is changed, deleted or made without a preview.
// Covering test: test/weapon-unit.test.ts.
import { colLetter } from './sheetModel';
import { PLACE_MEANS, holderText, registry } from '../assets/assets';
import { normPos, normWeapon, seatTxt, weaponKey } from '../weapons/weaponKeys';
import { PROFILE_VERSION, type TplProfile, type WeaponProfile } from '../model/tplStore';
import type { AppState } from '../model/state';
import type { Asset, AssetCat, AssetHolder } from '../model/assets';
import type { Opt } from './rosterUnit';
import { WEAPON_PROFILE_ID, blankWord, catOptions, lc, primaryCats, type RawItem, type WColView, type WSheetView } from './weaponUnit';
import { resolveWeapons, type Resolved, type WIn, type WResolved, type WWord } from './weaponUnitResolve';

// ------------------------------------------------------------------ the plan of the import
// rec: when the main weapon has something the people list does not keep (box, store or another place word, barrel, note), a record of the register with the same number is made too
export interface PrimaryPut { owner: Extract<AssetHolder, { k: 'person' | 'cadre' }>; weapon: string; wtype: string; rack: string; wpos: string; label: string; rec?: Omit<Asset, 'id'> }
export interface WeaponApply { primary: PrimaryPut[]; assets: Omit<Asset, 'id'>[] }
export interface PlanLine { kind: 'primary' | 'asset' | 'same' | 'conflict' | 'dup' | 'wait' | 'skip'; text: string }
export interface WeaponCounts {
  read: number; sheets: number; free: number; held: number; people: number; cadre: number; primary: number; second: number; assets: number; unassigned: number;
  same: number; dups: number; conflicts: number; wait: number; skipped: number; absent: number; ambiguous: number; rankdiff: number; formulaRows: number; markedHeldNoName: number; markedFreeButHeld: number; barrels: number;
}
export interface WeaponPlan { apply: WeaponApply; lines: PlanLine[]; counts: WeaponCounts; resolved: WResolved }

type Ok = { it: RawItem; res: Resolved; cat: AssetCat; holder?: Extract<AssetHolder, { k: 'person' | 'cadre' }>; absent?: string; label: string };
/** The record of the register of one weapon of the file: holder, rack seat, place word (box, store…), barrels, note. */
const recOf = (x: Ok): Omit<Asset, 'id'> => {
  const a: Omit<Asset, 'id'> = { cat: x.cat.id, type: x.res.type, no: normWeapon(x.it.no), state: 'ok' };
  if (x.holder) a.holder = x.holder;
  const r = x.res.seat; if (r) { if (r.rack) a.rack = r.rack; if (r.wpos) a.wpos = r.wpos; }
  if (x.res.word && !x.res.wordIgnored) { a.fileWord = normPos(x.res.word); if (!r && (!x.res.wordMeans || x.res.wordMeans === 'box' || x.res.wordMeans === 'store' || x.res.wordMeans === 'other')) a.place = normPos(x.res.word); }
  const extra: Record<string, string> = {}; if (x.it.barrel && !blankWord(x.it.barrel)) extra.barrel = x.it.barrel; if (x.it.spare && !blankWord(x.it.spare)) extra.spare = x.it.spare;
  if (Object.keys(extra).length) a.extra = extra;
  const note = [x.res.note, x.absent ? 'Στο αρχείο: ' + x.absent : ''].filter(Boolean).join(' · '); if (note) a.note = note;
  return a;
};
const holderKey = (h: AssetHolder | undefined) => (!h ? '' : h.k === 'person' ? 'p' + h.pid : h.k === 'cadre' ? 'c' + h.cid : h.k + ':' + h.name);
export function planWeapons(o: WIn & { state: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'> }): WeaponPlan {
  const rz = resolveWeapons(o); const cfg = rz.cfg; const prim = primaryCats(cfg, o.settings);
  const counts: WeaponCounts = { read: 0, sheets: rz.sheets.filter(s => s.role === 'items').length, free: 0, held: 0, people: 0, cadre: 0, primary: 0, second: 0, assets: 0, unassigned: 0, same: 0, dups: 0, conflicts: 0, wait: 0, skipped: 0, absent: 0, ambiguous: 0, rankdiff: 0, formulaRows: rz.read.formulaRows, markedHeldNoName: 0, markedFreeButHeld: 0, barrels: 0 };
  const lines: PlanLine[] = []; const apply: WeaponApply = { primary: [], assets: [] };
  const reg = registry(o.state); const existing = new Map<string, { holder: AssetHolder | undefined; cat: string; no: string }>();
  const kindOf = (id: string) => cfg.cats.find(c => c.id === id)?.kind;
  const dupKey = (cat: string, no: string) => (kindOf(cat) === 'weapon' ? 'w' : cat) + ':' + weaponKey(no);
  for (const r of reg) if (!r.a.gone) existing.set(dupKey(r.a.cat, r.a.no), { holder: r.a.holder, cat: r.a.cat, no: r.a.no });
  const seen = new Map<string, RawItem>();
  const pm = new Map(o.people.map(p => [p.id, p])); const cm = new Map(o.cadreList.map(c => [c.id, c]));
  const who = (h: AssetHolder | undefined) => holderText(o.state, h);
  const ok: Ok[] = [];
  for (const { it, res } of rz.items) {
    counts.read++;
    const lab = it.type ? it.type + ' ' + it.no : it.no;
    if (res.holder.t === 'skip') { counts.skipped++; continue; }
    if (res.markedHeld && res.holder.t === 'free') counts.markedHeldNoName++;
    if (res.holder.t === 'wait') { counts.wait++; lines.push({ kind: 'wait', text: lab + ' (' + it.sheet + '): το «' + res.holder.text + '» στη στήλη ονόματος περιμένει απάντηση, δεν μπήκε' }); continue; }
    if (!res.cat) { counts.wait++; lines.push({ kind: 'wait', text: lab + ' (' + it.sheet + '): ' + res.catWait + ', δεν μπήκε' }); continue; }
    const key = dupKey(res.cat.id, it.no);
    const first = seen.get(key);
    if (first) { counts.dups++; lines.push({ kind: 'dup', text: lab + ' (' + it.sheet + ', γραμμή ' + (it.r + 1) + '): ο ίδιος αριθμός υπάρχει ήδη στο «' + first.sheet + '», γραμμή ' + (first.r + 1) + ' (δεν ξαναμπαίνει)' }); continue; }
    seen.set(key, it);
    let holder: Ok['holder']; let absent: string | undefined;
    if (res.holder.t === 'person') { holder = res.holder.k === 'person' ? { k: 'person', pid: res.holder.id as number } : { k: 'cadre', cid: res.holder.id as string }; }
    else if (res.holder.t === 'absent') { absent = res.holder.text; counts.absent++; }
    else if (res.holder.t === 'ambiguous') { absent = res.holder.text; counts.ambiguous++; }
    else if (res.holder.t === 'rankdiff') { absent = res.holder.text; counts.rankdiff++; }
    if (res.markedFree && holder) counts.markedFreeButHeld++;
    const ex = existing.get(key);
    if (ex) {
      const same = holder ? holderKey(holder) === holderKey(ex.holder) : !ex.holder;
      if (same) { counts.same++; lines.push({ kind: 'same', text: lab + ': υπάρχει ήδη στο Μητρώο, ίδιος κάτοχος' }); }
      else { counts.conflicts++; lines.push({ kind: 'conflict', text: lab + ': στο Μητρώο έχει κάτοχο «' + (ex.holder ? who(ex.holder) : 'αχρέωτο') + '», το αρχείο λέει «' + (holder ? who(holder) : absent || 'αχρέωτο') + '» (δεν αλλάζει)' }); }
      continue;
    }
    ok.push({ it, res, cat: res.cat, holder, absent, label: lab });
  }
  // ---- main weapon or second one: per holder, in the order of the categories and of the file
  const order = new Map(cfg.cats.map((c, i) => [c.id, i]));
  const byOwner = new Map<string, Ok[]>(); for (const x of ok) if (x.holder) { const k = holderKey(x.holder); const l = byOwner.get(k); if (l) l.push(x); else byOwner.set(k, [x]); }
  const asPrimary = new Set<Ok>();
  for (const l of byOwner.values()) {
    const h = l[0].holder!; const cur = h.k === 'person' ? pm.get(h.pid) : cm.get(h.cid);
    if (!cur) continue;
    counts[h.k === 'person' ? 'people' : 'cadre']++;
    const curNo = weaponKey(cur.weapon); const curCat = curNo ? cfg.cats.find(c => c.types.some(t => lc(t) === lc(cur.wtype || ''))) : undefined;
    const eligible = l.filter(x => prim.has(x.cat.id)).sort((a, b) => (order.get(a.cat.id) ?? 99) - (order.get(b.cat.id) ?? 99));
    if (!curNo) {
      const x = eligible[0];
      if (x) {
        asPrimary.add(x);
        const r = x.res.seat; const rackOk = !cur.rack && !cur.wpos;
        const rec = recOf(x); const more = rec.place || rec.fileWord || rec.extra || rec.note;
        apply.primary.push({ owner: h, weapon: normWeapon(x.it.no), wtype: !cur.wtype ? x.res.type : '', rack: rackOk && r ? r.rack : '', wpos: rackOk && r ? r.wpos : '', label: x.label, ...(more ? { rec } : {}) });
        counts.primary++; lines.push({ kind: 'primary', text: x.label + ' → κύριο όπλο του ' + who(h) + ' στο Δυναμολόγιο' + (r ? ' (θέση ' + seatTxt(r.rack, r.wpos) + (rackOk ? '' : ', η θέση του Δυναμολογίου μένει' ) + ')' : '') + (!r && rec.place ? ' (θέση ' + rec.place + ')' : '') });
      }
    } else {
      // already has a main weapon: another weapon of the same category as his own is a conflict, one of another category is a second weapon
      for (const x of eligible) if (curCat && x.cat.id === curCat.id) { counts.conflicts++; lines.push({ kind: 'conflict', text: x.label + ': ο ' + who(h) + ' έχει ήδη κύριο όπλο ' + normWeapon(cur.weapon) + ', το αρχείο λέει άλλο· δεν μπήκε' }); asPrimary.add(x); }
    }
  }
  for (const x of ok) {
    if (asPrimary.has(x) && apply.primary.some(p => p.label === x.label)) continue;
    if (asPrimary.has(x)) continue;
    const a = recOf(x); if (a.extra) counts.barrels++;
    apply.assets.push(a); counts.assets++;
    if (x.holder) { counts.second++; lines.push({ kind: 'asset', text: x.label + ' (' + x.cat.name + ') → ' + who(x.holder) + ' (δεύτερο όπλο ή όπλο εκτός κύριου)' }); }
    else { counts.unassigned++; lines.push({ kind: 'asset', text: x.label + ' (' + x.cat.name + ') → ' + (x.absent ? 'αχρέωτο· στο αρχείο: ' + x.absent + (x.res.holder.t === 'ambiguous' ? ' (πολλά άτομα με αυτό το όνομα)' : x.res.holder.t === 'rankdiff' ? ' (ο βαθμός δεν ταιριάζει)' : ' (δεν υπάρχει στο Δυναμολόγιο)') : 'αχρέωτο') }); }
  }
  for (const x of ok) { if (x.holder) counts.held++; else counts.free++; }
  return { apply, lines, counts, resolved: rz };
}

// ------------------------------------------------------------------ the model of the screen
export interface WeaponModel {
  sheets: WSheetView[]; cols: WColView[]; typeWords: WWord[]; placeWords: WWord[]; holderWords: WWord[]; catOpts: Opt[]; meansOpts: Opt[]; issues: string[]; plan: WeaponPlan;
}
export function buildWeaponModel(o: WIn & { state: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'> }): WeaponModel {
  const plan = planWeapons(o); const rz = plan.resolved; const issues: string[] = [];
  if (!rz.read.sheets.some(s => s.role === 'items')) issues.push('Δεν βρέθηκε φύλλο με λίστα οπλισμού.');
  if (rz.read.sheets.some(s => s.role === 'items') && !rz.read.items.length) issues.push('Στα φύλλα που διάλεξες δεν διαβάστηκε κανένα όπλο.');
  if (!rz.read.cols.some(c => c.role === 'name')) issues.push('Δεν βρέθηκε στήλη ονοματεπώνυμου: τα όπλα θα μπουν αχρέωτα.');
  return {
    sheets: rz.sheets, cols: rz.read.cols, typeWords: rz.typeWords, placeWords: rz.placeWords, holderWords: rz.holderWords, catOpts: catOptions(rz.cfg),
    meansOpts: [...PLACE_MEANS.map(([value, label]) => ({ value, label, group: 'Τι σημαίνει' })), { value: 'ignore', label: 'Δεν το αποθηκεύω (το αφήνω)', group: 'Αγνόησε' }], issues, plan
  };
}
export function weaponProfileFrom(prof: WeaponProfile, prev: TplProfile | null): TplProfile {
  return { v: PROFILE_VERSION, id: prev?.id ?? WEAPON_PROFILE_ID, kind: 'weapons', ...(prev?.name ? { name: prev.name } : {}), fp: prev?.fp ?? { sheets: [], regions: [] }, elements: prev?.elements ?? [], words: prev?.words ?? {}, ignore: prev?.ignore ?? [], wpn: prof, ...(prev?.ours ? { ours: prev.ours } : {}) };
}
export const colRef = (c: number) => colLetter(c);
