// «Επόμενη ομάδα» of a «Ίδια άτομα για X μέρες» duty (Michael 3/12; main #526).
// Purpose: `StayNextBox`, under the seats of the duty: the seats of the 1st day of the next period, how many days of
//   the period each person is free (core/duty/stayFree.ts), «Αλλαγή…» (another person for the whole period: command
//   `assign` with `toEnd`, one undo) and «Πρότεινε για τις κενές» (command `stayNext`, one undo, empty seats only).
// Does NOT: count the free days or pick (core/duty/stayFree.ts, stayPick.ts); no change to Excel/Word.
// Owner layer: renderer/pages/guard. Why: new part of main #526 in the rewrite design (shared Badge, Button, Dialog,
//   RkName; BEM in stayNext.css).
// Covering test: test/stay-change.test.ts.
import { useMemo, useState } from 'react';
import { addDays, type ISODate } from '../../../../shared/dates';
import type { BlockDef, Post } from '../../../../shared/domain';
import { personMap, postsOn } from '../../../../shared/rules';
import { stayPos } from '../../../../core/duty/stay';
import { stayFree } from '../../../../core/duty/stayFree';
import { RkName } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Badge, Button, useToast } from '../../../shared/ui';
import { dayTxt, freeTxt, periodTxt } from '../model/stayView';
import { StayPickDialog } from './StayPickDialog';

/** Props of `StayNextBox`. */
export interface StayNextBoxProps {
  /** A duty with «Ίδια άτομα». */
  b: BlockDef;
  /** The day on screen; the next period starts the day after its period ends. */
  date: ISODate;
}

/** The next team, or nothing outside a period or when the next period has already begun. */
export function StayNextBox({ b, date }: StayNextBoxProps) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const ps = b.stay ? stayPos(b.stay, date) : null;
  const start = ps ? addDays(ps.end, 1) : date;
  const [pick, setPick] = useState<Post | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => {
    if (!ps || start < today) return [];
    const g = state.guards[start] || {};
    const pm = personMap(state.people);
    return postsOn(state.settings, start)
      .filter((x) => x.block === b.id && x.stay)
      .map((x) => {
        const pid = g[x.k];
        return { x, p: pid ? pm.get(pid) : undefined, f: pid ? stayFree(state, x, start, pid) : null };
      });
  }, [state.guards, state.statuses, state.people, state.caps, state.settings, start, today]);
  if (!ps || !rows.length) return null;
  const emptyN = rows.filter((r) => !r.p).length;
  const propose = async () => {
    setBusy(true);
    try {
      const ns = await run({ t: 'stayNext', date: start, block: b.id }, false);
      if (ns) toast({ text: 'Επόμενη ομάδα ' + dayTxt(start) + ': γέμισαν οι κενές θέσεις', actions: [undoMark()] });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="stay-next" aria-label={'Επόμενη ομάδα ' + b.name}>
      <div className="stay-next__hd">
        <b>Επόμενη ομάδα</b>
        <span className="muted">· {periodTxt(b, start)}</span>
        <Button
          size="sm"
          variant="outline"
          disabled={!emptyN || busy}
          why={!emptyN ? 'Δεν υπάρχουν κενές θέσεις' : ''}
          onClick={propose}
          data-tip="Γεμίζει μόνο τις κενές θέσεις της επόμενης ομάδας, με τη σειρά δικαιοσύνης (πρώτα όσοι είναι ελεύθεροι όλες τις μέρες). Ό,τι έβαλες μένει."
        >
          Πρότεινε για τις κενές
        </Button>
      </div>
      <ul className="posts">
        {rows.map(({ x, p, f }) => (
          <li key={x.k} className="stay-next__row">
            <div className="post__pos">
              <b>{x.short}</b>
            </div>
            <span className="post__who">
              {p ? (
                <span className="post__name">
                  <RkName p={p} />
                </span>
              ) : (
                <span className="kenh-tag">Κενή</span>
              )}
            </span>
            <span className="stay-next__state">
              {f ? (
                <Badge tone={f.n === f.days.length && !f.hol ? 'ok' : 'warn'}>{freeTxt(f)}</Badge>
              ) : (
                <span className="muted">—</span>
              )}
            </span>
            <span className="post__acts">
              <Button variant="ghost" size="sm" onClick={() => setPick(x)}>
                Αλλαγή…
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {pick && <StayPickDialog b={b} x={pick} start={start} onClose={() => setPick(null)} />}
    </section>
  );
}
