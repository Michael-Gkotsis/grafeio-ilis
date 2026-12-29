// «Επικάλυψη αδειών» in «Άδειες» (Michael, 28/11): one warning box per overlap that still holds, and its dialog.
// Purpose: `OverlapBox` (the boxes above the list, with «Άλλαξε…») and `OverlapDialog` (which leave the grids show).
// Does NOT: find the overlaps (core/statuses/overlap.ts) or save (model/useOverlapDialog.ts runs `setLeaveTop`).
// Owner layer: renderer/widgets/status-lists. Why: the leaves list is the place where overlaps are seen and fixed;
//   older overlaps (e.g. from Excel) show here too.
// Covering test: test/proanaxorisi-overlap.test.ts.
import { fullName, type Person } from '../../../../shared/domain';
import { statusLbl, type UserLists } from '../../../../shared/ranks';
import type { Overlap } from '../../../../core/statuses/overlap';
import { OfficeTag, RkName, rkFull } from '../../../entities/person';
import { OverlapPick } from '../../../entities/status';
import { Writable } from '../../../shared/model';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { leaveSpan } from '../model/leaveView';
import { useOverlapDialog } from '../model/useOverlapDialog';

/** Props of `OverlapBox`. */
export interface OverlapBoxProps {
  overlaps: Overlap[];
  pm: Map<number, Person>;
  lists?: UserLists;
  onChange: (ov: Overlap) => void;
}

/** Nothing when there is no overlap. */
export function OverlapBox({ overlaps, pm, lists, onChange }: OverlapBoxProps) {
  if (!overlaps.length) return null;
  return (
    <div className="leave-overlap">
      {overlaps.map((o, i) => (
        <Alert key={o.pid + ':' + o.list.map((x) => x.id).join(':')} tone="warn">
          <span className="leave-overlap__row">
            <span>
              <b>{overlaps.length > 1 ? 'Επικάλυψη ' + (i + 1) : '1 επικάλυψη'}:</b>{' '}
              <RkName p={pm.get(o.pid)!} fn={fullName} />
              <OfficeTag sub={pm.get(o.pid)!.sub} />,{' '}
              {[...o.list]
                .sort((a, b) => a.from.localeCompare(b.from))
                .map((x) => statusLbl(x, lists) + ' ' + leaveSpan(x))
                .join(' και ')}
              . Στα πλέγματα φαίνεται: <b>{statusLbl(o.list[0], lists)}</b>.
            </span>
            <Writable>
              <Button size="sm" variant="outline" onClick={() => onChange(o)}>
                Άλλαξε…
              </Button>
            </Writable>
          </span>
        </Alert>
      ))}
    </div>
  );
}

/** Props of `OverlapDialog`. */
export interface OverlapDialogProps {
  ov: Overlap;
  onClose: () => void;
}

/** Both choices keep the soldier absent; the change can be undone. */
export function OverlapDialog({ ov, onClose }: OverlapDialogProps) {
  const { p, pick, setPick, save, range, opts } = useOverlapDialog(ov, onClose);
  return (
    <Dialog
      title="Επικάλυψη αδειών"
      description={rkFull(p)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      <OverlapPick range={range} value={pick} onChange={setPick} opts={opts} />
    </Dialog>
  );
}
