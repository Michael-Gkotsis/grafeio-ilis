// The two other views of the «Στελέχη» page: «Πρόγραμμα αδειών» and «Υπηρεσίες στελεχών».
// Purpose: `CadreAltView` draws the page header and the view tabs over the body of the chosen view, and opens the
//   «Στοιχεία υπηρεσιών» dialog of a member from the duty view.
// Does NOT: know the rules of either view (CadrePlanView, CadreDutyView do).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadre.ts, #342 and #344); keeps `CadreScreen` short.
// Covering test: test/cadre-leave-screens.test.ts, test/cadre-duty-screens.test.ts.
import { useState, type ReactNode } from 'react';
import type { Cadre } from '../../../../shared/domain';
import { DutyPersonDialog } from '../../../features/cadre-edit';
import { useNav, useReadOnly } from '../../../shared/model';
import { PageHeader } from '../../../shared/ui';
import { CadreDutyView } from './CadreDutyView';
import { CadrePlanView } from './CadrePlanView';

/** Props of `CadreAltView`. `tabs` is the row of the view tabs (the page owns the nav param). */
export interface CadreAltViewProps {
  view: 'plan' | 'duty' | string;
  tabs: ReactNode;
}

/** The page of the plan or duty view. */
export function CadreAltView({ view, tabs }: CadreAltViewProps) {
  const nav = useNav();
  const [dutyFor, setDutyFor] = useState<Cadre | null>(null);
  const ro = useReadOnly(); // the drag writes: a read-only office gets no drag hint (Office levels 1.7)
  if (view === 'duty')
    return (
      <div>
        <PageHeader
          title="Στελέχη"
          sub="Υπηρεσίες στελεχών του μήνα: ομάδες, όρια και περιορισμοί. Μετρούν μαζί με όσες κάνουν με το χέρι στις θέσεις των στρατιωτών."
        />
        {tabs}
        <CadreDutyView onInfo={(c: Cadre) => setDutyFor(c)} />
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
