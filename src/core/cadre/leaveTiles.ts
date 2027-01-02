// The tiles of the yearly ready leaves on the card of a στέλεχος.
//
// Purpose: `readyLeaveTiles` = one entry for each leave with days a year (φοιτητική, σχολική, ασθένειας τέκνου) that he
//   took in the shown year (or school year) or in the one before.
// Does NOT: draw them (widgets/cadre-sheet/ui/ReadyLeaveTile.tsx) or count the quotas (balance.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// @decision Michael 23/12 (ΦΕΚ proposal 15).
// Covering test: test/cadre-leave-rules.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { CadreRuleId } from '../model/cadreLeaveRule';
import type { AppState } from '../model/state';
import { cadreAbsOf } from '../people/kinds';
import { absOf, leaveCfgOf, usesQuota } from './balance';
import { daysCharged } from './leaveDays';
import { cadreHome } from './officeOf';
import { leaveYearOf } from './leaveNotes';
import { CADRE_RULE_IDS, cadreRuleIdOf, cadreRuleOf } from './leaveRules';

/** One tile: days of the year (`total`), taken and left; `perTwo` = the limit of each two months. */
export interface ReadyLeaveTileData {
  id: CadreRuleId;
  name: string;
  total: number;
  used: number;
  left: number;
  perTwo?: number;
}

/**
 * @param year - the year the card shows; for a school year, today's one in the running year, else the one ending in `year`
 */
export function readyLeaveTiles(
  s: Pick<AppState, 'cadreAbs' | 'settings' | 'joined'>,
  cid: string,
  year: number,
  today: ISODate,
): ReadyLeaveTileData[] {
  s = cadreHome(s, cid);
  const lists = s.settings.lists;
  const cfg = leaveCfgOf(s.settings);
  const recs = absOf(s, cid);
  return CADRE_RULE_IDS.flatMap((id) => {
    const rule = cadreRuleOf(s.settings, id);
    if (rule.year == null) return [];
    const mine = recs.filter((a) => cadreRuleIdOf(a.kind, lists) === id);
    if (!mine.length) return [];
    // a kind in a quota of the unit has the quota's own tile
    if (cfg.quotas.some((q) => usesQuota(q, mine[0].kind, lists))) return [];
    const base = +today.slice(0, 4) === year ? today : year + '-06-30';
    const [lo, hi] = leaveYearOf(rule.period === 'school' ? base : year + '-06-30', rule.period);
    const [plo, phi] = leaveYearOf(addDays(lo, -1), rule.period);
    const working = !!rule.work || cfg.count === 'working';
    const sum = (from: ISODate, to: ISODate) =>
      mine.reduce((n, a) => n + daysCharged(a, from, to, working, s.settings), 0);
    const used = sum(lo, hi);
    if (!used && !sum(plo, phi)) return [];
    const name = cadreAbsOf(mine[0].kind, lists)?.[1] || mine[0].kind;
    return [
      { id, name, total: rule.year, used, left: rule.year - used, ...(rule.perTwo ? { perTwo: rule.perTwo } : {}) },
    ];
  });
}
