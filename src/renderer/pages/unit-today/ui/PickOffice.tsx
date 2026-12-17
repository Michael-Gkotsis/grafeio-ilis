// The panel that replaces a screen of one office while «Όλη η Μονάδα» is shown (Office levels PR 1.5).
//
// Purpose: `PickOffice` says the screen shows one office at a time and gives one button per office that has a copy; a
//   button switches to that office (same screen).
// Does NOT: draw any data of any office, so a screen can never show the wrong office's numbers.
// Owner layer: renderer/pages/unit-today. Why: which screens are collective is decided in `allScreen` (app/scopeModel.ts); the shell only asks.
// Covering test: test/levels-all.test.ts.
import { subtreeOf } from '../../../../core/org';
import { tooManyText } from '../model/view';
import { useOrg, useScope, useStore } from '../../../shared/model';
import { Button, PageHeader } from '../../../shared/ui';
import { UnitSumButton } from './UnitSumButton';

/**
 * @param name - the name of the screen (the title)
 * @param sum - true on «Δύναμη»: the panel then also has the button «Συγκεντρωτική δύναμη (Excel)» for today
 * @param many - true when the joined view has more copies than `MAX_MERGE` (L5.5): one more sentence says why
 */
export function PickOffice({ name, sum = false, many = false }: { name: string; sum?: boolean; many?: boolean }) {
  const { all, root, setScope } = useScope();
  const { org } = useOrg();
  const { today } = useStore();
  return (
    <div className="pick-office">
      <PageHeader title={name}>{sum && <UnitSumButton date={today} />}</PageHeader>
      <p className="pick-office__text">Αυτή η οθόνη δείχνει ένα γραφείο τη φορά. Διάλεξε ποιο:</p>
      {many && (
        <p className="pick-office__text">
          {tooManyText(
            (all ?? []).length,
            root || !org ? null : (org.children.find((c) => subtreeOf(org, c.id).length > 0)?.name ?? null),
          )}
        </p>
      )}
      <div className="pick-office__list">
        {(all ?? []).map((o) => (
          <Button key={o.id} variant="outline" onClick={() => setScope(o.id)}>
            {o.name}
          </Button>
        ))}
      </div>
    </div>
  );
}
