// The two other views of the «Στελέχη» page: «Πρόγραμμα αδειών» and «Υπηρεσίες στελεχών».
// Purpose: `CadreAltView` draws the page header and the view tabs over the body of the chosen view, and opens the
//   «Στοιχεία υπηρεσιών» dialog of a member from the duty view.
// Does NOT: know the rules of either view (CadrePlanView, CadreDutyView do).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadre.ts, #342 and #344); keeps `CadreScreen` short.
// Covering test: test/cadre-leave-screens.test.ts, test/cadre-duty-screens.test.ts.
import { useState, type ReactNode } from 'react';
import type { Cadre } from '../../../../shared/domain';
import { DutyPersonDialog } from '../../../features/cadre-edit';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { CadreDutyCard, GroupsBoard } from '../../../features/cadre-duty-set';
import { PageHeader, Segmented } from '../../../shared/ui';
import { CadreCheckView } from './CadreCheckView';
import { CadreDutyView } from './CadreDutyView';
import { CadreSiView } from './CadreSiView';
import { CadreWhoView } from './CadreWhoView';
import { CadrePlanView } from './CadrePlanView';
import { MeasuresTab } from './MeasuresTab';
import { cadreShows } from '../model/cadreShows';

/** The parts of Στελέχη › Υπηρεσίες (nav param `cpart`; missing = the month; `who` = «Ποιος κάνει τι», PA.5; `si` = «Σ.Ι. και καταστάσεις», PA.6a). */
export const DUTY_PARTS = [
  { value: 'month', label: 'Μήνας' },
  { value: 'check', label: 'Έλεγχος' },
  { value: 'who', label: 'Ποιος κάνει τι' },
  { value: 'groups', label: 'Ομάδες' },
  { value: 'limits', label: 'Όρια' },
  { value: 'si', label: 'Σ.Ι. και καταστάσεις' },
];
/** The parts that write the set-up of one office: not offered in a total. */
const OWN_PARTS = new Set(['groups', 'limits', 'si']);
/** The part to show for a nav value: an unknown one is the month. */
export const dutyPartOf = (v: unknown): 'month' | 'check' | 'who' | 'groups' | 'limits' | 'si' =>
  v === 'check' || v === 'who' || v === 'groups' || v === 'limits' || v === 'si' ? v : 'month';

/** Props of `CadreAltView`. `tabs` is the row of the view tabs (the page owns the nav param). */
export interface CadreAltViewProps {
  view: 'plan' | 'duty' | string;
  tabs: ReactNode;
}

/** The page of the plan or duty view. */
export function CadreAltView({ view, tabs }: CadreAltViewProps) {
  const nav = useNav();
  const [dutyFor, setDutyFor] = useState<Cadre | null>(null);
  const { state } = useStore();
  // Σ.Ι., groups and limits set up ONE office, so a total of several offices has only the parts that show
  const parts = state.joined ? DUTY_PARTS.filter((p) => !OWN_PARTS.has(p.value)) : DUTY_PARTS;
  const asked = dutyPartOf(nav.params.cpart);
  const part = parts.some((p) => p.value === asked) ? asked : 'month';
  const { soldiers } = cadreShows(state.settings);
  const ro = useReadOnly(); // the drag writes: a read-only office gets no drag hint (Office levels 1.7)
  if (view === 'measures')
    return (
      <div>
        <PageHeader
          title="Στελέχη"
          sub="Ευεργετικά μέτρα: ποιος δεν μπαίνει σε ποιες υπηρεσίες, από πότε και ως πότε. Γράψε και δικά σου."
        />
        {tabs}
        <MeasuresTab />
      </div>
    );
  if (view === 'duty')
    return (
      <div>
        <PageHeader
          title="Στελέχη"
          sub={
            'Υπηρεσίες στελεχών του μήνα: ομάδες, όρια και περιορισμοί.' +
            (soldiers ? ' Μετρούν μαζί με όσες κάνουν με το χέρι στις θέσεις των στρατιωτών.' : '')
          }
        />
        {tabs}
        <Segmented
          small={true}
          label="Μέρος της σελίδας"
          value={part}
          onChange={(v: string) => nav.set({ cpart: v === 'month' ? undefined : v })}
          items={parts}
        />
        {part === 'check' ? (
          <CadreCheckView />
        ) : part === 'who' ? (
          <CadreWhoView />
        ) : part === 'groups' ? (
          <GroupsBoard />
        ) : part === 'limits' ? (
          <CadreDutyCard />
        ) : part === 'si' ? (
          <CadreSiView />
        ) : (
          <CadreDutyView onInfo={(c: Cadre) => setDutyFor(c)} />
        )}
        {dutyFor && <DutyPersonDialog key={dutyFor.id} c={dutyFor} onClose={() => setDutyFor(null)} />}
      </div>
    );
  return (
    <div>
      <PageHeader
        title="Στελέχη"
        sub={
          'Πρόγραμμα αδειών του μήνα: ποιος λείπει και πότε.' +
          (ro ? '' : ' Σύρε πάνω στις μέρες για να βάλεις άδεια ή απαλλαγή.')
        }
      />
      {tabs}
      <CadrePlanView onOpen={(id: string, ids: string[]) => nav.openCadre(id, ids)} />
    </div>
  );
}
