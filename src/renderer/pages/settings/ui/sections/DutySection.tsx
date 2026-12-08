// «Ρυθμίσεις › Υπηρεσίες»: the hub of seven rows (UX v2 step 4) or the card of the open part (Υπηρεσίες, Σ.Ι.,
//   Καταστάσεις, Αργίες).
// Purpose: `DutySection`: the hub when `dsub` is missing, else a line «‹ Ρυθμίσεις › Υπηρεσίες › …» above one card.
// Does NOT: hold state; the open part is the route parameter. Leaving with unsaved changes asks first (`requestLeave`).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/settings.ts (Phase 6, S4); the markup is
//   exactly what the htm version rendered.
// Covering test: test/screens-settings-guide.test.ts, test/settings-screen-view.test.ts.
import { requestLeave } from '../../../../shared/lib/pending';
import { useNav } from '../../../../shared/model';
import { BackLine } from '../../../../shared/ui';
import { DUTY_SUBS, HOME_SECTION, dutySubOf } from '../../model/screenView';
import { BlocksCard } from './BlocksCard';
import { DutyHub } from './DutyHub';
import { HolidaysCard } from './HolidaysCard';
import { SiCard } from './SiCard';
import { StatCard } from './StatCard';

/** The label of a part, for the last step of the line over the page. */
const subLabel = (sub: string): string => DUTY_SUBS.find(([k]) => k === sub)?.[1] ?? '';

/**
 * «Υπηρεσίες»: the hub of seven rows, or the page of the part the `dsub` route parameter names, under the line
 * «‹ Ρυθμίσεις › Υπηρεσίες › part».
 */
export function DutySection() {
  const nav = useNav();
  if (!DUTY_SUBS.some(([k]) => k === nav.params.dsub)) return <DutyHub />;
  const sub: string = dutySubOf(nav.params.dsub);
  return (
    <div className="stack">
      <BackLine
        steps={[
          { label: 'Ρυθμίσεις', onClick: () => requestLeave(() => nav.set({ tab: HOME_SECTION, dsub: undefined })) },
          { label: 'Υπηρεσίες', onClick: () => requestLeave(() => nav.set({ tab: 'duty', dsub: undefined })) },
          { label: subLabel(sub) },
        ]}
      />
      {sub === 'si' ? <SiCard /> : sub === 'stat' ? <StatCard /> : sub === 'hol' ? <HolidaysCard /> : <BlocksCard />}
    </div>
  );
}
