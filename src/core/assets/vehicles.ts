// Vehicles: maintenance by date or by kilometres, fuel, status, counts and the vehicle line of the «ΗΚΑΙ».
//
// Purpose: pure functions on the register for the screen «Οχήματα» (maintenance «whichever comes first», status badge,
//   counts, table rows) and `hkaiVeh`, the «Κατάσταση οχημάτων» line of the «ΗΚΑΙ» filled from the register.
// Does NOT: draw anything, write Excel (vehicleSheets.ts) or change the state (core/commands/handlers/assets.ts).
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: @decision Michael 17/11 (sergeant proposal, phase 5): the vehicles use the same register as the weapons.
//   «In motion» = a km or fuel event on that day (no new switch).
// Covering test: test/vehicles.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { normGreek, upper, upperKey } from '../lib/text';
import type { Asset, AssetCat, AssetEvent, AssetHolder } from '../model/assets';
import type { HkVehicle } from '../model/hkaiSettings';
import type { AppState } from '../model/state';
import {
  assetCfgOf,
  collator,
  doMaint,
  holderParts,
  maintState,
  registry,
  type AssetRow,
  type MaintState,
} from './assets';

/** A number with thousands dots (48.210) and the unit of the category: «χλμ», or «ώρ.» for those that count engine hours. */
export const numTxt = (n: number): string =>
  String(Math.round(n * 10) / 10)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const unitTxt = (c?: Pick<AssetCat, 'hours'>): string => (c?.hours ? 'ώρ.' : 'χλμ');
export const kmTxt = (n: number | undefined, c?: Pick<AssetCat, 'hours'>): string =>
  n == null ? '—' : numTxt(n) + (c?.hours ? ' ώρ.' : '');
export const vehName = (a: Pick<Asset, 'type' | 'plate' | 'no'>): string =>
  [a.type, a.plate || a.no].filter(Boolean).join(' · ');

// ---------- the vehicles of the register ----------
export const vehicleRows = (
  s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'>,
  all?: AssetRow[],
): AssetRow[] => (all || registry(s)).filter((r) => r.cat?.kind === 'vehicle');
/** Did the vehicle move (km or fuel event) on day d? */
export const movedOn = (a: Pick<Asset, 'id' | 'kmOn'>, log: AssetEvent[] | undefined, d: ISODate): boolean =>
  a.kmOn === d || (log || []).some((e) => e.aid === a.id && e.date === d && (e.what === 'km' || e.what === 'fuel'));

// ---------- maintenance: date or kilometres, whichever comes first ----------
const RANK: Record<MaintState, number> = { none: 0, ok: 1, soon: 2, overdue: 3 };
export interface VMaint {
  st: MaintState;
  by?: 'date' | 'km';
  days: number | null;
  kmLeft: number | null;
}
// Warning margin for kilometres: 1/10 of the category interval (5,000 → 500)
const kmWarn = (c?: Pick<AssetCat, 'everyKm'>) => Math.max(1, Math.round((c?.everyKm || 5000) / 10));
export function vehMaint(
  a: Pick<Asset, 'maint' | 'km'>,
  c: Pick<AssetCat, 'everyKm'> | undefined,
  today: ISODate,
  warn: number,
): VMaint {
  const d = maintState(a, today, warn);
  const n = a.maint?.next;
  const days = n
    ? Math.round((new Date(n + 'T12:00:00').getTime() - new Date(today + 'T12:00:00').getTime()) / 864e5)
    : null;
  const nk = a.maint?.nextKm;
  const kmLeft = nk != null && a.km != null ? nk - a.km : null;
  const k: MaintState = kmLeft == null ? 'none' : kmLeft <= 0 ? 'overdue' : kmLeft <= kmWarn(c) ? 'soon' : 'ok';
  const by = RANK[k] > RANK[d] ? 'km' : RANK[d] > 0 ? 'date' : undefined;
  return { st: RANK[k] > RANK[d] ? k : d, by, days, kmLeft };
}
/** The maintenance just done (date, km): next = date + `every` months and/or km + `everyKm`. */
export function doVehMaint(a: Asset, c: AssetCat | undefined, date: ISODate, km?: number): NonNullable<Asset['maint']> {
  const m = { ...doMaint(a, c, date) };
  if (km != null) {
    m.lastKm = km;
    if (c?.everyKm) m.nextKm = km + c.everyKm;
    else delete m.nextKm;
  }
  return m;
}
/** Fuel or km update km/kmOn only when the day is not older than the last reading. */
export function withKm(a: Asset, km: number | undefined, date: ISODate): Asset {
  if (km == null || !isFinite(km) || km < 0) return a;
  return !a.kmOn || date >= a.kmOn ? { ...a, km, kmOn: date } : a;
}

