// The value of the fields of a report that come from unit mode and from the cadre programme.
//
// Purpose: `extraField`: for a soldier the «Λόχος / Ίλη», the date of entry into the strength and the approximate
//   discharge month (unit mode); for a cadre member the duty of the day from the cadre programme, the leave balance
//   (days, all kinds) and the balance of exemptions.
// Does NOT: know the other fields (fieldValue.ts) or choose the rows.
// Owner layer: core/reports (pure: no fs, no Electron, no React); imports core/cadre, core/people and core/model.
// Why: `fieldValue` is over the function-size limit and may not grow; its two switches end with this one call.
// Covering test: test/audit-1811-phase6.test.ts.
import { dmy, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { Cadre } from '../model/cadreRecord';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { apalLeft, quotaBalances } from '../cadre/balance';
import { dutyCfgOf, serviceOf } from '../cadre/dutyCfg';
import { dischargeDay } from '../leaves/discharge';
import { leaveFacts } from '../leaves/facts';
import { isUnit } from '../model/mode';
import { dischargeLabel, personDischarge } from '../people/unitMode';
import type { Row } from './rowTypes';
import { isOwnKey, ownCellValue } from './ownCols';

/** The field `f` of a soldier (`sub`, `inOn`, `disch`) or of a cadre member (`cduty`, `cleave`, `capal`, `csex`) on day `d`; `null` for any other. */
export function extraField(s: AppState, isCadre: boolean, x: Row, f: string, d: ISODate): string | number | null {
  if (isOwnKey(f)) {
    // L3.8: an own field of the card; a cadre member on a seat or with a weapon comes as a person with `cid`
    const { id, cid } = x as { id: number | string; cid?: string };
    return ownCellValue(s, isCadre ? 'c:' + id : cid ? 'c:' + cid : 'p:' + id, f);
  }
  if (isCadre) {
    const c = x as Cadre;
    switch (f) {
      case 'cduty':
        return (s.cadreDuties || [])
          .filter((y) => y.cid === c.id && y.date === d)
          .map((y) => upper(serviceOf(dutyCfgOf(s.settings), y.svc)?.svc.name || ''))
          .filter(Boolean)
          .join(', ');
      case 'cleave':
        return quotaBalances(s, c.id, +d.slice(0, 4), undefined, d).reduce((a, b) => a + b.left, 0);
      case 'capal':
        return apalLeft(s, c, +d.slice(0, 4), d);
      case 'csex':
        return c.sex || '';
    }
    return null;
  }
  const p = x as Person;
  switch (f) {
    case 'sub':
      return upper(p.sub || '');
    case 'inOn':
      return p.inOn ? dmy(p.inOn) : '';
    case 'disch': {
      const g = personDischarge(p);
      return g ? upper(dischargeLabel(g)) : '';
    }
    case 'dischDay': {
      const g = isUnit(s.settings) ? dischargeDay(s, p) : null;
      return g ? dmy(g.on) : '';
    }
    case 'lvKan':
    case 'lvTap':
    case 'bMonths':
      return leaveFacts(s, p, d)[f] ?? '';
    case 'ekeFrom':
      return p.eke?.from ? dmy(p.eke.from) : '';
    case 'ekeTo':
      return p.eke?.to ? dmy(p.eke.to) : '';
  }
  return null;
}
