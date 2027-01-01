// The last number of the overview line: «N κοιμούνται απόψε».
//
// Purpose: `Sleepers`.
// Does NOT: count (model/cover.ts).
// Owner layer: renderer/pages/rooms. Why: the night asks the duties and the exits of the day, so it is made after the
//   first paint and the cards do not wait for it.
// Covering test: test/rooms-cover.test.ts.
import { useEffect, useState } from 'react';
import { useStore } from '../../../shared/model';
import { type Kind, tonightTotal } from '../model/cover';

/** @param kind - only this side; undefined = both */
export function Sleepers({ kind }: { kind: Kind }) {
  const { state, today } = useStore();
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setN(state.roomPlans?.length ? tonightTotal(state, today, kind).in : null), 0);
    return () => clearTimeout(t);
  }, [state, today, kind]);
  if (n === null) return null;
  return (
    <span className="rooms__num">
      <b>{n}</b> {n === 1 ? 'κοιμάται' : 'κοιμούνται'} απόψε
    </span>
  );
}
