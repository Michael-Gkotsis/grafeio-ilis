// Small parts that show the men of the offices below on the «Υπηρεσίες» screens (L4.3).
// Purpose: `OfficeChip` (the office name after a man's name), `PoolLine` («Στοιχεία λόχων: 1ος Λόχος 16/12 · …», a late office
//   with ⚠ and the words «παλιά στοιχεία»), `SpreadLine` («Από: Μονάδα 4 · 1ος Λόχος 30»).
// Does NOT: decide who is late or count seats (`core/org/poolView.ts`) or load the pools (app/PoolProvider.tsx).
// Owner layer: renderer/pages/guard. Why: the picker, the seat line and the day strip show the same chip and the same words.
// Covering test: test/levels-pool-screens.test.ts.
import { articleOf, type ChildOffice, type PoolLinePart } from '../../../../core/org';
import { cx } from '../../../shared/lib/cx';
import { useBelowWords, useOrg } from '../../../shared/model';

const NO_OFFICES: ChildOffice[] = [];

/** The office of a man, small, after his name. */
export function OfficeChip({ name }: { name: string }) {
  return (
    <span className="pool__chip" data-tip={'Από τον ' + name}>
      {name}
    </span>
  );
}

/** The line above the picker: which day the data of each office is from; a late office in orange, with ⚠ and words. */
export function PoolLine({ parts }: { parts: readonly PoolLinePart[] }) {
  const { org } = useOrg();
  const kind = useBelowWords(org?.children ?? NO_OFFICES);
  if (parts.length === 0) return null;
  return (
    <p className="pool__line">
      {'Στοιχεία ' + kind.genMany + ':'}{' '}
      {parts.map((x, i) => (
        <span key={x.id}>
          {i > 0 && ' · '}
          <span
            className={cx('pool__src', x.late && 'is-late')}
            data-tip={x.late ? 'παλιά στοιχεία: ' + articleOf(kind.gender) + ' ' + kind.one + ' δεν έστειλε πρόσφατα' : undefined}
          >
            {x.late && <span aria-hidden="true">⚠ </span>}
            {x.text}
            {x.late && <span className="pool__old"> (παλιά στοιχεία)</span>}
          </span>
        </span>
      ))}
    </p>
  );
}

/** «Από: Μονάδα 4 · 1ος Λόχος 30» under the day strip; nothing when `text` is empty. */
export function SpreadLine({ text }: { text: string }) {
  return text ? <p className="pool__spread">{text}</p> : null;
}