// ---------- status in the table ----------
export interface VStatus {
  tone: 'ok' | 'warn' | 'bad' | 'outline';
  text: string;
  tip?: string;
}
export function vehStatus(
  a: Asset,
  c: AssetCat | undefined,
  log: AssetEvent[] | undefined,
  today: ISODate,
  warn: number,
): VStatus {
  if (a.state === 'immobile') return { tone: 'bad', text: 'Ακινησία' + (a.why ? ': ' + a.why : ''), tip: a.why };
  if (a.state === 'repair') return { tone: 'bad', text: 'Προς επισκευή', tip: a.why };
  if (a.state === 'writeoff') return { tone: 'outline', text: 'Προς διαγραφή', tip: a.why };
  const m = vehMaint(a, c, today, warn);
  if (m.st === 'overdue')
    return {
      tone: 'bad',
      text: 'Καθυστέρηση συντήρησης',
      tip:
        m.by === 'km' ? 'Πέρασε το όριο ' + kmTxt(a.maint?.nextKm, c) : 'Η συντήρηση ήταν για ' + dmy(a.maint!.next!),
    };
  if (m.st === 'soon')
    return {
      tone: 'warn',
      text:
        m.by === 'km'
          ? 'Συντήρηση σε ' + numTxt(m.kmLeft!) + ' ' + unitTxt(c)
          : 'Συντήρηση ' + dmy(a.maint!.next!).slice(0, 5),
    };
  return movedOn(a, log, today) ? { tone: 'ok', text: 'Σε κίνηση' } : { tone: 'ok', text: 'Διαθέσιμο' };
}

// ---------- counts of the screen ----------
export interface VStats {
  total: number;
  moving: number;
  down: number;
  due: number;
}
export function vehStats(rows: AssetRow[], log: AssetEvent[] | undefined, today: ISODate, warn: number): VStats {
  const o = { total: rows.length, moving: 0, down: 0, due: 0 };
  for (const r of rows) {
    if (movedOn(r.a, log, today)) o.moving++;
    if (r.a.state === 'repair' || r.a.state === 'immobile') o.down++;
    const m = vehMaint(r.a, r.cat, today, warn).st;
    if (m === 'soon' || m === 'overdue') o.due++;
  }
  return o;
}
export interface VQuery {
  cat?: string;
  q?: string;
}
/** The table rows: category, type, plate. */
export function vehicleView(
  s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'settings'>,
  o: VQuery,
  all?: AssetRow[],
): AssetRow[] {
  const cfg = assetCfgOf(s.settings);
  const order = new Map(cfg.cats.map((c, i) => [c.id, i]));
  const q = normGreek(o.q || '').replace(/\s+/g, ' ');
  return vehicleRows(s, all)
    .filter(
      (r) =>
        (!o.cat || r.a.cat === o.cat) &&
        (!q ||
          normGreek(
            [r.a.type, r.a.no, r.a.plate, driverText(s, r.a.driver), r.cat?.name, r.a.why, r.a.note].join(' '),
          ).includes(q)),
    )
    .sort(
      (x, y) =>
        (order.get(x.a.cat) ?? 99) - (order.get(y.a.cat) ?? 99) ||
        collator.compare(x.a.type, y.a.type) ||
        collator.compare(x.a.plate || x.a.no, y.a.plate || y.a.no),
    );
}
export function driverText(s: Pick<AppState, 'people' | 'cadreList'>, h?: Asset['driver']): string {
  if (!h) return '';
  const x = holderParts(s, h);
  return (x.rank + ' ' + x.name).trim();
}
/** The vehicles a person or member drives. */
export const drivenBy = (rows: AssetRow[], h: AssetHolder): AssetRow[] =>
  rows.filter((r) => {
    const d = r.a.driver;
    return (
      r.cat?.kind === 'vehicle' &&
      !!d &&
      (d.k === 'person' ? h.k === 'person' && d.pid === h.pid : h.k === 'cadre' && d.cid === h.cid)
    );
  });

