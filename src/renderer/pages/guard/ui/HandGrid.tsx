// The grid of the «Υπηρεσίες του μήνα με το χέρι» dialog: the headings and one HandRow per person.
// Purpose: `HandGrid`: draws the rows near the scroll place; a row that was drawn once stays.
// Does NOT: hold the values (the draft of model/useDutyHand.ts: save and «Μηδένισε τον μήνα» read all rows there).
// Owner layer: renderer/pages/guard. Why: see model/handParts.ts. The caller gives a new `key` for another month.
// Covering test: test/hand-parts.test.ts, test/duty-hand.test.ts.
import { useEffect, useRef, useState } from 'react';
import { firstParts, partRuns, partsInView, ROW_PX } from '../model/handParts';
import { softLabel } from '../model/handView';
import type { DutyHand } from '../model/useDutyHand';
import { handGrid, HandRow } from './HandRow';

// The box is at most 56vh (`.hand`); with no window (the tests) a usual screen.
const boxPx = () => (typeof window === 'undefined' ? 800 : window.innerHeight) * 0.56;

/** The parts on the page; `look` adds the ones near the scroll place. */
function useDrawn(rows: number) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => firstParts(rows, boxPx()));
  const look = () => {
    const b = box.current;
    if (b) setSeen((s) => partsInView(s, rows, b.scrollTop, b.clientHeight));
  };
  useEffect(() => {
    window.addEventListener('resize', look);
    return () => window.removeEventListener('resize', look);
  });
  return { box, look, runs: partRuns(rows, seen) };
}

/** Headings and rows of the grid. */
export function HandGrid({ H, noCadre }: { H: DutyHand; noCadre: boolean }) {
  const { box, look, runs } = useDrawn(H.shown.length);
  return (
    <div className="hand" ref={box} onScroll={look}>
      <div className="hand__head" style={handGrid(H.cols.length)}>
        <span>Ονοματεπώνυμο</span>
        {H.cols.map((c) => (
          <span key={c.key} data-tip={c.label}>
            {softLabel(c.label)}
          </span>
        ))}
        <span>Από αυτές ΣΚ/αργία</span>
        <span>
          <span data-tip="Όλες οι υπηρεσίες του μήνα μαζί: ό,τι έχει η εφαρμογή με ημερομηνία και ό,τι έγραψες. Το «ΣΚ/αργία» δεν προστίθεται, είναι μέρος τους.">
            Σύνολο μήνα
          </span>
        </span>
      </div>
      {runs.flatMap((p) =>
        p.drawn
          ? H.shown
              .slice(p.from, p.to)
              .map((r, i) => (
                <HandRow
                  key={r.p.id}
                  r={r}
                  ri={p.from + i}
                  cols={H.cols}
                  draft={H.draft}
                  onEdit={H.onEdit}
                  noCadre={noCadre}
                />
              ))
          : [<div key={'gap' + p.from} style={{ height: (p.to - p.from) * ROW_PX }} />],
      )}
    </div>
  );
}
