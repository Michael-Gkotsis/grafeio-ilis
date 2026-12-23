// «Λήξεις»: the απαλλαγές of the cadre that must be taken soon.
//
// Purpose: `apalEnds` gives one candidate per active member: how many are not taken and the earliest last day from today.
// Does NOT: list a day that passed (units that never wrote the «πήρε» would get hundreds of rows), group rows or apply the
//   days of warning (ends.ts).
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: @decision Michael 23/12 (proposal 7). Only a member with a duty in the last 45 days can have a last day today or
//   later (a month at most), so nobody else gets a ledger.
// Covering test: test/apal-due.test.ts.
import { addDays, dm, dow, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { apalDue, openDue } from '../cadre/apalDue';
import { apalLedger, daysTxt, leaveCfgOf } from '../cadre/balance';
import { dutyStats } from '../duty/dutyStats';
import { cadreWho, type EndCand } from './endsSources';

/** How far back a duty can still have a last day ahead. */
const BACK = 45;

/** The candidates of the kind `apal` up to `last`; none when the switch of the settings is off. */
export function apalEnds(state: AppState, today: ISODate, last: ISODate): EndCand[] {
  const cfg = leaveCfgOf(state.settings);
  if (cfg.apalDue === false || cfg.apalPerDuty + cfg.apalHolExtra <= 0) return [];
  const since = addDays(today, -BACK);
  const recent = (d: ISODate) => d >= since && d <= today;
  const rostered = new Set((state.cadreDuties || []).filter((x) => recent(x.date)).map((x) => x.cid));
  const stats = dutyStats(state);
  return (state.cadreList || []).flatMap((c): EndCand[] => {
    if (!c.active || !(rostered.has(c.id) || (c.pid != null && stats.get(c.pid)?.log.some((e) => recent(e.d)))))
      return [];
    const due = apalDue(apalLedger(state, c, today), state.settings, cfg.apalExpire, today);
    const open = openDue(due, today);
    if (!open || open.first > last) return [];
    const when = dow(open.first) + ' ' + dm(open.first);
    const what = daysTxt(open.n) + (open.n === 1 ? ' μέρα, ως ' : ' μέρες, η πρώτη ως ') + when;
    return [{ day: open.first, kind: 'apal', item: 'Απαλλαγή', what, who: cadreWho(c), ref: { t: 'apal', cid: c.id } }];
  });
}