// ---------- «ΗΚΑΙ» vehicle state from the register ----------
/**
 * prov: not deleted · kin: moved that day · maint: in repair or maintenance overdue · dmg: immobile (a vehicle counts in only
 * one of maint/dmg). No vehicle record = undefined (what was typed by hand stays). `only`: count just the vehicles it
 * accepts (one row of the table of another unit, `vehRowOf`); then no vehicle gives zeros, not undefined.
 */
export function vehHkai(
  s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'assetLog' | 'settings'>,
  d: ISODate,
  only?: (r: AssetRow) => boolean,
): HkVehicle | undefined {
  const cfg = assetCfgOf(s.settings);
  const rows = vehicleRows(s).filter((r) => !only || only(r));
  if (!rows.length) return only ? { type: '', prov: 0, kin: 0, maint: 0, dmg: 0 } : undefined;
  const h: HkVehicle = { type: '', prov: rows.length, kin: 0, maint: 0, dmg: 0 };
  for (const r of rows) {
    if (movedOn(r.a, s.assetLog, d)) h.kin!++;
    if (r.a.state === 'immobile') h.dmg!++;
    else if (r.a.state === 'repair' || (r.a.state === 'ok' && vehMaint(r.a, r.cat, d, cfg.warnDays).st === 'overdue'))
      h.maint!++;
  }
  const names: string[] = [];
  for (const c of cfg.cats) if (c.kind === 'vehicle' && rows.some((r) => r.a.cat === c.id)) names.push(upper(c.name));
  for (const r of rows)
    if (!r.cat) {
      const t = upper(r.a.type);
      if (t && !names.includes(t)) names.push(t);
    }
  h.type = names.join(', ');
  return h;
}
/** What the form gets: option off (default) = exactly what was typed by hand; on = typed values win, gaps come from the register. */
export function hkaiVeh(
  s: Pick<AppState, 'people' | 'cadreList' | 'assets' | 'assetLog' | 'settings'>,
  d: ISODate,
): HkVehicle | undefined {
  const man = s.settings.hkai?.veh;
  if (!s.settings.hkai?.vehReg) return man;
  const c = vehHkai(s, d);
  if (!c) return man;
  return {
    type: man?.type?.trim() ? man.type : c.type,
    prov: man?.prov ?? c.prov,
    kin: man?.kin ?? c.kin,
    maint: man?.maint ?? c.maint,
    dmg: man?.dmg ?? c.dmg,
  };
}

// The vehicle table of another unit has rows of its own by kind («1/4 τόνων», «3/4 τόνων», «2 1/2 τόνων», «Ειδικά»): the row
// a vehicle goes to. It matches when the word of the row (without «τόνων») is its type, its category or the value of one of
// its fields (e.g. an own field «Τόνοι»), or stands inside the type as a word of its own («JEEP 1/4»).
const vnorm = (t: string) =>
  upperKey(t)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
/** The label of a table row without the unit word («2 1/2 τόνων» → «2 1/2»). */
export const vehRowCore = (label: string) =>
  vnorm(label)
    .replace(/\s*(ΤΟΝΩΝ|ΤΟΝΟΙ|ΤΟΝ\.?|TN|T)$/u, '')
    .trim();
/**
 * The index of the row of `labels` that vehicle `r` belongs to; null = no row, -1 = more than one row (it counts nowhere).
 * @param catName - the name of the category of the vehicle
 */
export function vehRowOf(r: AssetRow, labels: string[], catName: string): number | null {
  const texts = [r.a.type, catName, ...Object.values(r.a.extra || {})]
    .filter((x): x is string => typeof x === 'string' && !!x.trim())
    .map(vnorm);
  const hits: number[] = [];
  for (const [i, l] of labels.entries()) {
    const full = vnorm(l),
      core = vehRowCore(l);
    if (!core) continue;
    const word = core.length >= 2 && (/\d/.test(core) || core.length >= 4);
    const esc = core.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    if (
      texts.some(
        (t) =>
          t === full ||
          t === core ||
          (word && new RegExp('(^|[^\\p{L}\\d/])' + esc + '($|[^\\p{L}\\d/])', 'u').test(t)),
      )
    )
      hits.push(i);
  }
  return hits.length === 1 ? hits[0] : hits.length ? -1 : null;
}
