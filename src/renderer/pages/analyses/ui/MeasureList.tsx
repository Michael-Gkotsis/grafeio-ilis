// The left column of «Αναλύσεις»: «Όλοι οι δείκτες» with a search and a ★ on the followed ones, then «Οι αναλύσεις μου».
//
// Purpose: `MeasureList` lists the measures by group; a press on a name opens its page; the star (inside `<Writable>`)
//   follows or stops following it, as ONE command. The search is the one «+ Πρόσθεσε δείκτη» focuses.
// Does NOT: ask questions or draw cards (MeasureHome.tsx); the kept analyses are `KeptBlock`.
// Owner layer: renderer/pages/analyses. Why: in a read-only scope the ★ is a mark only (no button).
// Covering test: test/analyses-home-screen.test.ts.
import { forwardRef, useState } from 'react';
import { cx } from '../../../shared/lib/cx';
import { Writable } from '../../../shared/model';
import { useStore } from '../../../shared/model';
import { groupHeading, measureGroups, shownItems } from '../model/measureList';
import type { KeptModel } from '../model/useKept';
import type { AnalysisModel } from '../model/useAnalysis';
import type { MeasuresModel } from '../model/useMeasures';
import { KeptBlock } from './KeptList';

/** The column. The ref is the search field. */
export const MeasureList = forwardRef<HTMLInputElement, { m: AnalysisModel; k: KeptModel; ms: MeasuresModel }>(
  function MeasureList({ m, k, ms }, ref) {
    const { state } = useStore();
    const [text, setText] = useState('');
    // Screen state only: the groups start closed and nothing is saved.
    const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
    const flip = (id: string) =>
      setOpened((prev) => {
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      });
    const searching = text.trim() !== '';
    const keep = (id: string): boolean => ms.isFollowed(id) || ms.open?.id === id;
    const groups = measureGroups(state.anaDefs ?? [], text);
    return (
      <nav className="an__kept an__mlist" aria-label="Όλοι οι δείκτες">
        <h2 className="an__kept-title">Όλοι οι δείκτες</h2>
        <input
          ref={ref}
          type="search"
          className="an__msearch"
          placeholder="Βρες δείκτη..."
          aria-label="Βρες δείκτη"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {groups.length === 0 && <p className="an__note">Κανένας δείκτης δεν ταιριάζει.</p>}
        {groups.map((g) => {
          // While the user searches, every group shows its matches, so it reads as open.
          const isOpen = searching || opened.has(g.id);
          return (
            <section key={g.id} className="an__mgroup" aria-label={g.label}>
              <h3 className="an__mgroup-h">
                <button type="button" className="an__mgroup-title" aria-expanded={isOpen} onClick={() => flip(g.id)}>
                  <span className="an__mgroup-chev" aria-hidden="true">
                    {isOpen ? '▾' : '▸'}
                  </span>
                  {groupHeading(g)}
                </button>
              </h3>
              <ul className="an__kept-list">
                {shownItems(g, isOpen, keep, searching).map((def) => {
                  const on = ms.isFollowed(def.id);
                  return (
                    <li key={def.id} className="an__mrow">
                      <button
                        type="button"
                        className={cx('an__kept-item', ms.open?.id === def.id && 'is-on')}
                        onClick={() => ms.openMeasure(def.id)}
                      >
                        {def.name}
                      </button>
                      <Writable>
                        <button
                          type="button"
                          className={cx('an__star', on && 'is-on')}
                          aria-pressed={on}
                          aria-label={(on ? 'Μην παρακολουθείς: ' : 'Παρακολούθησε: ') + def.name}
                          onClick={() => void ms.toggle(def)}
                        >
                          {on ? '★' : '☆'}
                        </button>
                      </Writable>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <KeptBlock m={m} k={k} />
      </nav>
    );
  },
);
