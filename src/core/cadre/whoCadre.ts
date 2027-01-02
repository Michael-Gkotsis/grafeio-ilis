// «Ποιος κάνει τι» of the cadre (PA.5): the state of one member for one service, and the measures a member has, in short words.
//
// Purpose: `serviceCell` (one cell of the table members × services: «—», «measure», «no», «yes»), `memberChips` (the measures a
//   member has today or later, as short texts) and `limitShort` («4+1»).
// Does NOT: write anything (command `setCadreSkip`, `setMemberMeasure`), draw anything or judge a weekday: a measure that stops
//   only some weekdays or holidays never makes a cell «measure» (it shows in the days and in the chips).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// Why: Michael 15/12 (mockup B12). The «measure» cell uses the SAME rules as the eligibility (`personReasons`, `measureBlocks`),
//   so the table never says something the duty menus do not.
// Covering test: test/pa5-who-core.test.ts.
import { dm, type ISODate } from '../lib/dates';
import type { Cadre, CadreService } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { dutyCfgOf, inGroup, isOff, personOf, serviceOf } from './dutyCfg';
import { needMiss } from '../duty/needRule';
import { personReasons } from './dutyEligible';
import { monthLimit } from './dutyCount';
import { measureItems } from './measureList';
import { siBlock } from './cadreWhoRules';
import { measureBlocks } from './measures';
import { isReadyId, PRIVATE_MEASURE } from './readyMeasures';
import { monthOf } from './plan';

/** One cell: `none` = «—» (not in his groups), `measure` = a measure stops him (open it with `mid`), `si` = his Σ.Ι. stops him (PA.6a), `side` = the service is for officers only and he is not one, `need` = he lacks what the service asks for («Αυστηρά»), `no` / `yes` = «Ναι / Όχι». */
export type ServiceCell =
  | { kind: 'none' }
  | { kind: 'measure'; mid: string; text: string }
  | { kind: 'si'; text: string }
  | { kind: 'side'; text: string }
  | { kind: 'need'; text: string }
  | { kind: 'no' }
  | { kind: 'yes' };

const BUILTIN_BY_CODE: Record<string, string> = { none: 'b:none', only: 'b:only', no24: 'b:no24' };

/**
 * The cell of member `c` for service `svc` today. A measure (built-in `none` / `only` / `no24`, or an own one that stops the
 * service on every day) wins over «Όχι»; «—» when none of his groups has the service.
 * @param today - ISODate, local app time
 */
export function serviceCell(s: AppState, c: Cadre, svc: CadreService, today: ISODate): ServiceCell {
  const p = personOf(s, c.id);
  const group = dutyCfgOf(s.settings).groups.find((g) => g.services.some((v) => v.id === svc.id));
  if (!group || !inGroup(p, group.id)) return { kind: 'none' };
  // the same hard rule as the eligibility and the fill (`offOnly`)
  if (svc.offOnly && !isOff(s, c)) return { kind: 'side', text: svc.short + ': μόνο για αξιωματικούς' };
  const builtin = personReasons(s, c, today, svc).find((r) => BUILTIN_BY_CODE[r.code]);
  if (builtin) return { kind: 'measure', mid: BUILTIN_BY_CODE[builtin.code], text: builtin.text };
  const si = siBlock(s, c, svc); // PA.6a: his Σ.Ι. says «Όχι» for this service
  if (si) return { kind: 'si', text: 'Σ.Ι. ' + c.si + ': δεν κάνει ' + svc.short + ' (Σ.Ι. και καταστάσεις)' };
  const miss = svc.need && !svc.need.loose ? needMiss(s, svc.need, 'c:' + c.id, today) : null;
  if (miss) return { kind: 'need', text: svc.short + ': ζητά ' + miss };
  const own = measureBlocks(s, c.id, svc, today, true)[0];
  if (own) return { kind: 'measure', mid: own.mid, text: own.text };
  return p.skip?.includes(svc.id) ? { kind: 'no' } : { kind: 'yes' };
}

/** One short text of a member's measure: «Όχι 24ωρες · 31/01». `mid` opens it in «Ευεργετικά Μέτρα». */
export interface MemberChip {
  mid: string;
  text: string;
}

const DOW_SHORT = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
const until = (to: string): string => (to ? ' · ' + dm(to) : '');

/**
 * The measures every active member has today or later (an ended one is left out), in the order of the list of measures.
 * @returns member id → chips
 */
export function memberChips(s: AppState, today: ISODate): Map<string, MemberChip[]> {
  const cfg = dutyCfgOf(s.settings);
  const out = new Map<string, MemberChip[]>();
  for (const it of measureItems(s, today))
    for (const m of it.members) {
      if (m.state === 'ended') continue;
      // a ready measure (health data) says only that there is one: no name, no day
      const text = isReadyId(it.id)
        ? PRIVATE_MEASURE
        : it.id === 'b:only'
          ? 'Μόνο ' + (m.services || []).map((id) => serviceOf(cfg, id)?.svc.short || id).join(', ') + until(m.to)
          : it.id === 'b:noDow'
            ? 'Όχι ' +
              [1, 2, 3, 4, 5, 6, 0]
                .filter((d) => m.days?.includes(d))
                .map((d) => DOW_SHORT[d])
                .join(', ')
            : it.id === 'b:none'
              ? 'Καμία' + until(m.to)
              : it.name + until(m.to);
      const have = out.get(m.cid) || [];
      if (text !== PRIVATE_MEASURE || !have.some((h) => h.text === text))
        out.set(m.cid, [...have, { mid: it.id, text }]);
    }
  return out;
}

/** The monthly limit of a member as the duty screen shows it («4+1») and whether it is his own (`Cadre.monthMax` or «Όριο» of his card). */
export function limitShort(s: AppState, c: Cadre, today: ISODate): { text: string; own: boolean } {
  const lim = monthLimit(s, c, monthOf(today));
  return {
    text: lim.effBase + (lim.extra ? '+' + lim.extra : ''),
    own: personOf(s, c.id).limit != null || !!c.monthMax,
  };
}
