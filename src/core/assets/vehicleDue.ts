// The next maintenance of a vehicle that has none stored, and the bar that shows how much of the period has passed.
//
// Purpose: `proposedNext` (the next date / reading that follows from the last maintenance and «every», for the form to
//   propose and the card to offer) and `maintBar` (which of date or reading is shown and how full its bar is).
// Does NOT: write anything (the form saves it, the card runs `saveAsset`) or decide when a vehicle is due (`vehMaint`).
// Owner layer: core/assets (pure: no fs, no Electron, no React).
// Why: a vehicle with «Τελευταία συντήρηση» and «Κάθε N μήνες» but no «Επόμενη» gave no reminder at all.
// Covering test: test/vehicle-due.test.ts.
import { dayOrd, type ISODate } from '../lib/dates';
import type { Asset, AssetCat } from '../model/assets';
import { doMaint } from './assets';
import { vehMaint, type VMaint } from './vehicles';

/** The next maintenance that follows from the last one; only the parts the vehicle does not have yet. */
export interface NextMaint {
  next?: ISODate;
  nextKm?: number;
}

/**
 * Date: last + «every» months (of the vehicle, else of the category). Reading: last reading + «every N km» of the category.
 * The same rule as `doVehMaint`. A part the vehicle already has, or that cannot be computed, is left out.
 * @see test/vehicle-due.test.ts
 */
export function proposedNext(a: Pick<Asset, 'maint'>, c: AssetCat | undefined): NextMaint {
  const m = a.maint;
  const out: NextMaint = {};
  if (!m) return out;
  if (!m.next && m.last) {
    const next = doMaint(a as Asset, c, m.last).next;
    if (next) out.next = next;
  }
  if (m.nextKm == null && m.lastKm != null && c?.everyKm) out.nextKm = m.lastKm + c.everyKm;
  return out;
}

/** What the list shows for the next maintenance: by date or by reading, and the share of the period that has passed. */
export interface MaintBar {
  basis: 'date' | 'km';
  /** 0 to 1; `null` = no «last», so there is no bar, only the text. */
  frac: number | null;
  st: VMaint['st'];
}

const clamp = (x: number): number => Math.min(1, Math.max(0, x));

const share = (from: number, to: number, now: number): number =>
  to > from ? clamp((now - from) / (to - from)) : now >= to ? 1 : 0;

/**
 * `null` = no next maintenance at all. A due or late vehicle shows what makes it so (`vehMaint().by`); else the reading
 * when there is one to compare with, else the date.
 * @see test/vehicle-due.test.ts
 */
export function maintBar(
  a: Pick<Asset, 'maint' | 'km'>,
  c: Pick<AssetCat, 'everyKm'> | undefined,
  today: ISODate,
  warn: number,
): MaintBar | null {
  const m = a.maint;
  if (!m || (!m.next && m.nextKm == null)) return null;
  const v = vehMaint(a, c, today, warn);
  const due = v.st === 'soon' || v.st === 'overdue';
  const basis = due && v.by ? v.by : m.nextKm != null && (a.km != null || !m.next) ? 'km' : 'date';
  let frac: number | null = null;
  if (basis === 'km') {
    if (m.lastKm != null && a.km != null) frac = share(m.lastKm, m.nextKm!, a.km);
  } else if (m.last) frac = share(dayOrd(m.last), dayOrd(m.next!), dayOrd(today));
  return { basis, frac, st: v.st };
}
