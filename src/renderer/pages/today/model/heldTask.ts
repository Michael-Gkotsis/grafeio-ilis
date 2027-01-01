// The «Σήμερα» task of the desk that owns «Υλικό»: items still charged to a person who is out of the strength.
// Purpose: `heldTask`, one line that opens the register on «Σε εκτός δύναμης».
// Does NOT: hand anything in (only the user does) or show for an office with no desks.
// Owner layer: renderer/pages/today. Why: «Εκτός δύναμης» of another desk is masked for «Υλικό», so nothing tells the
//   desk that owns it; one office on one PC hands them in (or is warned) in the same command.
// Covering test: test/left-extras.test.ts.
import { assetView } from '../../../../core/assets/assets';
import { hasDesks, ownsArea, type OrgFile } from '../../../../core/org';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { isShown } from '../../../shared/lib/shown';
import type { Nav } from '../../../shared/model';

/** The task, or none (no desks, another desk's «Υλικό», the screen closed, or nothing charged). */
export function heldTask(s: AppState, org: OrgFile | null, today: ISODate, nav: Nav) {
  if (!org || !hasDesks(org) || !ownsArea(org, 'assets') || !isShown(s.settings, 'weapons')) return [];
  const rows = assetView(s, { filter: 'out' }, today);
  if (!rows.length) return [];
  const wtab = rows.some((r) => r.cat?.kind !== 'material') ? 'mitroo' : 'yliko';
  return [
    {
      key: 'heldOut',
      kind: 'offices' as const,
      title: 'Χρεωμένα σε άτομο εκτός δύναμης: ' + rows.length,
      sub: 'Δεν παραδίδονται μόνα τους',
      urgent: true,
      btn: 'Άνοιξε το Μητρώο',
      fn: () => nav.go('weapons', { wtab, afilter: 'out' }),
    },
  ];
}
