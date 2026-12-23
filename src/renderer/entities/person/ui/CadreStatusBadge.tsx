// The status chip of a cadre member in the «Στελέχη» list and on his card.
// Purpose: `cadreStatusBadge` shows «label · dates» with a tooltip that says how it counts in the ΗΚΑΙ, or «Παρών».
// Does NOT: find the status (shared/cadre does) or hold state: it is a plain function called while a parent renders.
// Owner layer: renderer/entities/person. Why: moved verbatim from screens/cadre.ts (`stBadge`, Phase 5.3c); the page and
//   the cadre sheet both draw it.
// Covering test: test/screens-main.test.ts (part of the screen snapshots).
import { GROUP_NAME, colShort, type CadreStatus } from '../../../../shared/cadre';
import type { UserLists } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { Badge } from '../../../shared/ui';
import { CADRE_TONE, absRange } from '../model/cadreAbs';

/** How the status counts in the ΗΚΑΙ; with «ΗΚΑΙ» closed only «Κωλυόμενος» / «Απών» stays. */
function counts(st: CadreStatus, lists: UserLists | undefined, hkai: boolean): string {
  if (!hkai) return st.group === 'list' ? '' : ' · ' + GROUP_NAME[st.group];
  if (st.group === 'list') return ' · Δεν μετρά στην ' + HK();
  return ' · ' + GROUP_NAME[st.group] + ' στην ' + HK() + ', στήλη «' + colShort(st.col, lists) + '»';
}

/** The chip of a cadre status (or «Παρών» when there is none). @param hkai false = the tip says nothing of the ΗΚΑΙ */
export const cadreStatusBadge = (st: CadreStatus | undefined, lists?: UserLists, hkai = true) =>
  st ? (
    <Badge tone={CADRE_TONE[st.group]} data-tip={st.label + ' · ' + absRange(st.abs) + counts(st, lists, hkai)}>
      {st.label} · {absRange(st.abs)}
    </Badge>
  ) : (
    <Badge tone="ok">Παρών</Badge>
  );
