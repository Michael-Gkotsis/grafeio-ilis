// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The Excel sheets of the register «ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ»: one sheet per weapon type, one per material category, and ΣΥΝΟΛΑ.
//
// Purpose: `assetSheets` and `totalsSheet` turn the rows on the screen into sheet models (all text in CAPITALS).
// Does NOT: write the file (main/excelAssets.ts) or choose the rows (`assetView` in assets.ts).
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: ported from main (#346–#348, Michael 17/11): the Excel shows what the screen shows.
// Covering test: test/assets.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { normGreek, upper } from '../lib/text';
import type { Asset, AssetCfg, AssetHolder } from '../model/assets';
import type { AppState } from '../model/state';
import { assetCfgOf, collator, holderParts, rowPlace, STATE_TXT, type AssetRow } from './assets';

/** One sheet of the file: its name, title, header cells, body cells and the note under the table. */
export interface AssetSheet { name: string; title: string; head: string[]; rows: (string | number)[][]; note: string; kind: 'weapon' | 'material' | 'totals' | 'vehicle' | 'fuel' | 'maint' }
const stateXl = (a: Asset) => upper(STATE_TXT[a.state] + (a.warOnly ? ' · ΜΟΝΟ ΕΜΠΟΛΕΜΗ' : ''));
const holderXl = (s: Pick<AppState, 'people' | 'cadreList'>, h?: AssetHolder): [string, string] => {
  if (!h) return ['', 'ΑΧΡΕΩΤΟ']; const x = holderParts(s, h);
  return [upper(x.rank), upper(x.name) + (h.k === 'unit' ? ' (ΑΛΛΗ ΜΟΝΑΔΑ)' : h.k === 'ext' ? ' (ΦΥΣΙΚΟ ΠΡΟΣΩΠΟ)' : '')];
};
const dateXl = (d?: ISODate) => (d ? dmy(d) : '');
export function assetSheets(s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'>, rows: AssetRow[], d: ISODate): AssetSheet[] {
  const cfg = assetCfgOf(s.settings, s); const out: AssetSheet[] = []; const used = new Set<string>();
  const uniq = (n: string) => { let x = upper(n).replace(/[\\/?*[\]:]/g, '-').slice(0, 31) || 'ΦΥΛΛΟ'; let i = 2; const base = x; while (used.has(x)) x = base.slice(0, 28) + ' (' + i++ + ')'; used.add(x); return x; };
  const wk = rows.filter(r => r.cat?.kind === 'weapon'); const mat = rows.filter(r => r.cat?.kind === 'material');
  const order = new Map(cfg.cats.map((c, i) => [c.id, i]));
  // weapon types: in the order of the categories and their lists, then those that are in no list
  const types: string[] = []; const add = (t: string) => { if (!types.some(x => normGreek(x) === normGreek(t))) types.push(t); };
  for (const c of cfg.cats) if (c.kind === 'weapon') for (const t of c.types) if (wk.some(r => normGreek(r.a.type) === normGreek(t))) add(t);
  for (const r of wk) if (r.a.type) add(r.a.type);
  if (wk.some(r => !r.a.type)) add('');
  const sortRows = (l: AssetRow[]) => [...l].sort((x, y) => (order.get(x.a.cat) ?? 99) - (order.get(y.a.cat) ?? 99) || collator.compare(x.a.no, y.a.no));
  const extras = (l: AssetRow[]) => { const f: { id: string; name: string }[] = []; for (const r of l) for (const x of r.cat?.fields || []) if (!f.some(y => y.id === x.id)) f.push(x); return f; };
  const maintCells = (a: Asset) => [dateXl(a.maint?.last), dateXl(a.maint?.next)];
  for (const t of types) {
    const l = sortRows(wk.filter(r => normGreek(r.a.type) === normGreek(t))); const fx = extras(l); const name = t ? upper(t) : 'ΧΩΡΙΣ ΤΥΠΟ';
    const head = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΤΥΠΟΣ ΟΠΛΟΥ', 'ΑΡΙΘΜΟΣ ΟΠΛΟΥ', 'ΘΕΣΗ', 'ΚΑΤΑΣΤΑΣΗ', 'ΤΕΛ. ΣΥΝΤΗΡΗΣΗ', 'ΕΠΟΜ. ΣΥΝΤΗΡΗΣΗ', ...fx.map(x => upper(x.name)), 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
    out.push({ name: uniq(name), title: 'ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ ' + name + ' ' + dmy(d), head, kind: 'weapon', note: 'ΤΑ ΑΧΡΕΩΤΑ ΦΑΙΝΟΝΤΑΙ ΩΣ «ΑΧΡΕΩΤΟ»',
      rows: l.map((r, j) => { const [rk, nm] = holderXl(s, r.a.holder); return [j + 1, rk, nm, upper(r.a.type), upper(r.a.no), upper(rowPlace(cfg, r)), stateXl(r.a), ...maintCells(r.a), ...fx.map(x => upper(r.a.extra?.[x.id] || '')), upper([r.a.acc && 'ΠΑΡΕΛΚΟΜΕΝΑ: ' + r.a.acc, r.a.why && 'ΛΟΓΟΣ: ' + r.a.why, r.a.note].filter(Boolean).join(' · '))]; }) });
  }
  for (const c of cfg.cats) {
    if (c.kind !== 'material') continue; const l = sortRows(mat.filter(r => r.a.cat === c.id)); if (!l.length) continue;
    const fx = extras(l);
    const head = ['Α/Α', 'ΤΥΠΟΣ', 'ΑΡΙΘΜΟΣ', 'ΠΟΣΟΤΗΤΑ', 'ΒΑΘΜΟΣ', 'ΧΡΕΩΜΕΝΟ ΣΕ', 'ΘΕΣΗ', 'ΚΑΤΑΣΤΑΣΗ', 'ΤΕΛ. ΣΥΝΤΗΡΗΣΗ', 'ΕΠΟΜ. ΣΥΝΤΗΡΗΣΗ', ...fx.map(x => upper(x.name)), 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
    out.push({ name: uniq(c.name), title: 'ΜΗΤΡΩΟ ΥΛΙΚΟΥ ' + upper(c.name) + ' ' + dmy(d), head, kind: 'material', note: 'ΤΑ ΑΧΡΕΩΤΑ ΦΑΙΝΟΝΤΑΙ ΩΣ «ΑΧΡΕΩΤΟ»',
      rows: l.map((r, j) => { const [rk, nm] = holderXl(s, r.a.holder); return [j + 1, upper(r.a.type), upper(r.a.no), r.a.qty || 1, rk, nm, upper(rowPlace(cfg, r)), stateXl(r.a), ...maintCells(r.a), ...fx.map(x => upper(r.a.extra?.[x.id] || '')), upper([r.a.acc && 'ΠΑΡΕΛΚΟΜΕΝΑ: ' + r.a.acc, r.a.why && 'ΛΟΓΟΣ: ' + r.a.why, r.a.note].filter(Boolean).join(' · '))]; }) });
  }
  out.push(totalsSheet(rows, cfg, d, uniq('ΣΥΝΟΛΑ')));
  return out;
}
/** Totals per category and type: all, charged (to a soldier/member), free, with someone else, repair, write-off. Material counts by its quantity. */
export function totalsSheet(rows: AssetRow[], cfg: AssetCfg, d: ISODate, name = 'ΣΥΝΟΛΑ'): AssetSheet {
  // ΑΠΟΝΤΑ: of the charged, those now with a duty outside the camp (a column only when there is at least one)
  const av = rows.some(r => r.away);
  const head = ['ΚΑΤΗΓΟΡΙΑ', 'ΤΥΠΟΣ', 'ΣΥΝΟΛΟ', 'ΧΡΕΩΜΕΝΑ', ...(av ? ['ΑΠΟΝΤΑ'] : []), 'ΑΧΡΕΩΤΑ', 'ΣΕ ΑΛΛΟΝ', 'ΕΠΙΣΚΕΥΗ', 'ΔΙΑΓΡΑΦΗ'];
  const body: (string | number)[][] = []; const tot = [0, 0, 0, 0, 0, 0, 0];
  const count = (l: AssetRow[]) => {
    const n = [0, 0, 0, 0, 0, 0, 0];
    for (const r of l) { const q = r.a.qty || 1; const k = r.a.holder?.k; n[0] += q; if (k === 'person' || k === 'cadre') n[1] += q; else if (!k) n[2] += q; else n[3] += q; if (r.a.state === 'repair' || r.a.state === 'immobile') n[4] += q; if (r.a.state === 'writeoff') n[5] += q; if (r.away) n[6] += q; }
    return n;
  };
  const cells = (n: number[]) => (av ? [n[0], n[1], n[6], n[2], n[3], n[4], n[5]] : n.slice(0, 6));
  for (const c of cfg.cats) {
    if (c.kind === 'vehicle') continue; const l = rows.filter(r => r.a.cat === c.id); if (!l.length) continue;
    const ts: string[] = []; for (const r of l) { const t = r.a.type; if (!ts.some(x => normGreek(x) === normGreek(t))) ts.push(t); }
    ts.sort((x, y) => collator.compare(x, y));
    for (const t of ts) { const n = count(l.filter(r => normGreek(r.a.type) === normGreek(t))); for (const [i, v] of n.entries()) tot[i] += v; body.push([upper(c.name), upper(t) || '—', ...cells(n)]); }
  }
  body.push(['ΓΕΝΙΚΟ ΣΥΝΟΛΟ', '', ...cells(tot)]);
  return { name, title: 'ΣΥΝΟΛΑ ΟΠΛΙΣΜΟΥ ΚΑΙ ΥΛΙΚΟΥ ' + dmy(d), head, rows: body, kind: 'totals', note: 'ΤΟ ΥΛΙΚΟ ΜΕΤΡΑ ΜΕ ΤΗΝ ΠΟΣΟΤΗΤΑ ΤΟΥ· ΣΕ ΑΛΛΟΝ: ΑΛΛΗ ΜΟΝΑΔΑ Ή ΦΥΣΙΚΟ ΠΡΟΣΩΠΟ' };
}
