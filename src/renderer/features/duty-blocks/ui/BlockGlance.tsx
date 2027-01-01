// «Με μια ματιά» of the service form (main #531, Michael 3/12): the main settings as badges above the five sections.
//
// Purpose: `BlockGlance` draws the texts of `glanceOf`: seats, weapon, hours, ΗΚΑΙ column, «Πότε ισχύει», «ίδια
//   άτομα», «μόνο στελέχη» and active.
// Does NOT: compute the texts (model/glance.ts) or change anything.
// Owner layer: renderer/features/duty-blocks. Why: port of main #531 (`bfsum`) in the rewrite design (BEM
//   `block-glance`, shared `Badge`).
// Covering test: test/block-form-glance.test.ts, test/screens-dialogs-shell.test.ts.
import { Badge } from '../../../shared/ui';
import type { Glance } from '../model/glance';
import type { BlockF } from '../model/view';

/** Props of `BlockGlance`. */
export interface BlockGlanceProps {
  g: Glance;
  f: BlockF;
  /** Editing an existing service: «Πότε ισχύει» and «ίδια άτομα» show only then, like their section. */
  edit: boolean;
}

/** The badges; they follow the form as the user types (`aria-live`). */
export function BlockGlance({ g, f, edit }: BlockGlanceProps) {
  return (
    <div className="block-glance" aria-live="polite">
      <b className="block-glance__title">Με μια ματιά:</b>
      <Badge tone="outline">{g.seats}</Badge>
      <Badge tone={f.armed ? 'info' : 'outline'}>{g.arms}</Badge>
      {g.need && <Badge tone="info">{g.need}</Badge>}
      <Badge tone="outline">{g.hours}</Badge>
      {g.col && <Badge tone={g.away ? 'warn' : 'outline'}>{g.col}</Badge>}
      {edit && <Badge tone="outline">{f.when === 'dates' ? 'Από–έως' : 'Πάντα'}</Badge>}
      {g.stay && <Badge tone="info">{g.stay}</Badge>}
      {f.who === 'cadre' && <Badge tone="info">μόνο στελέχη</Badge>}
      <Badge tone={f.active ? 'ok' : 'warn'}>{f.active ? 'ενεργή' : 'ανενεργή'}</Badge>
    </div>
  );
}
