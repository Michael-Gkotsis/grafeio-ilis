// The hours strip of the day view: one button for each piece of the duty day.
//
// Purpose: `HourStrip`: choose a piece, see which runs now and where a seat is empty.
// Does NOT: cut the day (core/camp/day.ts).
// Owner layer: renderer/widgets/camp. Covering test: test/camp-day-screen.test.ts.
import type { KeyboardEvent } from 'react';
import { standsIn, type EmptySeat, type Span } from '../../../../../core/camp/day';
import { Strip } from '../../../../shared/ui/Strip';
import { cutWords, emptyWords } from '../../model/dayWords';

export interface HourStripProps {
  cuts: readonly Span[];
  /** The chosen piece and the one that runs now. */
  cut: Span;
  now: Span | null;
  empty: readonly EmptySeat[];
  onCut: (start: number) => void;
}

export function HourStrip({ cuts, cut, now, empty, onCut }: HourStripProps) {
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const next = cuts[cuts.indexOf(cut) + step];
    if (!step || !next) return;
    e.preventDefault();
    onCut(next.start);
    e.currentTarget.querySelectorAll('button')[cuts.indexOf(next)]?.focus();
  };
  return (
    <Strip className="campday__strip" role="group" aria-label="Ώρες της υπηρεσίας" onKeyDown={arrows}>
      {cuts.map((c) => {
        const gaps = empty.filter((seat) => standsIn(seat, c)).length;
        return (
          <button
            key={c.start}
            type="button"
            className="campday__hour"
            aria-pressed={c === cut}
            tabIndex={c === cut ? 0 : -1}
            onClick={() => onCut(c.start)}
          >
            <span className="campday__htime">{cutWords(c)}</span>
            {now === c && <span className="campday__hnow">τώρα</span>}
            {gaps > 0 && <span className="campday__hgap">{emptyWords(gaps)}</span>}
          </button>
        );
      })}
    </Strip>
  );
}
