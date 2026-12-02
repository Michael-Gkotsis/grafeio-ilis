// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The Excel sheets of «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»: one sheet per vehicle category, ΚΑΥΣΙΜΑ and ΣΥΝΤΗΡΗΣΕΙΣ.
//
// Purpose: `vehicleSheets` turns the register into sheet models (all text in CAPITALS).
// Does NOT: write the file (main/excelAssets.ts) or decide what is a vehicle (vehicles.ts).
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: ported from main (#348, phase 5): same way of writing as the register of weapons.
// Covering test: test/vehicles.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { AssetCfg, AssetEvent, AssetHolder } from '../model/assets';
import type { AppState } from '../model/state';
import { assetCfgOf, catOf, holderParts, STATE_TXT } from './assets';
import type { AssetSheet } from './assetSheets';
import { driverText, numTxt, vehicleRows, vehicleView, vehName } from './vehicles';

const dateXl = (d?: ISODate) => (d ? dmy(d) : '');
const holderXl = (s: Pick<AppState, 'people' | 'cadreList'>, h?: AssetHolder): string => {
  if (!h) return 'ΑΧΡΕΩΤΟ'; const x = holderParts(s, h);
  return upper((x.rank + ' ' + x.name).trim()) + (h.k === 'unit' ? ' (ΑΛΛΗ ΜΟΝΑΔΑ)' : h.k === 'ext' ? ' (ΦΥΣΙΚΟ ΠΡΟΣΩΠΟ)' : '');
};
/** The sheets of the vehicle file; the history sheets keep deleted vehicles. */
export function vehicleSheets(s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'assetLog' | 'settings'>, d: ISODate): AssetSheet[] {
  const cfg: AssetCfg = assetCfgOf(s.settings); const rows = vehicleRows(s); const out: AssetSheet[] = []; const used = new Set<string>();
  const uniq = (n: string) => { let x = upper(n).replace(/[\\/?*[\]:]/g, '-').slice(0, 31) || 'ΦΥΛΛΟ'; let i = 2; const base = x; while (used.has(x)) x = base.slice(0, 28) + ' (' + i++ + ')'; used.add(x); return x; };
  const sorted = vehicleView(s, {}, rows);
  for (const c of cfg.cats) {
    if (c.kind !== 'vehicle') continue; const l = sorted.filter(r => r.a.cat === c.id); if (!l.length) continue;
    const u = c.hours ? 'ΩΡΕΣ' : 'ΧΛΜ'; const fx = c.fields;
    const head = ['Α/Α', 'ΤΥΠΟΣ', 'ΠΙΝΑΚΙΔΑ', 'ΟΔΗΓΟΣ', 'ΧΡΕΩΜΕΝΟ ΣΕ', u, 'ΚΑΤΑΣΤΑΣΗ', 'ΤΕΛ. ΣΥΝΤΗΡΗΣΗ', 'ΕΠΟΜ. ΣΥΝΤΗΡΗΣΗ', ...fx.map(x => upper(x.name)), 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
    out.push({ name: uniq(c.name), title: 'ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ ' + upper(c.name) + ' ' + dmy(d), head, kind: 'vehicle', note: 'ΤΟ ΟΧΗΜΑ ΠΟΥ ΔΕΝ ΕΧΕΙ ΚΑΤΟΧΟ ΦΑΙΝΕΤΑΙ ΩΣ «ΑΧΡΕΩΤΟ»',
      rows: l.map((r, j) => {
        const a = r.a; const nx = [a.maint?.next ? dmy(a.maint.next) : '', a.maint?.nextKm != null ? numTxt(a.maint.nextKm) + ' ' + u : ''].filter(Boolean).join(' Ή ');
        const lt = [dateXl(a.maint?.last), a.maint?.lastKm != null ? numTxt(a.maint.lastKm) + ' ' + u : ''].filter(Boolean).join(' ΣΤΑ ');
        return [j + 1, upper(a.type), upper(a.plate || a.no), upper(driverText(s, a.driver)), holderXl(s, a.holder), a.km != null ? numTxt(a.km) : '', upper(STATE_TXT[a.state] + (a.why && a.state !== 'ok' ? ': ' + a.why : '')),
          lt, nx, ...fx.map(x => upper(a.extra?.[x.id] || '')), upper([a.acc && 'ΠΑΡΕΛΚΟΜΕΝΑ: ' + a.acc, a.note].filter(Boolean).join(' · '))];
      }) });
  }
  // the history: with all vehicles, also the deleted ones (the history stays)
  const vehs = new Map((s.assets || []).filter(a => catOf(cfg, a.cat)?.kind === 'vehicle').map(a => [a.id, a]));
  const evs = (what: AssetEvent['what']) => (s.assetLog || []).filter(e => e.what === what && vehs.has(e.aid)).map((e, i) => [e, i] as const).sort((x, y) => x[0].date.localeCompare(y[0].date) || x[1] - y[1]).map(x => x[0]);
  const nameOf = (id: string) => { const a = vehs.get(id)!; return upper(vehName(a)); };
  out.push({ name: uniq('ΚΑΥΣΙΜΑ'), title: 'ΚΑΥΣΙΜΑ ΟΧΗΜΑΤΩΝ ' + dmy(d), head: ['Α/Α', 'ΗΜΕΡΟΜΗΝΙΑ', 'ΟΧΗΜΑ', 'ΛΙΤΡΑ', 'ΧΛΜ'], kind: 'fuel', note: 'ΤΑ ΧΙΛΙΟΜΕΤΡΑ (Ή ΩΡΕΣ ΚΙΝΗΤΗΡΑ) ΕΙΝΑΙ ΑΥΤΑ ΠΟΥ ΕΙΧΕ ΤΟ ΟΧΗΜΑ ΣΤΟ ΓΕΜΙΣΜΑ',
    rows: evs('fuel').map((e, j) => [j + 1, dmy(e.date), nameOf(e.aid), e.litres ?? '', e.km != null ? numTxt(e.km) : '']) });
  out.push({ name: uniq('ΣΥΝΤΗΡΗΣΕΙΣ'), title: 'ΣΥΝΤΗΡΗΣΕΙΣ ΟΧΗΜΑΤΩΝ ' + dmy(d), head: ['Α/Α', 'ΗΜΕΡΟΜΗΝΙΑ', 'ΟΧΗΜΑ', 'ΧΛΜ', 'ΣΗΜΕΙΩΣΗ'], kind: 'maint', note: 'ΟΙ ΣΥΝΤΗΡΗΣΕΙΣ ΠΟΥ ΕΧΟΥΝ ΚΑΤΑΧΩΡΗΘΕΙ ΣΤΟ ΜΗΤΡΩΟ, ΑΠΟ ΤΗΝ ΠΑΛΙΟΤΕΡΗ ΠΡΟΣ ΤΗΝ ΠΙΟ ΠΡΟΣΦΑΤΗ',
    rows: evs('maint').map((e, j) => [j + 1, dmy(e.date), nameOf(e.aid), e.km != null ? numTxt(e.km) : '', upper(e.text || '')]) });
  return out;
}
