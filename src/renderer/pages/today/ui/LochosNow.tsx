// «Ο Λόχος τώρα» / «Η Ίλη τώρα»: four coloured boxes, a press opens that list.
// Purpose: `lochosNow` draws Δύναμη (dark), Παρόντες (green), Κωλυόμενοι (orange) and Απόντες (red), plus «Όπλα εκτός»
//   when a weapon is out (UX v2, Michael 8/12 M-03). The word of the unit comes from the settings (`UNIT().nom`).
// Does NOT: count anything (the screen passes the numbers) or decide which screen is hidden (`open` = false keeps the number).
// Owner layer: renderer/pages/today. Why: the old boxes were all white with one number; Κωλυόμενοι took the place of Εξοδούχοι.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/pr29-today-jobs.test.ts.
import { UNIT } from '../../../../shared/unit';

/** One box: its label, number, tone, tip and the press (`open` false = the number stays, with no click). */
export interface NowBox {
  key: 'dyn' | 'present' | 'kol' | 'away' | 'weapons';
  label: string;
  n: number;
  tip?: string;
  open: boolean;
  go: () => void;
}

/** «Ο Λόχος τώρα» or «Η Ίλη τώρα». */
export const nowTitle = (): string => (UNIT().nom === 'Λόχος' ? 'Ο Λόχος' : 'Η Ίλη') + ' τώρα';

function box(b: NowBox) {
  const cls = 'lochos__box lochos__box--' + b.key;
  const body = (
    <>
      <span className="lochos__n">{b.n}</span>
      <span className="lochos__l">{b.label}</span>
    </>
  );
  return b.open ? (
    <button key={b.key} type="button" className={cls} data-tip={b.tip} onClick={b.go}>
      {body}
    </button>
  ) : (
    <div key={b.key} className={cls + ' lochos__box--static'} data-tip={b.tip}>
      {body}
    </div>
  );
}

/** The section with its boxes. */
export function lochosNow(boxes: NowBox[], hkGap = '') {
  return (
    <section className="today__sec lochos-wrap" aria-label={nowTitle()}>
      <h2 className="today__hd">{nowTitle()}</h2>
      <div className="lochos">{boxes.map(box)}</div>
      {hkGap && <p className="note lochos__hkgap">{hkGap}</p>}
    </section>
  );
}
